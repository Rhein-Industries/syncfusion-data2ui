import {
  ChangeDetectionStrategy,
  Component,
  type DebugElement,
  getDebugNode,
  ErrorHandler,
  Injector,
  inject,
  input,
  provideZonelessChangeDetection,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { create } from '@bufbuild/protobuf';
import { beforeEach, expect, test, vi } from 'vitest';
import { Data2uiCaseView } from './case-view';
import { DATA2UI_CONFIG, type Data2uiConfig, GERMAN, provideData2ui } from './config';
import { exampleView } from './examples';
import { type CaseView, CaseViewSchema, SizeSchema } from './gen/rhein/data2ui/v1/data2ui_pb';
import type { DataOf, Kind } from './kinds';
import {
  InputFailedError,
  type OperatorInput,
  SEND_INPUT,
  SectionComponent,
  type SendInput,
  failureText,
} from './section';
import type { Data2uiErrorEvent } from './rpc-errors';
import type { Data2uiSize, Data2uiSizes } from './size';

/**
 * A part of the web app that comes after Data2UI in the tree. If Data2UI makes Angular abort its
 * check, this part no longer updates.
 */
@Component({ selector: 'after-panel', template: `<output>{{ counter() }}</output>` })
class AfterPanel {
  readonly counter = input(0);
}

/** Stands in for a page of the web app. */
@Component({
  imports: [AfterPanel, Data2uiCaseView],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <data2ui-case-view
      [view]="view()!"
      [send]="send"
      [sizes]="sizes()"
      [locked]="locked()"
      [(size)]="size"
      (data2uiError)="errors.push($event)"
    />
    <after-panel [counter]="counter()" />
  `,
})
class Host {
  readonly view = signal<CaseView | null>(views('briefing', 'facts'));
  readonly errors: Data2uiErrorEvent[] = [];
  readonly counter = signal(0);
  readonly sizes = signal<Data2uiSizes | null>(null);
  readonly locked = signal(false);
  readonly size = signal<Data2uiSize | null>(null);
  onInput: SendInput = async () => {};
  readonly send: SendInput = (id, value) => this.onInput(id, value);
}

const views = (...kinds: Kind[]): CaseView =>
  create(CaseViewSchema, { caseId: 'A', sections: kinds.flatMap((kind) => exampleView(kind).sections) });

/** Data that makes the section "Key facts" fail while it is drawn. */
function damaged(): CaseView {
  const view = views('briefing', 'facts');
  (view.sections[1].content as { value: unknown }).value = undefined;
  return view;
}

const titles = (page: HTMLElement) =>
  [...page.querySelectorAll('[role=heading]')].map((title) => title.textContent?.trim());

const handleError = vi.fn();
beforeEach(() => handleError.mockClear());

async function start(config: Data2uiConfig = {}) {
  const limits = { redrawsPerSecond: 1_000, sizeChangesPerMinute: Infinity, ...config.limits };
  TestBed.configureTestingModule({
    providers: [{ provide: ErrorHandler, useValue: { handleError } }, provideData2ui({ ...config, limits })],
  });
  const fixture = TestBed.createComponent(Host);
  fixture.autoDetectChanges();
  const page: HTMLElement = fixture.nativeElement;
  const settle = async (ms = 10) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await fixture.whenStable();
  };
  await settle();
  return { host: fixture.componentInstance, page, settle };
}

test('a crash affects only its own section and ends with new data', async () => {
  const { host, page, settle } = await start();
  expect(page.textContent).toContain('Queue A');

  host.view.set(damaged());
  host.counter.set(1);
  await settle();
  expect(page.textContent).toContain('This part cannot be shown.');
  expect(page.textContent).toContain('The review queue has been above its limit');
  expect(page.querySelector('output')?.textContent).toBe('1');
  expect(handleError).toHaveBeenCalledOnce();

  host.counter.set(2);
  await settle();
  expect(page.querySelector('output')?.textContent).toBe('2');

  host.view.set(views('briefing', 'facts'));
  await settle();
  expect(page.textContent).toContain('Queue A');
  expect(page.textContent).not.toContain('cannot be shown');
});

test('even completely unusable data does not affect the page', async () => {
  const { host, page, settle } = await start();
  host.view.set({ ...views('briefing'), sections: [null] } as unknown as CaseView);
  host.counter.set(1);
  await settle();
  expect(page.textContent).toContain('The assistant cannot be shown right now.');
  expect(page.querySelector('output')?.textContent).toBe('1');

  // The same case, valid data: the display comes back by itself.
  host.view.set(views('briefing'));
  await settle();
  expect(page.textContent).toContain('The review queue has been above its limit');
});

test('a new case starts clean even when the previous case exhausted its display retries', async () => {
  const { host, page, settle } = await start();
  const content = page.querySelector('d2-case-content');
  expect(content).not.toBeNull();
  host.view.set(views('briefing'));
  await settle();
  expect(page.querySelector('d2-case-content')).toBe(content);

  for (let i = 0; i < 5; i++) {
    host.view.set({ ...views('briefing'), sections: [null] } as unknown as CaseView);
    await settle();
  }
  host.view.set(views('facts'));
  await settle();
  expect(page.textContent).toContain('The assistant cannot be shown right now.');

  host.view.set({ ...views('facts'), caseId: 'B' });
  await settle();
  expect(page.textContent).toContain('Queue A');
  expect(page.querySelector('d2-broken')).toBeNull();
});

test('with the German texts, a broken section shows the German text', async () => {
  const { host, page, settle } = await start({ texts: GERMAN });
  host.view.set(damaged());
  await settle();
  expect(page.textContent).toContain(GERMAN.sectionBroken);
  expect(page.textContent).not.toContain('This part cannot be shown.');
});

test('if the view is missing or a size is unusable, the page keeps running', async () => {
  const { host, page, settle } = await start();
  host.view.set(null);
  host.sizes.set({ small: null } as never);
  host.size.set('small');
  host.counter.set(1);
  await settle();
  expect(page.querySelector('output')?.textContent).toBe('1');
  expect(page.querySelector('d2-case-content')).toBeNull();
  expect(handleError).not.toHaveBeenCalled();
});

test('a permanently broken part does not report its error for every state', async () => {
  const { host, settle } = await start({ design: { components: { facts: Crashing } } });
  for (let i = 0; i < 10; i++) {
    const view = views('briefing', 'facts');
    if (view.sections[1].content.case === 'facts') view.sections[1].content.value.facts[0].value = `State ${i}`;
    host.view.set(view);
    await settle();
  }
  // Once at the first crash, then by itself at most three times per minute.
  expect(handleError.mock.calls.length).toBeLessThanOrEqual(4);
});

@Component({ template: `Own facts: {{ data().facts.length }}` })
class OwnFacts extends SectionComponent<DataOf<'facts'>> {}

@Component({ template: '' })
class Crashing extends SectionComponent<DataOf<'facts'>> {
  constructor() {
    super();
    throw new Error('Crash during construction');
  }
}

test('the design sets titles, order and custom components', async () => {
  const { page } = await start({
    design: { sections: ['facts'], titles: { facts: 'Case details' }, components: { facts: OwnFacts } },
  });
  expect(titles(page)).toEqual(['Case details']);
  expect(page.textContent).toContain('Own facts: 2');
});

test('if a custom component crashes during construction, the rest stays on screen', async () => {
  const { page } = await start({ design: { components: { facts: Crashing } } });
  expect(page.textContent).toContain('The review queue has been above its limit');
  expect(page.textContent).toContain('This part cannot be shown.');
});

const failingFacts = signal(false);

@Component({ changeDetection: ChangeDetectionStrategy.OnPush, template: `{{ text() }}` })
class ReactiveFacts extends SectionComponent<DataOf<'facts'>> {
  protected text(): string {
    if (failingFacts()) throw new Error('Failed while rendering facts');
    return 'Reactive facts';
  }
}

test('an isolated section updates from its own signal and can retry without new data', async () => {
  TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
  const { page, settle } = await start({ design: { components: { facts: ReactiveFacts } } });
  expect(page.textContent).toContain('Reactive facts');

  failingFacts.set(true);
  await settle();
  expect(page.textContent).toContain('This part cannot be shown.');
  expect(handleError).toHaveBeenCalledOnce();

  failingFacts.set(false);
  page.querySelector<HTMLButtonElement>('d2-broken button')!.click();
  await settle();
  expect(page.textContent).toContain('Reactive facts');
});

const drawn = vi.fn();
@Component({ template: `{{ draw() }}` })
class Counting extends SectionComponent<DataOf<'briefing'>> {
  protected draw(): string {
    drawn(this.data().text);
    return this.data().text;
  }
}

test('many states in a short time: few are drawn, the last one always', async () => {
  const { host, page } = await start({
    limits: { redrawsPerSecond: 10 },
    design: { components: { briefing: Counting } },
  });
  for (let i = 1; i <= 100; i++) {
    const view = views('briefing');
    if (view.sections[0].content.case === 'briefing') view.sections[0].content.value.text = `State ${i}`;
    host.view.set(view);
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
  await new Promise((resolve) => setTimeout(resolve, 150));
  expect(page.textContent).toContain('State 100');
  expect(new Set(drawn.mock.calls.map(([text]) => text)).size).toBeLessThan(15);
});

test('the assistant gets only allowed sizes', async () => {
  const { host, page, settle } = await start();
  const frame = page.querySelector<HTMLElement>('data2ui-case-view')!;
  const request = async (name: string) => {
    host.view.set(
      create(CaseViewSchema, { ...views('briefing'), size: create(SizeSchema, { name, width: 999, height: 999 }) }),
    );
    await settle();
  };
  await request('large');
  expect(frame.style.width).toBe('');

  host.sizes.set({ small: { width: 320 }, large: { width: 640, height: 700 } });
  await request('huge');
  expect(frame.style.width).toBe('');
  await request('large');
  expect([frame.style.width, frame.style.height, host.size()]).toEqual(['640px', '700px', 'large']);

  // The web app itself may always set a size, even if the size is locked for Data2UI.
  host.locked.set(true);
  host.size.set({ width: 400 });
  await request('small');
  expect([frame.style.width, frame.style.height]).toEqual(['400px', '']);
});

test("the operator's choice takes precedence over the assistant's size request", async () => {
  const { host, page, settle } = await start();
  host.sizes.set({ small: { width: 320 }, large: { width: 640 } });
  await settle();
  [...page.querySelectorAll<HTMLButtonElement>('.d2-sizes button')]
    .find((b) => b.textContent?.includes('small'))!
    .click();
  host.view.set(create(CaseViewSchema, { ...views('briefing'), size: create(SizeSchema, { name: 'large' }) }));
  await settle();
  expect(host.size()).toBe('small');
});

test("the operator's choice applies only to their case", async () => {
  const { host, page, settle } = await start();
  host.sizes.set({ small: { width: 320 }, large: { width: 640 } });
  await settle();
  page.querySelector<HTMLButtonElement>('.d2-sizes button')!.click();
  host.view.set(
    create(CaseViewSchema, { ...views('briefing'), caseId: 'B', size: create(SizeSchema, { name: 'large' }) }),
  );
  await settle();
  expect(host.size()).toBe('large');
});

test('a size set by the web app itself still applies when its name no longer exists', async () => {
  const { host, page, settle } = await start();
  const frame = page.querySelector<HTMLElement>('data2ui-case-view')!;
  host.sizes.set({ small: { width: 320, height: 240 } });
  host.size.set('small');
  await settle();
  expect(frame.style.width).toBe('320px');
  // With "free", the dimensions stay, and the web app learns the new size.
  host.sizes.set('free');
  await settle();
  expect([frame.style.width, frame.style.height]).toEqual(['320px', '240px']);
  expect(host.size()).toEqual({ width: 320, height: 240 });
});

test('the limit for sections counts only what the design shows', async () => {
  const { host, page, settle } = await start({ limits: { sections: 1 }, design: { sections: ['briefing'] } });
  host.view.set(views('feedback', 'facts', 'briefing'));
  await settle();
  expect(titles(page)).toEqual(['Briefing']);
  expect(page.textContent).not.toContain('shortened');
});

const rejected = vi.fn();
@Component({ template: `<button type="button" (click)="rate()">Rate</button>` })
class Rating extends SectionComponent<DataOf<'briefing'>> {
  private readonly send = inject(SEND_INPUT);
  protected rate(): void {
    this.send(this.sectionId(), { case: 'feedback', value: { stars: 3 } }).catch(rejected);
  }
}

test('the web app gets complete inputs, and only as many as allowed', async () => {
  const { host, page, settle } = await start({
    limits: { inputsPerMinute: 2 },
    design: { components: { briefing: Rating } },
  });
  const received: OperatorInput[] = [];
  host.onInput = async (_id, input) => void received.push(input);
  for (let i = 0; i < 3; i++) page.querySelector<HTMLButtonElement>('d2-case-content button')!.click();
  await settle();
  expect(received).toHaveLength(2);
  expect(host.errors).toEqual([
    {
      caseId: 'A',
      operation: 'SubmitInput',
      sectionId: 'briefing',
      problem: 'busy',
      statusCode: null,
      willRetry: false,
    },
  ]);
  expect(received[0]).toMatchObject({ case: 'feedback', value: { stars: 3, comment: '' } });
});

test('with the German texts, an input refused by the limit rejects with the German text', async () => {
  const { page, settle } = await start({
    texts: GERMAN,
    limits: { inputsPerMinute: 1 },
    design: { components: { briefing: Rating } },
  });
  rejected.mockClear();
  for (let i = 0; i < 2; i++) page.querySelector<HTMLButtonElement>('d2-case-content button')!.click();
  await settle();
  expect(rejected).toHaveBeenCalledOnce();
  const [error] = rejected.mock.calls[0];
  expect(error).toBeInstanceOf(InputFailedError);
  expect(failureText(error)).toBe('Zu viele Eingaben. Bitte kurz warten.');
});

test('a place inherits all settings that it does not set itself', () => {
  const token = () => 'secret';
  TestBed.configureTestingModule({
    providers: [provideData2ui({ baseUrl: 'https://example.test', accessToken: token, limits: { entries: 7 } })],
  });
  const place = Injector.create({
    parent: TestBed.inject(Injector),
    providers: [provideData2ui(() => ({ limits: { characters: 9 }, design: { titles: { facts: 'Case details' } } }))],
  });
  expect(place.get(DATA2UI_CONFIG)).toMatchObject({
    baseUrl: 'https://example.test',
    accessToken: token,
    limits: { entries: 7, characters: 9 },
    design: { titles: { facts: 'Case details' } },
  });
});

test('a size set by the web app displaces any waiting size request, even if it equals the last one the frame set', async () => {
  const { host, settle } = await start({ limits: { sizeChangesPerMinute: 120 } });
  // Without whenStable: it would wait for exactly the size request that must not apply here yet.
  const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const request = (name: string) =>
    host.view.set(create(CaseViewSchema, { ...views('briefing'), size: create(SizeSchema, { name }) }));

  host.sizes.set({ small: { width: 320 }, medium: { width: 480 }, large: { width: 640 } });
  request('large');
  await settle();
  expect(host.size()).toBe('large');

  host.size.set('small');
  await pause(30);
  request('medium');
  await pause(30);
  expect(host.size()).toBe('small');

  host.size.set('large');
  await pause(700);
  expect(host.size()).toBe('large');
});

function chooseStars(page: HTMLElement, value: number, isInteracted = true) {
  const el = page.querySelector('d2-feedback input[ejs-rating]')!;
  (getDebugNode(el) as DebugElement).triggerEventHandler('valueChanged', { value, isInteracted });
}

function typeComment(page: HTMLElement, value: string) {
  const el = page.querySelector('d2-feedback ejs-textarea')!;
  (getDebugNode(el) as DebugElement).triggerEventHandler('input', { value });
}

test('a display limit preserves the full saved comment when changing only the rating', async () => {
  const { host, page, settle } = await start({ limits: { characters: 5 } });
  const received: OperatorInput[] = [];
  host.onInput = async (_id, input) => void received.push(input);
  const value = { stars: 4, comment: 'Keep this full comment' };
  host.view.set(
    create(CaseViewSchema, {
      caseId: 'A',
      sections: [{ id: 'rating', content: { case: 'feedback', value } }],
    }),
  );
  await settle();
  expect(page.querySelector('d2-feedback button')).toBeNull();
  chooseStars(page, 5, false);
  chooseStars(page, 4);
  expect(received).toHaveLength(0);
  chooseStars(page, 3);
  await settle();
  expect(received).toHaveLength(1);
  expect(received[0]).toMatchObject({ case: 'feedback', value: { stars: 3, comment: value.comment } });
});

test('saving stars or retrying never leaks an unfinished comment, even when the stream echoes the rating', async () => {
  const { host, page, settle } = await start();
  const received: OperatorInput[] = [];
  host.onInput = async (_id, input) => {
    received.push(input);
    if (received.length === 1) throw new Error('temporary failure');
  };
  const view = (stars: number) =>
    create(CaseViewSchema, {
      caseId: 'A',
      sections: [{ id: 'rating', content: { case: 'feedback', value: { stars, comment: 'Previous' } } }],
    });
  host.view.set(view(3));
  await settle();
  typeComment(page, 'Draft');
  chooseStars(page, 4);
  await settle();
  const button = () => page.querySelector<HTMLButtonElement>('d2-feedback button')!;
  expect(button().textContent?.trim()).toBe('Try again');
  expect(received[0]).toMatchObject({ case: 'feedback', value: { stars: 4, comment: 'Previous' } });
  button().click();
  await settle();
  expect(received[1]).toEqual(received[0]);
  host.view.set(view(4));
  await settle();
  expect(received).toHaveLength(2);
  expect(button().textContent?.trim()).toBe('Send');
  button().click();
  await settle();
  expect(received[2]).toMatchObject({ case: 'feedback', value: { stars: 4, comment: 'Draft' } });
  expect(page.querySelector('d2-feedback button')).toBeNull();
  chooseStars(page, 5);
  await settle();
  expect(received[3]).toMatchObject({ case: 'feedback', value: { stars: 5, comment: 'Draft' } });
});

test('all ticket and measurement values stay readable without the optional renderers', async () => {
  const { host, page, settle } = await start();
  host.view.set(views('tickets', 'measurements'));
  await settle();
  const tables = page.querySelectorAll<HTMLTableElement>('table.d2-table');
  expect(tables).toHaveLength(2);
  expect(tables[0].textContent).toContain('Pending items');
  expect(tables[0].querySelectorAll('tbody tr')).toHaveLength(6);
  expect(tables[1].textContent).toContain('Queue review requested');
  expect(tables[1].textContent).toContain('Open');
  expect(handleError).not.toHaveBeenCalled();
});
