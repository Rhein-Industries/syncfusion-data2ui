import { ChangeDetectorRef, Component, afterNextRender, signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import { create, type MessageInitShape } from '@bufbuild/protobuf';
import { expect, test, vi } from 'vitest';
import { CaseContent } from './case-content';
import { Data2uiCaseView } from './case-view';
import { DEFAULT_LIMITS, provideData2ui } from './config';
import { ControlComponent, type ControlRegistry, controlGroup } from './control-component';
import { registered, validControl } from './control-validation';
import { CaseViewSchema, ControlSchema } from './gen/rhein/data2ui/v1/data2ui_pb';
import type { OperatorInput } from './section';

@Component({
  selector: 'test-date',
  template: `
    <output>{{ variant() }} {{ read('date') }}</output>
    <button class="edit" type="button" (click)="edit()({ case: 'date', value: '2026-12-21' })">Edit</button>
    <button class="next" type="button" (click)="edit()({ case: 'date', value: '2026-12-22' })">Next</button>
    <button class="wrong" type="button" (click)="edit()({ case: 'text', value: 'wrong' })">Wrong</button>
  `,
})
class HostDate extends ControlComponent {}

function view(date = '2026-12-18', editable = true) {
  return create(CaseViewSchema, {
    caseId: 'A',
    sections: [
      {
        id: 'due',
        content: {
          case: 'control',
          value: {
            component: 'DatePicker',
            label: 'Due date',
            editable,
            data: { value: { case: 'date', value: date } },
          },
        },
      },
    ],
  });
}

async function start(editable = true) {
  const loader = vi.fn(async () => HostDate);
  const { Calendar } = controlGroup({ Calendar: 'date' }, loader, true);
  const allowed = signal<ControlRegistry>({});
  const send = vi.fn(async (_id: string, _input: OperatorInput) => {});
  TestBed.configureTestingModule({
    providers: [provideData2ui({ controls: allowed, limits: { redrawsPerSecond: Infinity } })],
  });
  const fixture = TestBed.createComponent(Data2uiCaseView);
  const page: HTMLElement = fixture.nativeElement;
  fixture.componentRef.setInput('view', view(undefined, editable));
  fixture.componentRef.setInput('send', send);
  fixture.autoDetectChanges();
  const settle = async () => {
    await fixture.whenStable();
    await new Promise((resolve) => setTimeout(resolve, 5));
    await fixture.whenStable();
  };
  const button = (selector: string) => page.querySelector<HTMLButtonElement>(selector)!;
  await settle();
  return {
    allowed,
    Calendar,
    fixture,
    loader,
    send,
    page,
    settle,
    button,
    setView: (date: string) => fixture.componentRef.setInput('view', view(date)),
  };
}

test('the registry is opt-in, exact and ignores inherited entries', async () => {
  const { allowed, Calendar, loader, settle, page } = await start();
  expect(page.textContent).toContain('unavailable');
  allowed.set({ datepicker: Calendar });
  await settle();
  expect(loader).not.toHaveBeenCalled();
  expect(registered({}, 'toString')).toBeUndefined();
  expect(registered(Object.create({ DatePicker: Calendar }), 'DatePicker')).toBeUndefined();
  allowed.set({ DatePicker: Calendar });
  await settle();
  expect(page.textContent).toContain('Calendar 2026-12-18');
  allowed.set({});
  await settle();
  expect(page.querySelector('test-date')).toBeNull();
  expect(page.querySelector('.d2-actions')).toBeNull();
});

test('a local substitution returns the original request name and the next draft survives the stream echo', async () => {
  const { allowed, Calendar, send, button, settle, setView } = await start();
  allowed.set({ DatePicker: Calendar });
  await settle();
  const save = () => button('.d2-actions button');
  button('.edit').click();
  await settle();
  save().click();
  await settle();
  expect(send).toHaveBeenCalledWith(
    'due',
    expect.objectContaining({
      case: 'control',
      value: expect.objectContaining({
        component: 'DatePicker',
        data: expect.objectContaining({ value: { case: 'date', value: '2026-12-21' } }),
      }),
    }),
  );
  expect(save().disabled).toBe(true);
  button('.next').click();
  await settle();
  setView('2026-12-21');
  await settle();
  expect(save().disabled).toBe(false);
  save().click();
  await settle();
  expect(send.mock.calls[1][1]).toMatchObject({ value: { data: { value: { case: 'date', value: '2026-12-22' } } } });
});

test('automatic edits submit once, keep the requested name and ignore invalid or echoed data', async () => {
  const { allowed, Calendar, send, page, button, settle, setView } = await start();
  allowed.set({ DatePicker: { ...Calendar, autoSave: true } });
  await settle();
  expect(page.querySelector('.d2-actions button')).toBeNull();
  expect(send).not.toHaveBeenCalled();
  button('.wrong').click();
  await settle();
  expect(page.textContent).toContain('valid value');
  expect(send).not.toHaveBeenCalled();
  button('.edit').click();
  button('.edit').click();
  await settle();
  expect(send).toHaveBeenCalledOnce();
  expect(send.mock.calls[0]).toMatchObject([
    'due',
    {
      case: 'control',
      value: { component: 'DatePicker', data: { value: { case: 'date', value: '2026-12-21' } } },
    },
  ]);
  setView('2026-12-21');
  await settle();
  button('.edit').click();
  await settle();
  expect(send).toHaveBeenCalledOnce();
  expect(page.textContent).toContain('Saved');
  expect(page.querySelector('.d2-actions button')).toBeNull();
});

test('blocking a control immediately after a late view check hides it on the next render', async () => {
  const { allowed, Calendar, fixture, page, settle } = await start();
  allowed.set({ DatePicker: Calendar });
  await settle();
  expect(page.querySelector('test-date')).not.toBeNull();

  // A live update can check the parent after the section's own render hook already ran.
  const parent = fixture.debugElement.query(By.directive(CaseContent)).injector.get(ChangeDetectorRef);
  TestBed.runInInjectionContext(() => afterNextRender({ mixedReadWrite: () => parent.detectChanges() }));
  await fixture.whenStable();
  allowed.set({});
  await fixture.whenStable();
  expect(page.querySelector('test-date')).toBeNull();
  expect(page.textContent).toContain('unavailable');
});

test('a failed automatic edit needs an explicit retry and never resends on its own', async () => {
  const { allowed, Calendar, send, page, button, settle } = await start();
  allowed.set({ DatePicker: { ...Calendar, autoSave: true } });
  await settle();
  send.mockRejectedValueOnce(new Error('offline'));
  button('.edit').click();
  await settle();
  expect(page.textContent).toContain('Not saved');
  const retry = button('.d2-actions button');
  expect(retry.textContent?.trim()).toBe('Try again');
  button('.edit').click();
  await settle();
  expect(send).toHaveBeenCalledOnce();
  retry.click();
  await settle();
  expect(send).toHaveBeenCalledTimes(2);
  expect(send.mock.calls[1]).toEqual(send.mock.calls[0]);
  expect(page.querySelector('.d2-actions button')).toBeNull();
  expect(page.textContent).toContain('Saved');
});

test('automatic saving is an app choice and never grants edit permission', async () => {
  const { allowed, loader, send, page, button, settle } = await start(false);
  const group = controlGroup({ Calendar: 'date', Draft: 'date' }, loader, { autoSave: ['Calendar'] });
  expect(group.Calendar.autoSave).toBe(true);
  expect(group.Draft.autoSave).toBe(false);
  allowed.set({ DatePicker: group.Calendar });
  await settle();
  button('.edit').click();
  await settle();
  expect(page.querySelector('.d2-actions')).toBeNull();
  expect(send).not.toHaveBeenCalled();
});

test('a rejected save keeps the edit available for explicit retry', async () => {
  const { allowed, Calendar, send, button, settle, page } = await start();
  allowed.set({ DatePicker: Calendar });
  await settle();
  send.mockRejectedValueOnce(new Error('temporary failure'));
  button('.edit').click();
  await settle();
  button('.d2-actions button').click();
  await settle();
  expect(page.textContent).toContain('Not saved');
  expect(send).toHaveBeenCalledTimes(1);
  button('.d2-actions button').click();
  await settle();
  expect(send).toHaveBeenCalledTimes(2);
  expect(page.textContent).toContain('Saved');
});

test('invalid backend data does not invoke a loader and an incompatible edit cannot be sent', async () => {
  const { allowed, Calendar, loader, send, button, settle, setView, page } = await start();
  setView('2026-02-29');
  await settle();
  allowed.set({ DatePicker: Calendar });
  await settle();
  expect(loader).not.toHaveBeenCalled();
  expect(page.textContent).toContain('does not match');
  setView('2028-02-29');
  await settle();
  button('.wrong').click();
  await settle();
  expect(button('.d2-actions button').disabled).toBe(true);
  expect(page.textContent).toContain('valid value');
  expect(send).not.toHaveBeenCalled();
});

test('a read-only request cannot submit even if the custom renderer calls edit', async () => {
  const { allowed, Calendar, send, button, settle, page } = await start(false);
  allowed.set({ DatePicker: Calendar });
  await settle();
  button('.edit').click();
  await settle();
  expect(send).not.toHaveBeenCalled();
  expect(page.querySelector('.d2-actions')).toBeNull();
});

test('controls reject partial values, ambiguous options and mismatched data instead of trimming edits', () => {
  const { TextBox, DropDownList, Slider } = controlGroup(
    { TextBox: 'text', DropDownList: 'selectedId', Slider: 'number' },
    async () => HostDate,
  );
  const control = create(ControlSchema, {
    component: 'TextBox',
    label: 'Name',
    data: { value: { case: 'text', value: 'a long edit' } },
  });
  expect(validControl(TextBox, control, control.data, { ...DEFAULT_LIMITS, characters: 6 })).toBe(false);
  expect(validControl(Slider, control, control.data, DEFAULT_LIMITS)).toBe(false);
  const choice = create(ControlSchema, {
    component: 'DropDownList',
    label: 'Name',
    options: [
      { id: 'x', label: 'A' },
      { id: 'x', label: 'B' },
    ],
    data: { value: { case: 'selectedId', value: 'x' } },
  });
  expect(validControl(DropDownList, choice, choice.data, DEFAULT_LIMITS)).toBe(false);
  const range = create(ControlSchema, {
    component: 'Slider',
    label: 'Scale',
    min: 0,
    max: 100,
    step: 5,
    data: { value: { case: 'number', value: 12 } },
  });
  expect(validControl(Slider, range, range.data, DEFAULT_LIMITS)).toBe(false);
});

test('a failed lazy import can be retried without reloading the view', async () => {
  const { allowed, Calendar, loader, settle, page, button } = await start();
  loader.mockRejectedValueOnce(new Error('chunk unavailable'));
  allowed.set({ DatePicker: Calendar });
  await settle();
  expect(page.querySelector('d2-control [role=alert]')).toBeTruthy();
  expect(page.querySelector('.d2-actions')).toBeNull();
  button('d2-control button').click();
  await settle();
  expect(loader).toHaveBeenCalledTimes(2);
  expect(page.textContent).toContain('Calendar 2026-12-18');
});

test('a local read-only renderer wins over an editable request and discards an earlier draft', async () => {
  const { allowed, Calendar, settle, page, button, send } = await start();
  allowed.set({ DatePicker: Calendar });
  await settle();
  button('.edit').click();
  await settle();
  expect(button('.d2-actions button').disabled).toBe(false);
  allowed.set({ DatePicker: { ...Calendar, editable: false } });
  await settle();
  expect(page.querySelector('.d2-actions')).toBeNull();
  allowed.set({ DatePicker: Calendar });
  await settle();
  expect(button('.d2-actions button').disabled).toBe(true);
  expect(send).not.toHaveBeenCalled();
});

test('invalid calendar dates, masks, option references and table rows are rejected', () => {
  const controls = controlGroup(
    { DatePicker: 'date', MaskedTextBox: 'text', Grid: 'table', DropDownTree: 'selectedId' },
    async () => HostDate,
  );
  const valid = (component: keyof typeof controls, init: MessageInitShape<typeof ControlSchema>) => {
    const field = create(ControlSchema, { label: 'Example', component, ...init });
    return validControl(controls[component], field, field.data, DEFAULT_LIMITS);
  };
  expect(valid('DatePicker', { data: { value: { case: 'date', value: '1899-12-31' } } })).toBe(false);
  expect(valid('DatePicker', { data: { value: { case: 'date', value: '2099-12-31' } } })).toBe(true);
  expect(valid('DatePicker', { data: { value: { case: 'date', value: '2100-01-01' } } })).toBe(false);
  expect(valid('MaskedTextBox', { mask: '000-000', data: { value: { case: 'text', value: '003987' } } })).toBe(true);
  expect(valid('MaskedTextBox', { mask: '000-000', data: { value: { case: 'text', value: '003-987' } } })).toBe(false);
  expect(valid('MaskedTextBox', { mask: '00x', data: { value: { case: 'text', value: '12' } } })).toBe(false);
  expect(
    valid('DropDownTree', {
      options: [{ id: 'a', label: 'A', parentId: 'b' }],
      data: { value: { case: 'selectedId', value: 'a' } },
    }),
  ).toBe(false);
  expect(
    valid('Grid', {
      data: { value: { case: 'table', value: { columns: ['Team', 'Items'], rows: [{ cells: ['Design'] }] } } },
    }),
  ).toBe(false);
});
