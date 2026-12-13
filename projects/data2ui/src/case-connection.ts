import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  NgZone,
  type OnInit,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { MessageModule, SkeletonModule } from '@syncfusion/ej2-angular-notifications';
import { Broken } from './broken';
import { CaseContent } from './case-content';
import { Data2uiClient } from './client';
import { type Data2uiTexts, injectTexts } from '@rhein/syncfusion-data2ui/config';
import type { Data2uiContext } from './context';
import { Data2uiErrorBoundary } from './error-boundary';
import { Data2uiFrame } from './frame';
import type { CaseView } from './gen/rhein/data2ui/v1/data2ui_pb';
import { injectLimits, latest } from './limits';
import { type Problem, problemOf, statusOf } from './rpc-errors';
import type { SendInput } from './section';

const FIRST_RETRY_MS = 1_000;
const MAX_RETRY_MS = 15_000;
/** The waiting time starts over only after a connection has lasted this long. */
const STABLE_MS = 10_000;
/** The backend sends something at least every 30 seconds. After this much silence the connection is dead. */
const SILENT_MS = 75_000;
/** A tab in the background gives up its connection after this time. */
const HIDDEN_MS = 30_000;

const TEXT_OF = {
  offline: 'offline',
  busy: 'busy',
  'too-large': 'tooLarge',
  'signed-out': 'signedOut',
  denied: 'denied',
  rejected: 'rejected',
} as const satisfies Record<Problem, keyof Data2uiTexts>;
/** Trying again with the same token would end the same way. */
const FINAL: readonly Problem[] = ['denied', 'rejected'];

/** The connection to one case. Stays up to date and reconnects after an interruption. */
@Component({
  selector: 'd2-case-connection',
  imports: [Broken, CaseContent, Data2uiErrorBoundary, MessageModule, SkeletonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [Data2uiClient],
  template: `
    @if (problem(); as problem) {
      <ejs-message [severity]="final.includes(problem) ? 'Warning' : 'Error'">
        <ng-template #content>{{ texts[textOf[problem]] }}</ng-template>
      </ejs-message>
    }
    @if (view(); as view) {
      <!-- If the display crashes, the connection stays. The next state tries again. -->
      <ng-template [d2ErrorBoundary]="brokenAssistant">
        <d2-case-content [view]="view" [send]="send" />
      </ng-template>
      <ng-template #brokenAssistant let-retry>
        <d2-broken part="assistant" [data]="view" (retry)="retry()" />
      </ng-template>
    } @else if (!problem()) {
      <div aria-busy="true" [attr.aria-label]="texts.loading">
        <ejs-skeleton width="40%" height="20px" />
        <ejs-skeleton width="100%" height="96px" />
      </div>
    }
  `,
  host: { class: 'd2-view' },
})
export class CaseConnection implements OnInit {
  /** A new case ID or context gets a new connection. */
  readonly caseId = input.required<string>();
  readonly context = input<Data2uiContext>();
  readonly accessToken = input<string | null>();
  readonly grpcEndpoint = input<string | null>();

  private readonly client = inject(Data2uiClient);
  private readonly frame = inject(Data2uiFrame);
  private readonly zone = inject(NgZone);
  private readonly document = inject(DOCUMENT);
  private readonly limits = injectLimits();
  private readonly closed = new AbortController();
  /** Ends the current attempt or pause, so that a new token counts at once. */
  private renew = () => {};
  protected readonly texts = injectTexts();
  protected readonly textOf = TEXT_OF;
  protected readonly final = FINAL;
  protected readonly view = signal<CaseView | null>(null);
  protected readonly problem = signal<Problem | null>(null);
  protected readonly send: SendInput = async (sectionId, value) => {
    if (this.closed.signal.aborted) throw new Error('The case connection is closed.');
    return this.client.submit(this.caseId(), sectionId, value, this.context());
  };

  constructor() {
    this.client.accessToken = () => this.accessToken();
    inject(DestroyRef).onDestroy(() => this.closed.abort());
    let first = true;
    effect(() => {
      this.accessToken();
      if (!first) untracked(() => this.renew());
      first = false;
    });
  }

  ngOnInit(): void {
    // A changed endpoint creates a new connection with its own client.
    this.client.grpcEndpoint = this.grpcEndpoint();
    // Outside the zone, Angular does not check the whole page for every message.
    this.zone.runOutsideAngular(() => void this.follow(this.caseId(), this.closed.signal, this.context()));
  }

  private async follow(caseId: string, closed: AbortSignal, context: Data2uiContext | undefined): Promise<void> {
    // The brake sits in front of the first signal: a state that is not drawn costs next to nothing.
    const show = latest<CaseView>((view) => this.view.set(view), this.limits.redrawsPerSecond);
    closed.addEventListener('abort', () => show.cancel());
    let delay = FIRST_RETRY_MS;
    while (!closed.aborted) {
      await visible(this.document, closed);
      if (closed.aborted) return;

      // An attempt can also end from here: the panel disappears, the backend goes silent, the token
      // changes, or the tab stays in the background. An open connection takes up one of the few
      // that a browser has.
      const attempt = new AbortController();
      let ended: 'silent' | 'hidden' | 'renewed' | undefined;
      const end = (why?: typeof ended) => {
        ended ??= why;
        attempt.abort();
      };
      const close = () => end();
      closed.addEventListener('abort', close);
      const silence = timer(SILENT_MS, () => end('silent'));
      const background = whenHidden(this.document, HIDDEN_MS, () => end('hidden'));
      this.renew = () => end('renewed');
      const opened = performance.now();
      let delivered = false;
      let failure: unknown;
      try {
        for await (const view of this.client.watch(caseId, attempt.signal, context)) {
          silence.restart();
          if (!view) continue;
          delivered = true;
          show.push(view);
          this.problem.set(null);
        }
      } catch (error) {
        if (!attempt.signal.aborted) {
          failure = error;
          console.warn('Data2UI: connection interrupted', problemOf(error), statusOf(error));
        }
      } finally {
        silence.stop();
        background.stop();
        this.renew = () => {};
        closed.removeEventListener('abort', close);
      }
      if (closed.aborted) return;
      // With a new token, or back from the background, it goes on at once.
      if (ended === 'renewed') delay = FIRST_RETRY_MS;
      if (ended === 'renewed' || ended === 'hidden') continue;
      if (ended === 'silent') console.warn(`Data2UI: no heartbeat from the backend for ${SILENT_MS / 1_000} seconds`);

      const problem = problemOf(failure);
      if (FINAL.includes(problem)) {
        show.cancel();
        this.view.set(null);
        this.report(problem, failure);
        // A new token can resume this connection. A different endpoint, case or context replaces it.
        await this.pause(Infinity, closed);
        if (closed.aborted) return;
        this.problem.set(null);
        delay = FIRST_RETRY_MS;
        continue;
      }
      // If the connection worked and merely ended, for example because the token expired, the first
      // new attempt is silent. The message appears if that one fails too.
      const quiet = delivered && (problem === 'offline' || problem === 'signed-out');
      if (quiet && performance.now() - opened >= STABLE_MS) delay = FIRST_RETRY_MS;
      else if (problem !== 'offline' && !quiet) delay = MAX_RETRY_MS;
      if (!quiet) this.report(problem, failure);
      // A little randomness, so that not all panels knock at the same moment.
      const renewed = await this.pause(delay * (0.75 + Math.random() / 2), closed);
      delay = renewed ? FIRST_RETRY_MS : Math.min(delay * 2, MAX_RETRY_MS);
    }
  }

  /** Repeated retries for one visible problem should not cause repeated notifications. */
  private report(problem: Problem, error: unknown): void {
    if (this.problem() === problem) return;
    this.problem.set(problem);
    this.zone.run(() =>
      this.frame.data2uiError.emit({
        operation: 'WatchCase',
        caseId: this.caseId(),
        problem,
        statusCode: statusOf(error),
        willRetry: !FINAL.includes(problem),
      }),
    );
  }

  /** Waits, but ends early when the panel closes or the token changes. Returns whether it was the token. */
  private pause(ms: number, closed: AbortSignal): Promise<boolean> {
    if (closed.aborted) return Promise.resolve(false);
    return new Promise((resolve) => {
      const finish = (renewed: boolean) => {
        clearTimeout(wait);
        closed.removeEventListener('abort', elapsed);
        this.renew = () => {};
        resolve(renewed);
      };
      const elapsed = () => finish(false);
      const wait = Number.isFinite(ms) ? setTimeout(elapsed, ms) : undefined;
      closed.addEventListener('abort', elapsed);
      this.renew = () => finish(true);
    });
  }
}

function timer(ms: number, fire: () => void): { restart(): void; stop(): void } {
  let running = setTimeout(fire, ms);
  const stop = () => clearTimeout(running);
  return { stop, restart: () => (stop(), (running = setTimeout(fire, ms))) };
}

/** Waits until the tab is visible. */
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

/** Calls `fire` once the tab has been in the background for `ms` without a break. */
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
