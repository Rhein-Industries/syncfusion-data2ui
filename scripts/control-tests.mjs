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
  const save = async (component, data) => {
    const [sent] = await Promise.all([page.waitForRequest((r) => r.url().endsWith('/SubmitInput')), send.click()]);
    assert.ok(Buffer.from(sent.postData(), 'base64').includes(Buffer.from(component)));
    await page.getByText('Confirmed by the backend', { exact: true }).waitFor();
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
  const names = await request.locator('option').allTextContents();
  assert.equal(new Set(names).size, minimal ? 19 : 53);
  for (const name of names) {
    await request.selectOption(name);
    await rendered(name).waitFor();
    const field = await incoming();
    assert.equal(field.component, name);
    assert.equal(await send.count(), field.editable ? 1 : 0, name);
    if (name === 'Accordion') await rendered(name).getByText('Check the proposal with the team.').waitFor();
    if (name === 'Grid') await rendered(name).getByText('Support').waitFor();
    if (name.endsWith('Chart')) await rendered(name).locator('svg').first().waitFor();
  }
  await checkEdits(page, names, save);
  await checkEditor(page);
  await checkSidebar(page, minimal);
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
    await panel.press('End');
    await page.getByRole('button', { name: 'Back to top' }).click();
    assert.equal(await position(), 0);
    await scroll.click();
    assert.ok((await position()) > 0);
    const draft = 'Review notes for width ' + width;
    await notes.fill(draft);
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
  assert.deepEqual(calls, ['WatchCase', 'SubmitInput', 'WatchCase', 'SubmitInput']);
  await page.setViewportSize(original);
  console.log('Sidebar retained scroll position and unsent edits on desktop and mobile');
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
  await page.getByRole('button', { name: 'Send Approved' }).click();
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
