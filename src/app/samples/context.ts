import { Component, computed, inject, signal } from '@angular/core';
import { PRIMARY_OUTLET, Router, RouterLink, type UrlSegmentGroup } from '@angular/router';
import { createData2uiContext, Data2uiCasePanel } from '@rhein/syncfusion-data2ui';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';
import { CALLS, ContextCallLog } from './context-log';
import { ReviewContextSchema } from './gen/example/review/v1/review_context_pb';

const PARTS = [
  { id: 'part-a', label: 'Part A' },
  { id: 'part-b', label: 'Part B' },
];
const INITIAL_ROUTE = '/review/queue';

// The application decides what to share. Skip query strings, fragments, matrix parameters and other outlets.
function primaryPath(root: UrlSegmentGroup): string {
  const path: string[] = [];
  for (let group = root; group; group = group.children[PRIMARY_OUTLET]) {
    path.push(...group.segments.map((segment) => segment.path));
  }
  return '/' + path.join('/');
}

@Component({
  selector: 'sample-context',
  imports: [Data2uiCasePanel, RouterLink],
  providers: [
    ContextCallLog,
    provideData2ui(() => ({
      interceptors: [inject(ContextCallLog)],
      design: { titles: { facts: 'Received by WatchCase' } },
    })),
  ],
  template: `
    <form class="selection" (submit)="apply($event, part.value, route.value)">
      <div class="field">
        <label for="sample-context-part">Selected part</label>
        <select #part id="sample-context-part">
          @for (option of parts; track option.id) {
            <option [value]="option.id">{{ option.label }}</option>
          }
        </select>
      </div>
      <div class="field path-field">
        <label for="sample-context-route">Route</label>
        <input
          #route
          id="sample-context-route"
          type="text"
          maxlength="200"
          [value]="followRouter() ? currentPath() : selection().route"
          [disabled]="followRouter()"
          aria-describedby="sample-context-route-note"
        />
      </div>
      <button type="submit" class="e-btn e-primary">Apply context</button>
    </form>
    <div class="options">
      <label
        ><input #follow type="checkbox" [checked]="followRouter()" (change)="followRouter.set(follow.checked)" /> Use
        current route</label
      >
      @if (followRouter()) {
        @if (currentPath() === '/samples/context/details') {
          <a routerLink="/samples/context">Back to overview</a>
        } @else {
          <a routerLink="/samples/context/details">Open details</a>
        }
      }
    </div>
    <p id="sample-context-route-note">
      {{
        followRouter()
          ? 'Navigation updates the context automatically. Only the path is sent.'
          : 'Enter a local path such as /review/queue. Applying it leaves this page open.'
      }}
    </p>

    <div class="example">
      <div class="place">
        <data2ui-case-panel caseId="DEMO-2001" [context]="context()" />
      </div>
      <section class="observed" aria-labelledby="sample-context-outgoing">
        <h3 id="sample-context-outgoing">Request and response</h3>
        @for (call of callNames; track call) {
          <section [attr.aria-label]="call">
            <h4>{{ call }}</h4>
            @if (observed()[call]; as entry) {
              <dl>
                <dt>Sent</dt>
                <dd>
                  <code>{{ entry.sent.selectedItemId }}</code> <code>{{ entry.sent.route || '(empty)' }}</code>
                </dd>
                <dt>Backend</dt>
                <dd role="status">
                  @if (entry.error) {
                    <span class="failure">{{ entry.error }}</span>
                  } @else if (entry.received; as received) {
                    <code>{{ received.selectedItemId }}</code> <code>{{ received.route }}</code>
                    @if (received.selectedItemId === entry.sent.selectedItemId && received.route === entry.sent.route) {
                      <span class="verified">Matches request</span>
                    } @else {
                      <span class="failure">Different values received</span>
                    }
                  } @else {
                    Waiting for the backend…
                  }
                </dd>
              </dl>
              <details>
                <summary>Protobuf payload</summary>
                <dl>
                  <dt>Type URL</dt>
                  <dd>
                    <code>{{ entry.typeUrl }}</code>
                  </dd>
                  <dt>Base64</dt>
                  <dd>
                    <code>{{ entry.payload }}</code>
                  </dd>
                </dl>
              </details>
            } @else {
              <p>{{ call === 'SubmitInput' ? 'Tick a step to send an input.' : 'Waiting for a call.' }}</p>
            }
          </section>
        }
      </section>
    </div>
  `,
  styleUrl: './context.css',
})
export class ContextSample {
  private readonly router = inject(Router);
  protected readonly parts = PARTS;
  protected readonly callNames = CALLS;
  protected readonly observed = inject(ContextCallLog).calls;
  protected readonly followRouter = signal(false);
  protected readonly selection = signal({ selectedItemId: PARTS[0].id, route: INITIAL_ROUTE });
  protected readonly currentPath = computed(() => {
    const url = this.router.lastSuccessfulNavigation()?.finalUrl ?? this.router.parseUrl(this.router.url);
    return primaryPath(url.root);
  });
  protected readonly context = computed(() =>
    createData2uiContext(ReviewContextSchema, {
      selectedItemId: this.selection().selectedItemId,
      route: this.followRouter() ? this.currentPath() : this.selection().route,
    }),
  );

  protected apply(event: Event, selectedItemId: string, route: string): void {
    event.preventDefault();
    this.selection.set({ selectedItemId, route: this.followRouter() ? this.selection().route : route.trim() });
  }
}
