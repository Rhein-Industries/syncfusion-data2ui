import assert from 'node:assert/strict';

export async function checkControls(page, minimal) {
  const request = page.getByLabel('Backend request');
  const policy = page.getByLabel('Angular app');
  const send = page.locator('d2-control .d2-actions button');
  const incoming = async () => JSON.parse(await page.getByLabel('Control request').innerText());
  const rendered = (name) => page.locator(`d2-control [data-component="${name}"]`);
  const errors = [];
  const observe = (message) => {
    if (message.type() === 'error') errors.push(message.text());
  };
  const manual = new Set([
    'TextBox',
    'TextArea',
    'MaskedTextBox',
    'NumericTextBox',
    'Mention',
    'AutoComplete',
    'ListBox',
    'MultiSelect',
  ]);
  const inputs = [];
  const collect = (request) => {
    if (request.url().endsWith('/SubmitInput')) inputs.push(Buffer.from(request.postData(), 'base64'));
  };
  page.on('request', collect);
  const save = async (component, data, requireSend = manual.has(component)) => {
    if (requireSend) {
      assert.equal(inputs.length, 0, 'No request while editing ' + component);
      await send.click();
    } else {
      assert.equal(await send.count(), 0, 'Unexpected Send button on ' + component);
    }
    await page.getByText('Confirmed by the backend', { exact: true }).waitFor();
    // The WatchCase update and the SubmitInput response can arrive in either order.
    await page.locator('d2-control .d2-actions').getByText('Saved', { exact: true }).waitFor();
    assert.equal(inputs.length, 1, 'One input per committed edit of ' + component);
    assert.ok(inputs.shift().includes(Buffer.from(component)));
    assert.deepEqual(JSON.parse(await page.getByLabel('Control input').innerText()), {
      caseId: 'CONTROL-' + component,
      sectionId: 'field',
      control: { component, data },
    });
    assert.deepEqual((await incoming()).data, data);
  };

  page.on('console', observe);
  await page.goto('/samples/controls');
  if (!minimal) {
    await rendered('DatePicker').locator('ejs-datepicker input').waitFor();
    assert.deepEqual(await incoming(), {
      component: 'DatePicker',
      label: 'Due date',
      data: { date: '2026-12-18' },
      editable: true,
    });
    await policy.selectOption('Calendar');
    await rendered('Calendar')
      .locator('td.e-cell:not(.e-other-month) span')
      .filter({ hasText: /^21$/ })
      .first()
      .click();
    await save('DatePicker', { date: '2026-12-21' });
    await policy.selectOption('block');
    await page.getByText('This control is unavailable in this app.', { exact: true }).waitFor();
    assert.equal(await page.locator('d2-control [data-component], d2-control .d2-actions').count(), 0);
    assert.equal(await page.getByLabel('Control input').count(), 0);
  }

  await request.selectOption('Switch');
  await rendered('Switch').locator('.e-switch-wrapper').click();
  await save('Switch', { checked: true });
  await policy.selectOption('manual');
  await send.waitFor();
  await rendered('Switch').locator('.e-switch-wrapper').click();
  await save('Switch', { checked: false }, true);
  await policy.selectOption('allow');
  await send.waitFor({ state: 'detached' });
  const names = await request.locator('option').allTextContents();
  assert.equal(new Set(names).size, minimal ? 19 : 53);
  for (const name of names) {
    await request.selectOption(name);
    await rendered(name).waitFor();
    const field = await incoming();
    assert.equal(field.component, name);
    assert.equal(await send.count(), field.editable && manual.has(name) ? 1 : 0, name);
    if (name === 'Accordion') await rendered(name).getByText('Check the proposal with the team.').waitFor();
    if (name === 'Grid') await rendered(name).getByText('Support').waitFor();
    if (name.endsWith('Chart')) await rendered(name).locator('svg').first().waitFor();
  }
  assert.equal(inputs.length, 0, 'Rendering controls must never send an edit');
  await checkEdits(page, names, save);
  assert.equal(inputs.length, 0, 'No extra submissions on server updates');
  page.off('request', collect);
  await checkEditor(page);
  await checkFeedback(page);
  await checkSidebar(page, minimal);
  await checkTouchRating(page);
  page.off('console', observe);
  assert.deepEqual(errors, [], 'Errors rendering controls');
  console.log('Checked ' + names.length + ' backend control requests');
}

async function checkSidebar(page, minimal) {
  const original = page.viewportSize();
  const panel = page.getByRole('region', { name: 'Project fields' });
  const summary = page.getByRole('region', { name: 'Saved project' });
  const toggle = page.locator('sample-sidebar .toggle');
  const scroll = page.locator('sample-sidebar .scroll-link');
  const position = () => panel.evaluate((element) => element.scrollTop);
  const calls = [];
  const observe = (req) => {
    if (/\/(WatchCase|SubmitInput)$/.test(req.url())) calls.push(req.url().split('/').at(-1));
  };
  page.on('request', observe);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 860 });
    await page.goto('/samples/sidebar');
    const notes = panel.locator('textarea');
    await notes.waitFor();
    await panel.locator('ejs-slider').waitFor();
    if (!minimal) {
      await panel.locator('ejs-datepicker').waitFor();
      await panel.locator('ejs-dropdownlist').waitFor();
    }
    assert.equal(await panel.locator('d2-control').count(), 8);
    assert.deepEqual(
      await panel
        .locator('.d2-actions button')
        .evaluateAll((buttons) => buttons.map((el) => el.getAttribute('aria-label'))),
      ['Send Project name', 'Send Notes'],
    );
    assert.equal(await panel.locator('d2-control [data-component]').count(), minimal ? 6 : 8);
    assert.ok(await panel.evaluate((el) => el.scrollHeight > el.clientHeight && el.scrollWidth <= el.clientWidth));
    assert.equal(await position(), 0);
    if (!minimal) {
      await panel.locator('ejs-datepicker .e-input-group-icon').click();
      const calendar = page.locator('.e-datepicker.e-popup-open');
      await page.locator('.e-datepicker.e-popup-open:not([e-animate])').waitFor();
      await page.keyboard.press('Escape');
      await calendar.waitFor({ state: 'hidden' });
      assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
      if (width === 1280) {
        await panel.locator('ejs-dropdownlist .e-input-group-icon').click();
        const list = page.locator('.e-ddl.e-popup-open');
        // Syncfusion accepts Escape once the fade-in has finished.
        await page.locator('.e-ddl.e-popup-open:not([e-animate])').getByText('Delivery', { exact: true }).waitFor();
        await page.keyboard.press('Escape');
        await list.waitFor({ state: 'hidden' });
        assert.equal(await toggle.getAttribute('aria-expanded'), 'true');
        await page.keyboard.press('Escape');
        await page.getByRole('button', { name: 'Expand sidebar' }).click();
        await panel.waitFor();
      }
    }
    if (width === 1280) {
      const handle = panel.locator('ejs-slider').getByRole('slider');
      await handle.scrollIntoViewIfNeeded();
      const { x, y, width: w, height: h } = await handle.boundingBox();
      const saved = Number.parseInt(await summary.locator('.completion strong').innerText());
      await page.mouse.move(x + w / 2, y + h / 2);
      await page.mouse.down();
      await page.mouse.move(x + w / 2 + (saved > 70 ? -60 : 60), y + h / 2, { steps: 12 });
      await page.waitForFunction(
        (value) => Number(document.querySelector('sample-sidebar output').textContent) !== value,
        saved,
      );
      assert.deepEqual(calls, ['WatchCase'], 'Dragging only previews the value');
      await page.mouse.up();
      const released = await panel.locator('output').innerText();
      await summary.getByText(released + '%', { exact: true }).waitFor();
      assert.deepEqual(calls, ['WatchCase', 'SubmitInput']);
    }
    await panel.press('End');
    await page.getByRole('button', { name: 'Back to top' }).click();
    assert.equal(await position(), 0);
    await scroll.click();
    assert.ok((await position()) > 0);
    const draft = 'Review notes for width ' + width;
    await notes.fill(draft);
    const stars = width === 1280 ? 4 : 2;
    await panel
      .locator('.e-rating-item-container')
      .nth(stars - 1)
      .click();
    await page
      .locator('sample-sidebar .overview')
      .getByText(stars + ' of 5', { exact: true })
      .waitFor({ state: 'attached' });
    await panel.locator('[data-component="Rating"]').locator('..').getByText('Saved', { exact: true }).waitFor();
    assert.equal(await notes.inputValue(), draft);
    await notes.focus();
    const before = await position();
    assert.ok(before > 0);
    await notes.press('Escape');
    await page.getByRole('button', { name: 'Expand sidebar' }).waitFor();
    await summary.waitFor();
    assert.equal(await panel.count(), 0);
    assert.ok(await toggle.evaluate((el) => el === document.activeElement));
    assert.ok(!(await summary.innerText()).includes(draft));
    // An offscreen button may still be clicked by browser automation. Check its bounds too.
    await page.waitForFunction(() => {
      const bar = document.querySelector('sample-sidebar aside').getBoundingClientRect();
      const button = document.querySelector('sample-sidebar .toggle').getBoundingClientRect();
      return bar.width <= 49 && button.x >= bar.x && button.right <= bar.right;
    });
    await toggle.click();
    await notes.waitFor();
    assert.equal(await notes.inputValue(), draft);
    assert.equal(await position(), before);
    await panel.getByRole('button', { name: 'Send Notes', exact: true }).click();
    await page.locator('sample-sidebar .notes').getByText(draft, { exact: true }).waitFor({ state: 'attached' });
    await page.getByRole('button', { name: 'Collapse sidebar' }).click();
    await summary.getByText(draft, { exact: true }).waitFor();
    assert.ok(await page.locator('body').evaluate((el) => el.scrollWidth <= el.clientWidth));
  }
  page.off('request', observe);
  assert.deepEqual(calls, [
    'WatchCase',
    'SubmitInput',
    'SubmitInput',
    'SubmitInput', // desktop: slider, rating, notes
    'WatchCase',
    'SubmitInput',
    'SubmitInput', // mobile: rating, notes
  ]);
  await page.setViewportSize(original);
  console.log('Sidebar retained scroll position and unsent edits on desktop and mobile');
}

async function checkTouchRating(sample) {
  const page = await sample
    .context()
    .browser()
    .newPage({
      baseURL: sample.url(),
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 840 },
    });
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const requests = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/SubmitInput')) requests.push(request);
  });
  try {
    await page.goto('/samples/sidebar');
    const panel = page.getByRole('region', { name: 'Project fields' });
    const rating = panel.getByRole('slider', { name: 'Priority' });
    const saved = async (value) => {
      await page
        .locator('sample-sidebar .overview')
        .getByText(value + ' of 5')
        .waitFor({ state: 'attached' });
      await panel.locator('[data-component="Rating"]').locator('..').getByText('Saved', { exact: true }).waitFor();
    };
    const shown = (value) => panel.locator(`d2-rating [aria-valuenow="${value}"]`).waitFor();
    await panel.locator('textarea').waitFor();
    await rating.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    await panel.locator('.e-rating-item-container').first().tap();
    await saved(1);
    assert.equal(requests.length, 1, 'Tapping a star should save once');

    // A real touch sequence exercises both the widget and browser scrolling.
    const touch = await page.context().newCDPSession(page);
    const { x, y, width, height } = await rating.boundingBox();
    const move = (type, fraction, dy = 0) =>
      touch.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: fraction === undefined ? [] : [{ x: x + width * fraction, y: y + height / 2 + dy }],
      });
    await move('touchStart', 0.1);
    for (const fraction of [0.3, 0.5, 0.7, 0.9]) await move('touchMove', fraction);
    await shown(5);
    assert.equal(requests.length, 1, 'Swiping over stars only previews the rating');
    await move('touchEnd');
    await saved(5);
    assert.equal(requests.length, 2, 'Releasing a swipe should save once');

    await move('touchStart', 0.9);
    await move('touchMove', 0.3);
    await shown(2);
    await move('touchCancel');
    await shown(5);
    assert.equal(requests.length, 2, 'A cancelled swipe should restore the saved rating');

    const before = await panel.evaluate((el) => el.scrollTop);
    await move('touchStart', 0.3);
    for (const dy of [-25, -45, -75, -95]) await move('touchMove', 0.3, dy);
    await move('touchEnd');
    await page.waitForFunction(
      (top) => document.querySelector('sample-sidebar data2ui-case-panel').scrollTop > top,
      before,
    );
    await shown(5);
    assert.equal(requests.length, 2, 'Scrolling through the rating must not change it');
    assert.deepEqual(errors, [], 'Uncaught errors on touch input');
  } finally {
    await page.close();
  }
}

async function checkFeedback(page) {
  await page.goto('/samples/panel');
  const feedback = page.locator('d2-feedback');
  const comment = feedback.locator('textarea');
  await comment.waitFor();
  assert.equal(await feedback.locator('button').count(), 0);
  const draft = 'Later comment';
  await comment.fill(draft);
  const [rating] = await Promise.all([
    page.waitForRequest((req) => req.url().endsWith('/SubmitInput')),
    feedback.locator('.e-rating-item-container').nth(3).click(),
  ]);
  assert.ok(!Buffer.from(rating.postData(), 'base64').includes(Buffer.from(draft)));
  const submit = feedback.getByRole('button', { name: 'Send Comment' });
  const [saved] = await Promise.all([page.waitForRequest((req) => req.url().endsWith('/SubmitInput')), submit.click()]);
  assert.ok(Buffer.from(saved.postData(), 'base64').includes(Buffer.from(draft)));
  await feedback.getByText('Saved', { exact: true }).waitFor();
  await page.reload();
  await comment.waitFor();
  assert.equal(await comment.inputValue(), draft);
  assert.equal(await feedback.locator('[role=slider]').getAttribute('aria-valuenow'), '4');
}

async function checkEditor(page) {
  await page.goto('/');
  const editor = page.getByLabel('What the backend sends');
  const label = 'Design & review';
  await editor.fill(
    JSON.stringify({
      caseId: 'editor',
      sections: [
        {
          id: 'stage',
          control: {
            component: 'ChipList',
            label: 'Stage',
            options: [{ id: 'design', label }],
            data: { selectedId: 'design' },
          },
        },
        { id: 'due', control: { component: 'Unknown', label: 'Due date', data: { date: '2026-12-21' } } },
        {
          id: 'agreement',
          control: { component: 'CheckBox', label: 'Approved', editable: true, data: { checked: false } },
        },
      ],
    }),
  );
  await page.locator('.drawing').getByText(label, { exact: true }).waitFor();
  await page.getByText('This control is unavailable in this app.', { exact: true }).waitFor();
  await page.locator('.drawing ejs-checkbox .e-frame').click();
  assert.equal(await page.getByRole('button', { name: 'Send Approved' }).count(), 0);
  await page.getByText('The simulated backend updated the data on the left.').waitFor();
  assert.deepEqual(JSON.parse(await editor.inputValue()).sections[2].control.data, { checked: true });
}

async function checkEdits(page, names, save) {
  const open = async (name) => {
    // Each exercise starts with a fresh panel and no open Syncfusion popups.
    await page.goto('/samples/controls');
    await page.getByLabel('Backend request').selectOption(name);
    const root = page.locator(`d2-control [data-component="${name}"]`);
    await root.waitFor();
    return root;
  };
  const exercise = async (name, expected, change) => {
    if (!names.includes(name)) return;
    try {
      await change(await open(name));
      await save(name, expected);
    } catch (cause) {
      throw new Error('Failed to edit ' + name, { cause });
    }
  };
  const fill =
    (value, selector = 'input') =>
    async (root) => {
      const field = root.locator(selector).first();
      await field.click();
      await field.fill(value);
      await field.press('Tab');
    };
  await exercise('TextBox', { text: 'Planning' }, fill('Planning'));
  await exercise('TextArea', { text: 'Review notes' }, fill('Review notes', 'textarea'));
  await exercise('MaskedTextBox', { text: '009865' }, async (root) => {
    const field = root.locator('input').first();
    await field.click();
    await field.press('ControlOrMeta+a');
    await field.pressSequentially('009865');
    await field.press('Tab');
  });
  await exercise('ColorPicker', { text: '#3a62bc' }, async (root) => {
    await root.locator('button.e-dropdown-btn').click();
    const hex = page.locator('.e-colorpicker-popup .e-hex');
    await hex.fill('#3a62bc');
    await hex.press('Enter');
    await page.locator('.e-colorpicker-popup .e-apply').click();
  });
  await exercise('NumericTextBox', { number: 40 }, fill('40'));
  await exercise('Rating', { number: 4 }, (root) => root.locator('.e-rating-item-container').nth(3).click());
  await exercise('Slider', { number: 70 }, (root) => root.getByRole('slider').press('ArrowRight'));
  for (const name of ['Button', 'Fab']) {
    await exercise(name, { checked: true }, (root) => root.locator('button').first().click());
  }
  await exercise('CheckBox', { checked: true }, (root) => root.locator('.e-frame').click());
  const ready = { selectedId: 'ready' };
  await exercise('RadioButton', ready, (root) => root.getByText('Ready').click());
  await exercise('ChipList', ready, (root) => root.getByText('Ready').click());
  await exercise('SpeedDial', ready, async (root) => {
    await root.locator('button').click();
    await root.getByText('Ready', { exact: true }).click();
  });
  for (const name of ['DropDownList', 'ComboBox']) {
    await exercise(name, ready, async (root) => {
      const input = root.locator('input').first();
      await input.focus();
      await input.press('ArrowDown');
      await input.press('Enter');
      await input.press('Tab');
    });
  }
  await exercise('AutoComplete', { text: 'Other' }, fill('Other'));
  await exercise('Mention', { text: 'Hello @Delivery' }, async (root) => {
    const editor = root.locator('textarea');
    await editor.fill('Hello ');
    await editor.pressSequentially('@Del');
    await page.locator('.e-list-item').filter({ hasText: 'Delivery' }).first().click();
  });
  await exercise('MultiSelect', { selection: { ids: ['draft', 'review', 'ready'] } }, async (root) => {
    await root.locator('.e-multi-select-wrapper').click();
    await page.locator('.e-list-item').filter({ hasText: 'Ready' }).first().click();
    await page.keyboard.press('Escape');
  });
  await exercise('ListBox', { selection: { ids: ['ready'] } }, (root) =>
    root.locator('.e-list-item').filter({ hasText: 'Ready' }).click(),
  );
  await exercise('DropDownTree', { selectedId: 'delivery' }, async (root) => {
    await root.locator('.e-input-group-icon').first().click();
    await page.locator('.e-icon-expandable').first().click();
    await page.locator('.e-popup-open .e-level-2').filter({ hasText: 'Delivery' }).locator('.e-fullrow').click();
  });
  for (const name of ['DropDownButton', 'SplitButton']) {
    await exercise(name, ready, async (root) => {
      await root.locator('button.e-dropdown-btn').click();
      await page.locator('.e-dropdown-popup .e-item').filter({ hasText: 'Ready' }).click();
    });
  }
  await exercise('Calendar', { date: '2026-12-24' }, (root) =>
    root.locator('td.e-cell:not(.e-other-month) span').filter({ hasText: /^24$/ }).first().click(),
  );
  await exercise('TimePicker', { time: '11:30' }, fill('11:30'));
  await exercise('DateTimePicker', { dateTime: '2026-12-21T13:30' }, fill('2026-12-21 13:30'));
  await exercise(
    'DateRangePicker',
    { dateRange: { start: '2026-12-21', end: '2026-12-22' } },
    fill('2026-12-21 - 2026-12-22'),
  );

  await (await open('Toast')).locator('button').click();
  await page.locator('.e-toast-content').getByText('Two proposals are ready for review.', { exact: true }).waitFor();
}
