import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, NgZone, type OnInit, inject, input, signal } from '@angular/core';
import { MessageModule, SkeletonModule } from '@syncfusion/ej2-angular-notifications';
import { Broken } from './broken';
import { CaseContent } from './case-content';
import { Data2uiClient, type Problem, problemOf } from './client';
import type { CaseView } from './gen/rhein/data2ui/v1/data2ui_pb';
import { injectLimits, latest } from './limits';
import type { SendInput } from './section';

const FIRST_RETRY_MS = 1_000;
const MAX_RETRY_MS = 15_000;
/** Erst wenn eine Verbindung so lange gehalten hat, beginnt die Wartezeit wieder von vorn. */
const STABLE_MS = 10_000;
/** Das Backend meldet sich mindestens alle 30 Sekunden. Bleibt es so lange still, ist die Verbindung tot. */
const SILENT_MS = 75_000;
/** Ein Tab im Hintergrund gibt seine Verbindung nach dieser Zeit frei. */
const HIDDEN_MS = 30_000;

const TEXTS: Record<Problem, string> = {
  offline: 'Keine Verbindung zum Assistenten. Neuer Versuch läuft.',
  busy: 'Der Assistent ist gerade überlastet. Neuer Versuch läuft.',
  'too-large': 'Der Assistent hat mehr Daten geschickt als erlaubt. Neuer Versuch läuft.',
  'signed-out': 'Die Anmeldung ist abgelaufen. Bitte neu anmelden.',
  denied: 'Für diesen Case fehlt dir die Berechtigung.',
  rejected: 'Zu diesem Case kann der Assistent nichts anzeigen.',
};
/** Hier brächte ein neuer Versuch dasselbe. */
const FINAL: readonly Problem[] = ['denied', 'rejected'];

/** Verbindung zu einem Case. Bleibt aktuell und verbindet sich nach einem Unterbruch neu. */
@Component({
  selector: 'd2-case-connection',
  imports: [Broken, CaseContent, MessageModule, SkeletonModule],
  providers: [Data2uiClient],
  template: `
    @if (problem(); as problem) {
      <ejs-message [severity]="final.includes(problem) ? 'Warning' : 'Error'">
        <ng-template #content>{{ texts[problem] }}</ng-template>
      </ejs-message>
    }
    @if (view(); as view) {
      <!-- Stürzt die Anzeige ab, bleibt die Verbindung bestehen. Der nächste Stand versucht es neu. -->
      @boundary {
        <d2-case-content [view]="view" [send]="send" />
      } @error {
        <d2-broken text="Der Assistent lässt sich gerade nicht anzeigen." [data]="view" (retry)="$reset()" />
      }
    } @else if (!problem()) {
      <div aria-busy="true" aria-label="Auswertung wird geladen">
        <ejs-skeleton width="40%" height="20px" />
        <ejs-skeleton width="100%" height="96px" />
      </div>
    }
  `,
  host: { class: 'd2-view' },
})
export class CaseConnection implements OnInit {
  /** Bleibt gleich: Zu einem anderen Case gehört eine neue Verbindung. */
  readonly caseId = input.required<string>();

  private readonly client = inject(Data2uiClient);
  private readonly zone = inject(NgZone);
  private readonly document = inject(DOCUMENT);
  private readonly limits = injectLimits();
  private readonly closed = new AbortController();
  protected readonly texts = TEXTS;
  protected readonly final = FINAL;
  protected readonly view = signal<CaseView | null>(null);
  protected readonly problem = signal<Problem | null>(null);
  protected readonly send: SendInput = (sectionId, value) => this.client.submit(this.caseId(), sectionId, value);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.closed.abort());
  }

  ngOnInit(): void {
    // Ausserhalb der Zone prüft Angular nicht bei jeder Nachricht die ganze Seite.
    this.zone.runOutsideAngular(() => void this.follow(this.caseId(), this.closed.signal));
  }

  private async follow(caseId: string, closed: AbortSignal): Promise<void> {
    // Die Bremse sitzt vor dem ersten Signal: Ein Stand, der nicht gezeichnet wird, kostet fast nichts.
    const show = latest<CaseView>((view) => this.view.set(view), this.limits.redrawsPerSecond);
    closed.addEventListener('abort', () => show.cancel());
    let delay = FIRST_RETRY_MS;
    while (!closed.aborted) {
      await visible(this.document, closed);
      if (closed.aborted) return;

      // Ein Versuch endet auch von hier aus: wenn das Panel verschwindet, das Backend verstummt oder
      // der Tab lange im Hintergrund liegt. Eine offene Verbindung belegt einen der wenigen Plätze
      // des Browsers.
      const attempt = new AbortController();
      const end = () => attempt.abort();
      closed.addEventListener('abort', end);
      let silent = false;
      const silence = timer(SILENT_MS, () => ((silent = true), end()));
      const background = whenHidden(this.document, HIDDEN_MS, end);
      const opened = performance.now();
      let delivered = false;
      let problem: Problem = 'offline';
      try {
        for await (const view of this.client.watch(caseId, attempt.signal)) {
          silence.restart();
          if (!view) continue;
          delivered = true;
          show.push(view);
          this.problem.set(null);
        }
      } catch (error) {
        if (!attempt.signal.aborted) {
          problem = problemOf(error);
          console.warn('Data2UI: Verbindung unterbrochen', error);
        }
      } finally {
        silence.stop();
        background.stop();
        closed.removeEventListener('abort', end);
      }
      if (closed.aborted) return;
      // Nach dem Hintergrund geht es sofort weiter. Ein verstummtes Backend zählt dagegen als Unterbruch.
      if (attempt.signal.aborted && !silent) continue;
      if (silent) console.warn(`Data2UI: seit ${SILENT_MS / 1_000} Sekunden kein Lebenszeichen vom Backend`);

      if (FINAL.includes(problem)) {
        show.cancel();
        this.view.set(null);
        this.problem.set(problem);
        return;
      }
      // Lief die Verbindung und endet sie nur, etwa weil das Token abgelaufen ist, dann ist der erste
      // neue Versuch still. Die Meldung erscheint, wenn auch er scheitert.
      const quiet = delivered && (problem === 'offline' || problem === 'signed-out');
      if (quiet && performance.now() - opened >= STABLE_MS) delay = FIRST_RETRY_MS;
      else if (problem !== 'offline' && !quiet) delay = MAX_RETRY_MS;
      if (!quiet) this.problem.set(problem);
      // Etwas Zufall, damit nicht alle Panels im selben Augenblick anklopfen.
      await pause(delay * (0.75 + Math.random() / 2), closed);
      delay = Math.min(delay * 2, MAX_RETRY_MS);
    }
  }
}

const pause = (ms: number, closed: AbortSignal) =>
  new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(wait);
      closed.removeEventListener('abort', done);
      resolve();
    };
    const wait = setTimeout(done, ms);
    closed.addEventListener('abort', done);
  });

function timer(ms: number, fire: () => void): { restart(): void; stop(): void } {
  let running = setTimeout(fire, ms);
  const stop = () => clearTimeout(running);
  return { stop, restart: () => (stop(), (running = setTimeout(fire, ms))) };
}

/** Wartet, bis der Tab zu sehen ist. */
function visible(document: Document, closed: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const check = () => {
      if (document.visibilityState === 'hidden' && !closed.aborted) return;
      document.removeEventListener('visibilitychange', check);
      closed.removeEventListener('abort', check);
      resolve();
    };
    document.addEventListener('visibilitychange', check);
    closed.addEventListener('abort', check);
    check();
  });
}

/** Ruft `fire`, sobald der Tab `ms` lang ununterbrochen im Hintergrund war. */
function whenHidden(document: Document, ms: number, fire: () => void): { stop(): void } {
  let waiting: ReturnType<typeof setTimeout> | undefined;
  const check = () => {
    clearTimeout(waiting);
    if (document.visibilityState === 'hidden') waiting = setTimeout(fire, ms);
  };
  document.addEventListener('visibilitychange', check);
  check();
  return {
    stop: () => {
      clearTimeout(waiting);
      document.removeEventListener('visibilitychange', check);
    },
  };
}
