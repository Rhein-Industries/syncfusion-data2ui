import { Component, ErrorHandler, Injector, inject, input, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { create } from '@bufbuild/protobuf';
import { beforeEach, expect, test, vi } from 'vitest';
import { Data2uiCaseView } from './case-view';
import { DATA2UI_CONFIG, type Data2uiConfig, provideData2ui } from './config';
import { exampleView } from './examples';
import { type CaseView, CaseViewSchema, SizeSchema } from './gen/rhein/data2ui/v1/data2ui_pb';
import type { DataOf, Kind } from './kinds';
import { type OperatorInput, SEND_INPUT, SectionComponent, type SendInput } from './section';
import type { Data2uiSize, Data2uiSizes } from './size';

/**
 * Ein Teil der Web-App, der im Baum nach Data2UI kommt. Bricht Data2UI die Prüfung ab, bleibt er stehen.
 */
@Component({ selector: 'after-panel', template: `<output>{{ counter() }}</output>` })
class AfterPanel {
  readonly counter = input(0);
}

/** Steht für eine Seite der Web-App. */
@Component({
  imports: [AfterPanel, Data2uiCaseView],
  template: `
    <data2ui-case-view [view]="view()!" [send]="send" [sizes]="sizes()" [locked]="locked()" [(size)]="size" />
    <after-panel [counter]="counter()" />
  `,
})
class Host {
  readonly view = signal<CaseView | null>(views('briefing', 'facts'));
  readonly counter = signal(0);
  readonly sizes = signal<Data2uiSizes | null>(null);
  readonly locked = signal(false);
  readonly size = signal<Data2uiSize | null>(null);
  onInput: SendInput = async () => {};
  readonly send: SendInput = (id, value) => this.onInput(id, value);
}

const views = (...kinds: Kind[]): CaseView =>
  create(CaseViewSchema, { caseId: 'A', sections: kinds.flatMap((kind) => exampleView(kind).sections) });

/** Daten, an denen der Abschnitt «Angaben» beim Zeichnen scheitert. */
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

test('ein Absturz trifft nur seinen Abschnitt und endet mit neuen Daten', async () => {
  const { host, page, settle } = await start();
  expect(page.textContent).toContain('Liste A');

  host.view.set(damaged());
  host.counter.set(1);
  await settle();
  expect(page.textContent).toContain('Dieser Teil lässt sich nicht anzeigen.');
  expect(page.textContent).toContain('Die Warteschlange liegt');
  expect(page.querySelector('output')?.textContent).toBe('1');
  expect(handleError).toHaveBeenCalledOnce();

  host.counter.set(2);
  await settle();
  expect(page.querySelector('output')?.textContent).toBe('2');

  host.view.set(views('briefing', 'facts'));
  await settle();
  expect(page.textContent).toContain('Liste A');
  expect(page.textContent).not.toContain('lässt sich nicht anzeigen');
});

test('auch ganz unbrauchbare Daten treffen die Seite nicht', async () => {
  const { host, page, settle } = await start();
  host.view.set({ ...views('briefing'), sections: [null] } as unknown as CaseView);
  host.counter.set(1);
  await settle();
  expect(page.textContent).toContain('Der Assistent lässt sich gerade nicht anzeigen.');
  expect(page.querySelector('output')?.textContent).toBe('1');

  // Derselbe Case, gültige Daten: Die Anzeige kommt von selbst zurück.
  host.view.set(views('briefing'));
  await settle();
  expect(page.textContent).toContain('Die Warteschlange liegt');
});

test('fehlt die Ansicht oder ist eine Grösse unbrauchbar, läuft die Seite weiter', async () => {
  const { host, page, settle } = await start();
  host.view.set(null);
  host.sizes.set({ klein: null } as never);
  host.size.set('klein');
  host.counter.set(1);
  await settle();
  expect(page.querySelector('output')?.textContent).toBe('1');
  expect(page.querySelector('d2-case-content')).toBeNull();
  expect(handleError).not.toHaveBeenCalled();
});

test('ein dauerhaft defekter Teil meldet seinen Fehler nicht bei jedem Stand', async () => {
  const { host, settle } = await start({ design: { components: { facts: Crashing } } });
  for (let i = 0; i < 10; i++) {
    const view = views('briefing', 'facts');
    if (view.sections[1].content.case === 'facts') view.sections[1].content.value.facts[0].value = `Stand ${i}`;
    host.view.set(view);
    await settle();
  }
  // Einmal beim ersten Absturz, dann höchstens dreimal je Minute von selbst.
  expect(handleError.mock.calls.length).toBeLessThanOrEqual(4);
});

@Component({ template: `Eigene Angaben: {{ data().facts.length }}` })
class OwnFacts extends SectionComponent<DataOf<'facts'>> {}

@Component({ template: '' })
class Crashing extends SectionComponent<DataOf<'facts'>> {
  constructor() {
    super();
    throw new Error('Absturz beim Aufbau');
  }
}

test('das Design setzt Titel, Reihenfolge und eigene Komponenten', async () => {
  const { page } = await start({
    design: { sections: ['facts'], titles: { facts: 'Falldetails' }, components: { facts: OwnFacts } },
  });
  expect(titles(page)).toEqual(['Falldetails']);
  expect(page.textContent).toContain('Eigene Angaben: 2');
});

test('stürzt eine eigene Komponente schon beim Aufbau ab, bleibt der Rest stehen', async () => {
  const { page } = await start({ design: { components: { facts: Crashing } } });
  expect(page.textContent).toContain('Die Warteschlange liegt');
  expect(page.textContent).toContain('Dieser Teil lässt sich nicht anzeigen.');
});

const drawn = vi.fn();
@Component({ template: `{{ draw() }}` })
class Counting extends SectionComponent<DataOf<'briefing'>> {
  protected draw(): string {
    drawn(this.data().text);
    return this.data().text;
  }
}

test('viele Stände in kurzer Zeit: wenige werden gezeichnet, der letzte immer', async () => {
  const { host, page } = await start({
    limits: { redrawsPerSecond: 10 },
    design: { components: { briefing: Counting } },
  });
  for (let i = 1; i <= 100; i++) {
    const view = views('briefing');
    if (view.sections[0].content.case === 'briefing') view.sections[0].content.value.text = `Stand ${i}`;
    host.view.set(view);
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
  await new Promise((resolve) => setTimeout(resolve, 150));
  expect(page.textContent).toContain('Stand 100');
  expect(new Set(drawn.mock.calls.map(([text]) => text)).size).toBeLessThan(15);
});

test('der Assistent bekommt nur erlaubte Grössen', async () => {
  const { host, page, settle } = await start();
  const frame = page.querySelector<HTMLElement>('data2ui-case-view')!;
  const wish = async (name: string) => {
    host.view.set(
      create(CaseViewSchema, { ...views('briefing'), size: create(SizeSchema, { name, width: 999, height: 999 }) }),
    );
    await settle();
  };
  await wish('gross');
  expect(frame.style.width).toBe('');

  host.sizes.set({ klein: { width: 320 }, gross: { width: 640, height: 700 } });
  await wish('riesig');
  expect(frame.style.width).toBe('');
  await wish('gross');
  expect([frame.style.width, frame.style.height, host.size()]).toEqual(['640px', '700px', 'gross']);

  // Die Web-App selbst darf immer, auch wenn die Grösse für Data2UI gesperrt ist.
  host.locked.set(true);
  host.size.set({ width: 400 });
  await wish('klein');
  expect([frame.style.width, frame.style.height]).toEqual(['400px', '']);
});

test('die Wahl des Operators geht dem Wunsch des Assistenten vor', async () => {
  const { host, page, settle } = await start();
  host.sizes.set({ klein: { width: 320 }, gross: { width: 640 } });
  await settle();
  [...page.querySelectorAll<HTMLButtonElement>('.d2-sizes button')]
    .find((b) => b.textContent?.includes('klein'))!
    .click();
  host.view.set(create(CaseViewSchema, { ...views('briefing'), size: create(SizeSchema, { name: 'gross' }) }));
  await settle();
  expect(host.size()).toBe('klein');
});

test('die Wahl des Operators gilt nur für seinen Case', async () => {
  const { host, page, settle } = await start();
  host.sizes.set({ klein: { width: 320 }, gross: { width: 640 } });
  await settle();
  page.querySelector<HTMLButtonElement>('.d2-sizes button')!.click();
  host.view.set(
    create(CaseViewSchema, { ...views('briefing'), caseId: 'B', size: create(SizeSchema, { name: 'gross' }) }),
  );
  await settle();
  expect(host.size()).toBe('gross');
});

test('setzt die Web-App selbst eine Grösse, gilt sie auch gegen einen Namen, den es nicht mehr gibt', async () => {
  const { host, page, settle } = await start();
  const frame = page.querySelector<HTMLElement>('data2ui-case-view')!;
  host.sizes.set({ klein: { width: 320, height: 240 } });
  host.size.set('klein');
  await settle();
  expect(frame.style.width).toBe('320px');
  // Unter «frei» bleibt die Fläche, und die Web-App erfährt die neue Grösse.
  host.sizes.set('free');
  await settle();
  expect([frame.style.width, frame.style.height]).toEqual(['320px', '240px']);
  expect(host.size()).toEqual({ width: 320, height: 240 });
});

test('die Grenze für Abschnitte zählt nur, was das Design zeigt', async () => {
  const { host, page, settle } = await start({ limits: { sections: 1 }, design: { sections: ['briefing'] } });
  host.view.set(views('feedback', 'facts', 'briefing'));
  await settle();
  expect(titles(page)).toEqual(['Briefing']);
  expect(page.textContent).not.toContain('gekürzt');
});

@Component({ template: `<button type="button" (click)="rate()">Bewerten</button>` })
class Rating extends SectionComponent<DataOf<'briefing'>> {
  private readonly send = inject(SEND_INPUT);
  protected rate(): void {
    this.send(this.sectionId(), { case: 'feedback', value: { stars: 3 } }).catch(() => {});
  }
}

test('die Web-App bekommt Eingaben vollständig, und nur so viele wie erlaubt', async () => {
  const { host, page, settle } = await start({
    limits: { inputsPerMinute: 2 },
    design: { components: { briefing: Rating } },
  });
  const received: OperatorInput[] = [];
  host.onInput = async (_id, input) => void received.push(input);
  for (let i = 0; i < 3; i++) page.querySelector<HTMLButtonElement>('d2-case-content button')!.click();
  await settle();
  expect(received).toHaveLength(2);
  expect(received[0]).toMatchObject({ case: 'feedback', value: { stars: 3, comment: '' } });
});

test('eine Stelle übernimmt alle Einstellungen, die sie nicht selbst angibt', () => {
  const token = () => 'geheim';
  TestBed.configureTestingModule({
    providers: [provideData2ui({ baseUrl: 'https://beispiel.test', accessToken: token, limits: { entries: 7 } })],
  });
  const place = Injector.create({
    parent: TestBed.inject(Injector),
    providers: [provideData2ui(() => ({ limits: { characters: 9 }, design: { titles: { facts: 'Falldetails' } } }))],
  });
  expect(place.get(DATA2UI_CONFIG)).toMatchObject({
    baseUrl: 'https://beispiel.test',
    accessToken: token,
    limits: { entries: 7, characters: 9 },
    design: { titles: { facts: 'Falldetails' } },
  });
});

test('setzt die Web-App eine Grösse, verdrängt sie jeden wartenden Wunsch, auch wenn sie der letzten eigenen gleicht', async () => {
  const { host, settle } = await start({ limits: { sizeChangesPerMinute: 120 } });
  // Ohne whenStable: Das würde auf genau den Wunsch warten, der hier noch nicht gelten darf.
  const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
  const wish = (name: string) =>
    host.view.set(create(CaseViewSchema, { ...views('briefing'), size: create(SizeSchema, { name }) }));

  host.sizes.set({ klein: { width: 320 }, mittel: { width: 480 }, gross: { width: 640 } });
  wish('gross');
  await settle();
  expect(host.size()).toBe('gross');

  host.size.set('klein');
  await pause(30);
  wish('mittel');
  await pause(30);
  expect(host.size()).toBe('klein');

  host.size.set('gross');
  await pause(700);
  expect(host.size()).toBe('gross');
});
