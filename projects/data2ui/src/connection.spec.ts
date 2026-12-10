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

const END = Symbol('Ende');
interface Stream {
  caseId: string;
  signal: AbortSignal;
  push(view: CaseView | null): void;
  fail(error: unknown): void;
  end(): void;
}

/** Steht für das Backend: Der Test bestimmt, was jeder Stream liefert. */
class FakeClient {
  readonly streams: Stream[] = [];
  readonly submit = vi.fn(async () => {});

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
    this.streams.push({ caseId, signal, push: (view) => add(() => view), fail, end: () => add(() => END) });
    signal.addEventListener('abort', () => fail(new Error('abgebrochen')));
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

@Component({ imports: [Data2uiCasePanel], template: `<data2ui-case-panel [caseId]="caseId()" />` })
class Host {
  readonly caseId = signal('A');
}

const briefing = (caseId: string) => create(CaseViewSchema, { ...exampleView('briefing'), caseId });

// Angular merkt sich über Tests hinweg, wie das Panel seine Verbindung baut. Darum fragt die
// Verbindung bei jedem Aufbau hier nach dem Client des laufenden Tests.
let client: FakeClient;

/** Wie viele ältere Seiten: Angular prüft sie bei jedem Durchgang ganz, ob sich etwas geändert hat oder nicht. */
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

test('ein anderer Case schliesst die alte Verbindung und öffnet eine neue', async () => {
  const { client, host, page, settle } = await start();
  client.streams[0].push(briefing('A'));
  await settle();
  expect(page.textContent).toContain('Die Warteschlange liegt');

  host.caseId.set('B');
  await settle();
  expect(client.streams.map(({ caseId, signal }) => [caseId, signal.aborted])).toEqual([
    ['A', true],
    ['B', false],
  ]);
  expect(page.textContent).not.toContain('Die Warteschlange liegt');
  expect(page.textContent).not.toContain('Keine Verbindung');
});

test('stürzt die Anzeige ab, bleibt die Verbindung offen, und der nächste Stand bringt sie zurück', async () => {
  const { client, page, settle } = await start();
  client.streams[0].push({ ...briefing('A'), sections: [null] } as unknown as CaseView);
  await settle();
  expect(page.textContent).toContain('Der Assistent lässt sich gerade nicht anzeigen.');
  expect(client.streams).toHaveLength(1);
  expect(client.streams[0].signal.aborted).toBe(false);

  client.streams[0].push(briefing('A'));
  await settle();
  expect(page.textContent).toContain('Die Warteschlange liegt');
});

test('ohne Berechtigung bleibt nichts stehen und es folgt kein neuer Versuch', async () => {
  const { client, page, settle } = await start();
  client.streams[0].push(briefing('A'));
  await settle();
  client.streams[0].fail(new ConnectError('nein', Code.PermissionDenied));
  await settle(1_400);
  expect(page.textContent).toContain('Für diesen Case fehlt dir die Berechtigung.');
  expect(page.textContent).not.toContain('Die Warteschlange liegt');
  expect(client.streams).toHaveLength(1);
});

test('endet eine laufende Verbindung, ist der erste neue Versuch still', async () => {
  const { client, page, settle } = await start();
  client.streams[0].push(null);
  client.streams[0].push(briefing('A'));
  await settle();
  client.streams[0].end();
  await settle(1_400);
  expect(client.streams).toHaveLength(2);
  expect(page.textContent).toContain('Die Warteschlange liegt');
  expect(page.textContent).not.toContain('Keine Verbindung');

  // Scheitert auch der neue Versuch, erfährt es der Operator. Der letzte Stand bleibt stehen.
  client.streams[1].fail(new ConnectError('weg', Code.Unavailable));
  await settle();
  expect(page.textContent).toContain('Keine Verbindung zum Assistenten.');
  expect(page.textContent).toContain('Die Warteschlange liegt');
});

test('ein überlastetes Backend bekommt eine lange Pause', async () => {
  const { client, page, settle } = await start();
  client.streams[0].fail(new ConnectError('zu viel', Code.ResourceExhausted));
  await settle(1_600);
  expect(page.textContent).toContain('Der Assistent ist gerade überlastet.');
  expect(client.streams).toHaveLength(1);
});

test('läuft das Token ab, verbindet sich das Panel still neu', async () => {
  const { page, settle } = await start();
  client.streams[0].push(briefing('A'));
  await settle();
  client.streams[0].fail(new ConnectError('abgelaufen', Code.Unauthenticated));
  await settle(1_400);
  expect(client.streams).toHaveLength(2);
  expect(page.textContent).not.toContain('Anmeldung');

  // Scheitert auch der neue Versuch an der Anmeldung, erfährt es der Operator.
  client.streams[1].fail(new ConnectError('abgelaufen', Code.Unauthenticated));
  await settle();
  expect(page.textContent).toContain('Die Anmeldung ist abgelaufen. Bitte neu anmelden.');
});

test('eine Flut von Ständen lässt Angular die Seite nicht bei jedem Stand prüfen', async () => {
  const { page, settle } = await start(EagerHost, 10);
  checked.mockClear();
  for (let i = 1; i <= 200; i++) {
    const view = briefing('A');
    if (view.sections[0].content.case === 'briefing') view.sections[0].content.value.text = `Stand ${i}`;
    client.streams[0].push(view);
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
  await settle(200);
  expect(page.textContent).toContain('Stand 200');
  // 200 Stände in gut einer halben Sekunde, zehn Zeichnungen je Sekunde erlaubt.
  expect(checked.mock.calls.length).toBeLessThan(40);
});
