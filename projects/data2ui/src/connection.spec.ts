import { ChangeDetectionStrategy, Component, ErrorHandler, type Type, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { create } from '@bufbuild/protobuf';
import { Code, ConnectError } from '@connectrpc/connect';
import { expect, test, vi } from 'vitest';
import { CaseConnection } from './case-connection';
import { Data2uiCasePanel } from './case-panel';
import { Data2uiClient } from './client';
import { provideData2ui } from './config';
import { exampleView } from './examples';
import { type CaseView, CaseViewSchema } from './gen/rhein/data2ui/v1/data2ui_pb';

const END = Symbol('end');
interface Stream {
  caseId: string;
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
  readonly submit = vi.fn(async () => {});
  /** The panel replaces this function, as it does with the real client. */
  accessToken: () => string | null | undefined = () => undefined;

  async *watch(caseId: string, signal: AbortSignal): AsyncGenerator<CaseView | null> {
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
    this.streams.push({ caseId, token, signal, push: (view) => add(() => view), fail, end: () => add(() => END) });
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
  template: `<data2ui-case-panel [caseId]="caseId()" [accessToken]="accessToken()" />`,
})
class Host {
  readonly caseId = signal('A');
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
  changeDetection: ChangeDetectionStrategy.Eager,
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
  client.streams[0].fail(new ConnectError('no', Code.PermissionDenied));
  await settle(1_400);
  expect(page.textContent).toContain('You do not have permission to see this case.');
  expect(page.textContent).not.toContain('The review queue has been above its limit');
  expect(client.streams).toHaveLength(1);
});

test('after "no permission", a new token starts the panel again and the message disappears', async () => {
  const { client, host, page, settle } = await start();
  client.streams[0].fail(new ConnectError('no', Code.PermissionDenied));
  await settle();
  expect(page.textContent).toContain('You do not have permission to see this case.');

  host.accessToken.set('token-2');
  await settle();
  expect(client.streams.map(({ token }) => token)).toEqual(['token-1', 'token-2']);
  expect(page.textContent).not.toContain('You do not have permission');

  client.streams[1].push(briefing('A'));
  await settle();
  expect(page.textContent).toContain('The review queue has been above its limit');
});

test('when a running connection ends, the first new attempt is silent', async () => {
  const { client, page, settle } = await start();
  client.streams[0].push(null);
  client.streams[0].push(briefing('A'));
  await settle();
  client.streams[0].end();
  await settle(1_400);
  expect(client.streams).toHaveLength(2);
  expect(page.textContent).toContain('The review queue has been above its limit');
  expect(page.textContent).not.toContain('No connection');

  // If the new attempt fails too, the operator is told. The last state stays on screen.
  client.streams[1].fail(new ConnectError('gone', Code.Unavailable));
  await settle();
  expect(page.textContent).toContain('No connection to the assistant.');
  expect(page.textContent).toContain('The review queue has been above its limit');
});

test('an overloaded backend gets a long pause', async () => {
  const { client, page, settle } = await start();
  client.streams[0].fail(new ConnectError('too much', Code.ResourceExhausted));
  await settle(1_600);
  expect(page.textContent).toContain('The assistant is overloaded.');
  expect(client.streams).toHaveLength(1);
});

test('when the token expires, the panel reconnects silently', async () => {
  const { page, settle } = await start();
  client.streams[0].push(briefing('A'));
  await settle();
  client.streams[0].fail(new ConnectError('expired', Code.Unauthenticated));
  await settle(1_400);
  expect(client.streams).toHaveLength(2);
  expect(page.textContent).not.toContain('session');

  // If the new attempt fails at sign-in too, the operator is told.
  client.streams[1].fail(new ConnectError('expired', Code.Unauthenticated));
  await settle();
  expect(page.textContent).toContain('Your session has expired. Please sign in again.');
});

test('after "session expired", a new token reconnects without waiting for the long pause', async () => {
  const { client, host, page, settle } = await start();
  client.streams[0].fail(new ConnectError('expired', Code.Unauthenticated));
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
