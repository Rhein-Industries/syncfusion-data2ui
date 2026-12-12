import { ChangeDetectionStrategy, Component, ErrorHandler, type Type, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { create } from '@bufbuild/protobuf';
import { StringValueSchema } from '@bufbuild/protobuf/wkt';
import { RpcError, StatusCode } from 'grpc-web';
import { expect, test, vi } from 'vitest';
import { CaseConnection } from './case-connection';
import { Data2uiCasePanel } from './case-panel';
import { Data2uiClient } from './client';
import { provideData2ui } from './config';
import { type Data2uiContext, createData2uiContext } from './context';
import { exampleView } from './examples';
import { type CaseView, CaseViewSchema } from './gen/rhein/data2ui/v1/data2ui_pb';
import type { Data2uiErrorEvent } from './rpc-errors';
import type { OperatorInput } from './section';

const END = Symbol('end');
interface Stream {
  caseId: string;
  context?: Data2uiContext;
  /** The panel's own token at the moment the stream was opened. */
  token: string | null | undefined;
  signal: AbortSignal;
  push(view: CaseView | null): void;
  fail(error: unknown): void;
  end(): void;
}

/** Stands in for the backend: the test decides what each stream delivers. */
class FakeClient {
  readonly streams: Stream[] = [];
  readonly submit = vi.fn(
    async (_caseId: string, _sectionId: string, _input: OperatorInput, _context?: Data2uiContext) => {},
  );
  /** The panel replaces this function, as it does with the real client. */
  accessToken: () => string | null | undefined = () => undefined;

  async *watch(caseId: string, signal: AbortSignal, context?: Data2uiContext): AsyncGenerator<CaseView | null> {
    const events: (() => CaseView | null | typeof END)[] = [];
    let wake = () => {};
    const add = (event: () => CaseView | null | typeof END) => {
      events.push(event);
      wake();
    };
    const fail = (error: unknown) =>
      add(() => {
        throw error;
      });
    const token = this.accessToken();
    this.streams.push({
      caseId,
      context,
      token,
      signal,
      push: (view) => add(() => view),
      fail,
      end: () => add(() => END),
    });
    signal.addEventListener('abort', () => fail(new Error('aborted')));
    for (;;) {
      while (events.length) {
        const value = events.shift()!();
        if (value === END) return;
        yield value;
      }
      await new Promise<void>((resolve) => (wake = resolve));
    }
  }
}

@Component({
  imports: [Data2uiCasePanel],
  template: `<data2ui-case-panel
    [caseId]="caseId()"
    [context]="context()"
    [accessToken]="accessToken()"
    (data2uiError)="errors.push($event)"
  />`,
})
class Host {
  readonly errors: Data2uiErrorEvent[] = [];
  readonly caseId = signal('A');
  readonly context = signal<Data2uiContext | null | undefined>(undefined);
  readonly accessToken = signal('token-1');
}

const briefing = (caseId: string) => create(CaseViewSchema, { ...exampleView('briefing'), caseId });

// Angular remembers across tests how the panel builds its connection. That is why every new connection
// asks here for the client of the running test.
let client: FakeClient;

/** Like many older pages: Angular checks all of it on every pass, whether something changed or not. */
const checked = vi.fn();
@Component({
  imports: [Data2uiCasePanel],
  changeDetection: ChangeDetectionStrategy.Default,
  template: `<data2ui-case-panel caseId="A" />{{ check() }}`,
})
class EagerHost {
  protected check(): string {
    checked();
    return '';
  }
}

async function start(host: Type<unknown> = Host, redrawsPerSecond = 1_000) {
  client = new FakeClient();
  const handleError = vi.fn();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  TestBed.configureTestingModule({
    providers: [{ provide: ErrorHandler, useValue: { handleError } }, provideData2ui({ limits: { redrawsPerSecond } })],
  });
  TestBed.overrideComponent(CaseConnection, {
    set: { providers: [{ provide: Data2uiClient, useFactory: () => client }] },
  });
  const fixture = TestBed.createComponent(host);
  fixture.autoDetectChanges();
  const page: HTMLElement = fixture.nativeElement;
  const settle = async (ms = 10) => {
    await new Promise((resolve) => setTimeout(resolve, ms));
    await fixture.whenStable();
  };
  await settle();
  return { client, host: fixture.componentInstance as Host, page, settle };
}

test('another case closes the old connection and opens a new one', async () => {
  const { client, host, page, settle } = await start();
  client.streams[0].push(briefing('A'));
  await settle();
  expect(page.textContent).toContain('The review queue has been above its limit');

  host.caseId.set('B');
  await settle();
  expect(client.streams.map(({ caseId, signal }) => [caseId, signal.aborted])).toEqual([
    ['A', true],
    ['B', false],
  ]);
  expect(page.textContent).not.toContain('The review queue has been above its limit');
  expect(page.textContent).not.toContain('No connection');
});

test('a new context replaces the assessment and applies to watches and operator inputs', async () => {
  const { client, host, page, settle } = await start();
  const partContext = (partId: string) => createData2uiContext(StringValueSchema, { value: partId });
  const first = partContext('part-a');
  host.context.set(first);
  await settle();
  expect(client.streams[0].signal.aborted).toBe(true);
  expect(client.streams[1].context).toEqual(first);
  client.streams[1].push(briefing('A'));
  await settle();
  expect(page.textContent).toContain('The review queue has been above its limit');

  host.context.set(partContext('part-a'));
  await settle();
  expect(client.streams).toHaveLength(2);

  const second = partContext('part-b');
  host.context.set(second);
  await settle();
  const active = client.streams[2];
  expect(client.streams[1].signal.aborted).toBe(true);
  expect(active.caseId).toBe('A');
  expect(active.context).toEqual(second);
  expect(vi.mocked(console.warn).mock.calls.flat().join(' ')).not.toContain('NG0956');
  expect(page.textContent).not.toContain('The review queue has been above its limit');

  active.push(create(CaseViewSchema, { ...exampleView('nextSteps'), caseId: 'A' }));
  await settle();
  page.querySelectorAll<HTMLInputElement>('d2-next-steps input[type=checkbox]')[1].click();
  await settle();
  expect(client.submit).toHaveBeenCalledOnce();
  expect(client.submit).toHaveBeenCalledWith(
    'A',
    'nextSteps',
    expect.objectContaining({ case: 'step', value: expect.objectContaining({ stepId: 'b', done: true }) }),
    second,
  );
});

test('a new token ends the running stream and opens a new one at once, while the current state stays', async () => {
  const { client, host, page, settle } = await start();
  client.streams[0].push(briefing('A'));
  await settle();

  host.accessToken.set('token-2');
  await settle();
  expect(client.streams.map(({ caseId, token, signal }) => [caseId, token, signal.aborted])).toEqual([
    ['A', 'token-1', true],
    ['A', 'token-2', false],
  ]);
  expect(page.textContent).toContain('The review queue has been above its limit');
  expect(page.textContent).not.toContain('No connection');
});

test('if the display crashes, the connection stays open and the next state brings the display back', async () => {
  const { client, page, settle } = await start();
  client.streams[0].push({ ...briefing('A'), sections: [null] } as unknown as CaseView);
  await settle();
  expect(page.textContent).toContain('The assistant cannot be shown right now.');
  expect(client.streams).toHaveLength(1);
  expect(client.streams[0].signal.aborted).toBe(false);

  client.streams[0].push(briefing('A'));
  await settle();
  expect(page.textContent).toContain('The review queue has been above its limit');
});

test('without permission, nothing stays on screen and no new attempt follows', async () => {
  const { client, page, settle } = await start();
  client.streams[0].push(briefing('A'));
  await settle();
  client.streams[0].fail(new RpcError(StatusCode.PERMISSION_DENIED, 'no', {}));
  await settle(1_400);
  expect(page.textContent).toContain('You do not have permission to see this case.');
  expect(page.textContent).not.toContain('The review queue has been above its limit');
  expect(client.streams).toHaveLength(1);
});

test('after "no permission", a new token starts the panel again and the message disappears', async () => {
  const { client, host, page, settle } = await start();
  client.streams[0].fail(new RpcError(StatusCode.PERMISSION_DENIED, 'no', {}));
  await settle();
  expect(page.textContent).toContain('You do not have permission to see this case.');
  expect(host.errors).toEqual([
    {
      caseId: 'A',
      operation: 'WatchCase',
      problem: 'denied',
      statusCode: StatusCode.PERMISSION_DENIED,
      willRetry: false,
    },
  ]);

  host.accessToken.set('token-2');
  await settle();
  expect(client.streams.map(({ token }) => token)).toEqual(['token-1', 'token-2']);
  expect(page.textContent).not.toContain('You do not have permission');

  client.streams[1].push(briefing('A'));
  await settle();
  expect(page.textContent).toContain('The review queue has been above its limit');
});

test('when a running connection ends, the first new attempt is silent', async () => {
  const { client, host, page, settle } = await start();
  client.streams[0].push(null);
  client.streams[0].push(briefing('A'));
  await settle();
  client.streams[0].end();
  await settle(1_400);
  expect(client.streams).toHaveLength(2);
  expect(page.textContent).toContain('The review queue has been above its limit');
  expect(page.textContent).not.toContain('No connection');

  expect(host.errors).toEqual([]);
  // If the new attempt fails too, the operator is told. The last state stays on screen.
  client.streams[1].fail(new RpcError(StatusCode.UNAVAILABLE, 'gone', {}));
  // The Syncfusion Message initializes on its own timer, outside Angular's render cycle.
  await vi.waitFor(() => expect(page.textContent).toContain('No connection to the assistant.'));
  expect(host.errors).toEqual([
    {
      caseId: 'A',
      operation: 'WatchCase',
      problem: 'offline',
      statusCode: StatusCode.UNAVAILABLE,
      willRetry: true,
    },
  ]);
  expect(page.textContent).toContain('The review queue has been above its limit');
});

test('an overloaded backend gets a long pause', async () => {
  const { client, page, settle } = await start();
  client.streams[0].fail(new RpcError(StatusCode.RESOURCE_EXHAUSTED, 'too much', {}));
  await settle(1_600);
  expect(page.textContent).toContain('The assistant is overloaded.');
  expect(client.streams).toHaveLength(1);
});

test('when the token expires, the panel reconnects silently', async () => {
  const { page, settle } = await start();
  client.streams[0].push(briefing('A'));
  await settle();
  client.streams[0].fail(new RpcError(StatusCode.UNAUTHENTICATED, 'expired', {}));
  await settle(1_400);
  expect(client.streams).toHaveLength(2);
  expect(page.textContent).not.toContain('session');

  // If the new attempt fails at sign-in too, the operator is told.
  client.streams[1].fail(new RpcError(StatusCode.UNAUTHENTICATED, 'expired', {}));
  await vi.waitFor(() => expect(page.textContent).toContain('Your session has expired. Please sign in again.'));
});

test('after "session expired", a new token reconnects without waiting for the long pause', async () => {
  const { client, host, page, settle } = await start();
  client.streams[0].fail(new RpcError(StatusCode.UNAUTHENTICATED, 'expired', {}));
  // Longer than a short pause can last: without a new token, the panel would go on waiting.
  await settle(1_600);
  expect(page.textContent).toContain('Your session has expired. Please sign in again.');
  expect(client.streams).toHaveLength(1);

  host.accessToken.set('token-2');
  await settle();
  expect(client.streams.map(({ token }) => token)).toEqual(['token-1', 'token-2']);

  client.streams[1].push(briefing('A'));
  await settle();
  expect(page.textContent).toContain('The review queue has been above its limit');
  expect(page.textContent).not.toContain('session');
});

test('a flood of states does not make Angular check the page for every state', async () => {
  const { page, settle } = await start(EagerHost, 10);
  checked.mockClear();
  for (let i = 1; i <= 200; i++) {
    const view = briefing('A');
    if (view.sections[0].content.case === 'briefing') view.sections[0].content.value.text = `State ${i}`;
    client.streams[0].push(view);
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
  await settle(200);
  expect(page.textContent).toContain('State 200');
  // 200 states in a little over half a second, with ten redraws per second allowed.
  expect(checked.mock.calls.length).toBeLessThan(40);
});

@Component({
  imports: [Data2uiCasePanel],
  providers: [provideData2ui({ limits: { sizeChangesPerMinute: 120 } })],
  template: `<data2ui-case-panel caseId="A" [context]="context()" [sizes]="sizes" />`,
})
class ContextSizeHost {
  readonly context = signal(createData2uiContext(StringValueSchema, { value: 'part-a' }));
  readonly sizes = { small: { width: 320 }, large: { width: 650 } };
}

test('switching parts cancels pending resize requests from the previous part', async () => {
  const { client, host, page, settle } = await start(ContextSizeHost);
  const frame = page.querySelector<HTMLElement>('data2ui-case-panel')!;
  const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const requestSize = (name: string) =>
    client.streams[0].push(
      create(CaseViewSchema, {
        caseId: 'A',
        sections: briefing('A').sections,
        size: { name },
      }),
    );
  requestSize('small');
  await settle();
  expect(frame.style.width).toBe('320px');

  // At 120 changes per minute, the second size waits for 500 ms.
  requestSize('large');
  await pause(60);
  expect(frame.style.width).toBe('320px');
  host.context.set(createData2uiContext(StringValueSchema, { value: 'part-b' }));
  await vi.waitFor(() => expect(client.streams).toHaveLength(2));
  client.streams[1].push(briefing('A'));
  await pause(600);
  expect(frame.style.width).toBe('320px');
});

test('the host sees a typed save failure without request or exception details', async () => {
  const { client, host, page, settle } = await start();
  client.streams[0].push(create(CaseViewSchema, { ...exampleView('nextSteps'), caseId: 'A' }));
  client.submit.mockRejectedValueOnce(new RpcError(StatusCode.FAILED_PRECONDITION, 'backend detail', {}));
  await settle();
  page.querySelectorAll<HTMLInputElement>('d2-next-steps input[type=checkbox]')[1].click();
  await settle();
  expect(host.errors).toEqual([
    {
      caseId: 'A',
      operation: 'SubmitInput',
      sectionId: 'nextSteps',
      problem: 'stale',
      statusCode: StatusCode.FAILED_PRECONDITION,
      willRetry: false,
    },
  ]);
  expect(page.textContent).toContain('Not saved');
});

test('an input failure arriving after switching parts stays with its old view', async () => {
  const { client, host, page, settle } = await start();
  let reject!: (reason: Error) => void;
  client.submit.mockReturnValueOnce(new Promise<void>((_, fail) => (reject = fail)));
  client.streams[0].push(create(CaseViewSchema, { ...exampleView('nextSteps'), caseId: 'A' }));
  await settle();
  page.querySelectorAll<HTMLInputElement>('d2-next-steps input[type=checkbox]')[1].click();
  expect(client.submit).toHaveBeenCalledOnce();
  host.context.set(createData2uiContext(StringValueSchema, { value: 'part-b' }));
  await settle();
  reject(new Error('late error'));
  await settle();
  expect(host.errors).toEqual([]);
  expect(page.textContent).not.toContain('Not saved');
});
