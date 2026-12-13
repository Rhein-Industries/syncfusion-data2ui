import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { chromium } from 'playwright';
import { checkControls } from './control-tests.mjs';

async function address(server) {
  for await (const line of createInterface({ input: server.stderr })) {
    const url = line.match(/Uvicorn running on (http:\/\/127\.0\.0\.1:\d+)/);
    if (url) return url[1];
    console.log(line);
  }
  throw new Error('The demo backend did not start');
}

export async function runDemoTests(webRoot, minimal = false) {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
  const server = spawn(
    'uv',
    [
      'run',
      '--project',
      'backend',
      '--locked',
      'uvicorn',
      'data2ui_backend.container:app',
      '--no-access-log',
      '--host',
      '127.0.0.1',
      '--port',
      '0',
      '--timeout-graceful-shutdown',
      '1',
    ],
    { env: { ...process.env, WEB_ROOT: resolve(webRoot) }, stdio: ['ignore', 'inherit', 'pipe'] },
  );
  const stopped = once(server, 'close');
  try {
    const baseURL = await address(server);
    const page = await browser.newPage({ baseURL });
    page.setDefaultTimeout(15_000);
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const text = (value) => page.getByText(value, { exact: true }).first();
    const press = (name) => page.getByRole('button', { name, exact: true }).click();

    await page.goto('/samples/panel');
    await text('The work queue is now above its target.').waitFor();
    if (minimal) {
      await page.locator('d2-measurements table').waitFor();
      await page.locator('d2-tickets table').waitFor();
      assert.equal(await page.locator('ejs-grid, ejs-chart').count(), 0);
    } else {
      await page.locator('d2-measurements-chart svg').first().waitFor();
      await page.locator('ejs-grid .e-row').first().waitFor();
    }
    await text('Review the oldest pending items').click();
    await page
      .getByText(/^Demo operator,/)
      .first()
      .waitFor();

    await checkContext(page);
    await checkControls(page, minimal);
    await checkEndpoint(page, baseURL);

    await page.goto('/samples/token');
    await page.locator('sample-token d2-next-steps').waitFor();
    await press('Guest without permission');
    await text('You do not have permission to see this case.').waitFor();
    const event = page.getByLabel('Error event');
    assert.deepEqual(JSON.parse(await event.innerText()), {
      operation: 'WatchCase',
      caseId: 'DEMO-2002',
      problem: 'denied',
      statusCode: 7,
      willRetry: false,
    });
    await press('Expired token');
    await text('Your session has expired. Please sign in again.').waitFor();
    assert.deepEqual(JSON.parse(await event.innerText()), {
      operation: 'WatchCase',
      caseId: 'DEMO-2002',
      problem: 'signed-out',
      statusCode: 16,
      willRetry: true,
    });
    await press('Ana');
    await page.locator('sample-token d2-next-steps').waitFor();
    assert.equal(await event.count(), 0);

    await page.goto('/samples/crash');
    await text('Reference: Item 4').waitFor();
    await press('Make it crash');
    await text('This part cannot be shown.').waitFor();
    await text('This section stays.').waitFor();
    await press('Send valid data');
    await text('Reference: Item 5').waitFor();
    await page.goto('/guides/design');
    await followGuide(page, 'optional chart or grid', 'getting-started', 'Optional chart and grid');
    await followGuide(page, 'Reading context', 'backend', 'Reading context');
    await followGuide(page, 'context example', 'getting-started', 'Send context from the web app');
    assert.deepEqual(errors, [], 'Uncaught browser errors');
    console.log('Demo checks passed');
  } catch (error) {
    if (process.env.GITHUB_ACTIONS) {
      // Show the failing interaction and test location even when the full runner log is unavailable.
      const failure = error.cause ?? error;
      const location = failure.stack?.match(/(?:control|demo)-tests\.mjs:\d+:\d+/)?.[0] ?? 'demo-tests.mjs';
      const detail = [error.message, error.cause?.message].filter(Boolean).join(' ').slice(0, 600);
      const message = detail.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');
      console.error(`::error title=Browser check in ${location}::${message}`);
    }
    throw error;
  } finally {
    await browser.close();
    server.kill();
    await stopped;
  }
}

async function followGuide(page, link, guide, title) {
  await page.getByRole('link', { name: link, exact: true }).click();
  await page.waitForURL(`**/guides/${guide}#${title.toLowerCase().replaceAll(' ', '-')}`);
  await page.waitForFunction(
    (text) =>
      Array.from(document.querySelectorAll('article h2')).some(
        (heading) => heading.textContent === text && Math.abs(heading.getBoundingClientRect().top) < 4,
      ),
    title,
  );
}

async function checkEndpoint(page, baseURL) {
  await page.goto('/samples/endpoint');
  const field = page.getByLabel('gRPC-Web endpoint', { exact: true });
  const active = page.getByLabel('Active endpoint');
  const connect = page.getByRole('button', { name: 'Connect', exact: true });
  const toggle = page.locator('sample-endpoint .e-switch-wrapper');
  const service = '/rhein.data2ui.v1.Data2UiService/';
  await toggle.waitFor();
  const observed = [];
  const track = (request) => {
    if (request.url().includes(service)) observed.push(request.url());
  };
  page.on('request', track);
  await field.fill('ftp://example.test');
  assert.equal(await connect.isDisabled(), true);

  // A separate HTTPS origin denies access. The previous backend's controls must disappear.
  const remote = 'https://grpc.example.test:8443/rpc';
  const watchURL = remote + service + 'WatchCase';
  await page.route(watchURL, (route) =>
    route.fulfill({ status: 403, headers: { 'access-control-allow-origin': baseURL } }),
  );
  await field.fill('grpc.example.test:8443/rpc');
  await page.getByText(remote, { exact: true }).waitFor();
  assert.deepEqual(observed, [], 'Typing an address does not open a connection');
  await connect.click();
  await page.getByText('You do not have permission to see this case.', { exact: true }).waitFor();
  assert.deepEqual(observed, [watchURL]);
  assert.equal(await toggle.count(), 0);
  page.off('request', track);
  await page.unroute(watchURL);

  await field.fill(new URL(baseURL).host);
  const direct = page.waitForRequest(baseURL + service + 'WatchCase');
  await connect.click();
  assert.equal((await direct).headers().authorization, 'Bearer demo-token');
  assert.equal(await active.innerText(), baseURL);
  await toggle.waitFor();

  // Simulate a reverse proxy on a path of the same origin.
  const proxy = baseURL + '/example-rpc';
  const pattern = proxy + '/**';
  await page.route(pattern, (route) => route.continue({ url: route.request().url().replace(proxy, baseURL) }));
  await field.fill('/example-rpc/');
  const watch = page.waitForRequest(proxy + service + 'WatchCase');
  await field.press('Enter');
  await watch;
  assert.equal(await active.innerText(), proxy);
  const submit = page.waitForRequest(proxy + service + 'SubmitInput');
  await toggle.click();
  await submit;
  await page.locator('d2-control .d2-actions').getByText('Saved', { exact: true }).waitFor();
  const reset = page.waitForRequest(baseURL + service + 'WatchCase');
  await page.getByRole('button', { name: 'Use app default' }).click();
  await reset;
  await toggle.waitFor();
  assert.equal(await field.inputValue(), '');
  assert.match(await active.innerText(), /^App default/);
  await page.unroute(pattern);
}

async function checkContext(page) {
  const calls = [];
  const observe = (request) => {
    if (/\/(WatchCase|SubmitInput)$/.test(request.url())) {
      calls.push({ method: request.url().split('/').at(-1), bytes: Buffer.from(request.postData(), 'base64') });
    }
  };
  page.on('request', observe);
  const sent = async (method, part, path) => {
    const result = page.getByRole('region', { name: method, exact: true }).getByRole('status');
    await result.getByText(path, { exact: true }).waitFor();
    await result.getByText(part, { exact: true }).waitFor();
    await result.getByText('Matches request').waitFor();
    const { bytes } = calls.findLast((call) => call.method === method);
    assert.ok(bytes.includes(Buffer.from('type.googleapis.com/example.review.v1.ReviewContext')));
    assert.ok(bytes.includes(Buffer.from(path)) && bytes.includes(Buffer.from(part)));
    assert.ok(!bytes.includes(Buffer.from('excluded')));
  };
  const apply = () => page.getByRole('button', { name: 'Apply context' }).click();
  const path = page.getByLabel('Route', { exact: true });
  await page.goto('/samples/context;ignored=excluded?private=excluded#excluded');
  await sent('WatchCase', 'part-a', '/review/queue');
  await page.getByText('Confirm the checklist', { exact: true }).waitFor();
  await page.getByLabel('Selected part').selectOption('part-b');
  await path.fill('/review/other');
  await apply();
  await sent('WatchCase', 'part-b', '/review/other');
  await page.getByText('Find the reference', { exact: true }).click();
  await sent('SubmitInput', 'part-b', '/review/other');
  await page.getByLabel('Use current route').check();
  await sent('WatchCase', 'part-b', '/samples/context');
  await page.getByText('Tick a step to send an input.', { exact: true }).waitFor();
  await page.getByRole('link', { name: 'Open details' }).click();
  await sent('WatchCase', 'part-b', '/samples/context/details');
  await page
    .getByText(/^Demo operator,/)
    .first()
    .waitFor();
  await page.getByText('Recheck Part B', { exact: true }).click();
  await sent('SubmitInput', 'part-b', '/samples/context/details');
  await page.getByLabel('Use current route').uncheck();
  await sent('WatchCase', 'part-b', '/review/other');
  await path.fill('missing-leading-slash');
  await apply();
  await page.getByText(/^Context rejected/).waitFor();
  await path.fill('/review/again');
  await apply();
  await sent('WatchCase', 'part-b', '/review/again');
  page.off('request', observe);
}

if (import.meta.main) await runDemoTests('dist/demo/browser');
