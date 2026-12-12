import { DatePipe } from '@angular/common';
import {
  Component,
  ElementRef,
  Injectable,
  Renderer2,
  afterRenderEffect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { type CaseView, Data2uiCasePanel, type Data2uiErrorEvent } from '@rhein/syncfusion-data2ui';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';
import { observeCase } from './observe-case';

const caseId = 'PROJECT-018';

// The host summary only displays values received from the server.
function summaryOf(view: CaseView) {
  const values = new Map<string, string | number | boolean>();
  for (const { id, content } of view.sections) {
    if (content.case !== 'control') continue;
    const field = content.value;
    const data = field.data?.value;
    switch (data?.case) {
      case 'selectedId':
        values.set(id, field.options.find((o) => o.id === data.value)?.label ?? '');
        break;
      case 'date':
      case 'text':
      case 'checked':
      case 'number':
        values.set(id, data.value);
        break;
    }
  }
  return {
    name: values.get('name') || 'Untitled project',
    stage: values.get('stage'),
    team: values.get('team'),
    due: String(values.get('due') ?? ''),
    progress: Number(values.get('progress') ?? 0),
    priority: values.get('priority'),
    reminders: values.get('reminders') ? 'On' : 'Off',
    notes: values.get('notes'),
  };
}

@Injectable()
class Project {
  readonly saved = signal<ReturnType<typeof summaryOf> | null>(null);
  readonly interceptor = observeCase((view) => {
    if (view.caseId === caseId) this.saved.set(summaryOf(view));
  });

  handleError(event: Data2uiErrorEvent) {
    if (event.operation === 'WatchCase' && !event.willRetry) this.saved.set(null);
  }
}

@Component({
  selector: 'sample-sidebar',
  imports: [Data2uiCasePanel, DatePipe],
  providers: [
    Project,
    provideData2ui(() => ({
      interceptors: [inject(Project).interceptor],
      design: { sections: ['control'], headingLevel: 4 },
    })),
  ],
  template: `
    <link rel="stylesheet" href="/control-theme.css" />
    <div class="workspace" [class.folded]="!open()">
      <section class="overview" aria-label="Saved project">
        <div class="overview-title">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
          </svg>
          Project overview
        </div>
        @if (project.saved(); as saved) {
          <div class="sheet">
            <div class="heading">
              <h3>{{ saved.name }}</h3>
              <span class="stage-label">{{ saved.stage }}</span>
            </div>
            <div class="completion">
              <label for="project-progress">Completion</label>
              <strong>{{ saved.progress }}%</strong>
            </div>
            <progress id="project-progress" [value]="saved.progress" max="100"></progress>
            <dl>
              <div>
                <dt>Team</dt>
                <dd>{{ saved.team }}</dd>
              </div>
              <div>
                <dt>Due date</dt>
                <dd>{{ saved.due | date: 'd MMM y' }}</dd>
              </div>
              <div>
                <dt>Priority</dt>
                <dd>{{ saved.priority }} of 5</dd>
              </div>
              <div>
                <dt>Reminders</dt>
                <dd>{{ saved.reminders }}</dd>
              </div>
            </dl>
            <h4>Notes</h4>
            <p class="notes">{{ saved.notes || 'No notes yet.' }}</p>
          </div>
          <p class="caption">The overview shows values saved by the backend.</p>
        } @else {
          <p role="status" class="caption">Waiting for project data…</p>
        }
      </section>
      <aside aria-label="Project details" (keydown.escape)="close($event, toggle)">
        <div class="bar">
          <h3>Project details</h3>
          <button
            #toggle
            type="button"
            class="toggle"
            aria-controls="project-fields"
            [attr.aria-expanded]="open()"
            [attr.aria-label]="open() ? 'Collapse sidebar' : 'Expand sidebar'"
            (click)="open.set(!open())"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <rect x="3" y="4" width="18" height="16" rx="2" />
              <path d="M15 4v16M8 9l3 3-3 3" />
            </svg>
            <span>{{ open() ? 'Collapse' : 'Details' }}</span>
          </button>
        </div>
        <!-- Keeping the same panel mounted preserves the stream, unsent edits and scroll position. -->
        <div id="project-fields" [attr.inert]="open() ? null : ''" [attr.aria-hidden]="!open()">
          <data2ui-case-panel
            #fields
            [caseId]="id"
            locked
            (scroll)="scrolled()"
            tabindex="0"
            role="region"
            aria-label="Project fields"
            (data2uiError)="project.handleError($event)"
          />
        </div>
        <button type="button" class="scroll-link" (click)="scrollFields()" aria-controls="project-fields">
          {{ atEnd() ? 'Back to top' : 'More fields' }}
          <svg [class.up]="atEnd()" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="m4 6 4 4 4-4" />
          </svg>
        </button>
      </aside>
    </div>
  `,
  styleUrl: './sidebar.css',
})
export class SidebarSample {
  protected readonly id = caseId;
  protected readonly project = inject(Project);
  protected readonly open = signal(true);

  private readonly fields = viewChild.required<Data2uiCasePanel, ElementRef<HTMLElement>>('fields', {
    read: ElementRef,
  });
  protected readonly atEnd = signal(false);

  private readonly popupEscapes = new WeakSet<Event>();

  constructor() {
    const renderer = inject(Renderer2);
    afterRenderEffect((cleanup) => {
      const panel = this.fields().nativeElement;
      // The date picker clears aria-expanded before Escape bubbles up to the sidebar.
      const rememberPopup = (event: KeyboardEvent) => {
        if (panel.querySelector('[role="combobox"][aria-expanded="true"]')) this.popupEscapes.add(event);
      };
      cleanup(renderer.listen(panel, 'keydown.escape', rememberPopup, { capture: true }));
    });
  }

  protected scrolled() {
    const panel = this.fields().nativeElement;
    this.atEnd.set(panel.scrollTop + panel.clientHeight >= panel.scrollHeight - 2);
  }

  protected scrollFields() {
    const panel = this.fields().nativeElement;
    panel.scrollTop = this.atEnd() ? 0 : panel.scrollTop + panel.clientHeight * 0.8;
  }

  protected close(event: Event, toggle: HTMLButtonElement) {
    if (!this.open() || event.defaultPrevented || this.popupEscapes.has(event)) return;
    this.open.set(false);
    toggle.focus({ preventScroll: true });
  }
}
