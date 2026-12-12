import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { Broken } from './broken';
import { CaseContent } from './case-content';
import { Data2uiErrorBoundary } from './error-boundary';
import { Data2uiFrame, SizeSwitch } from './frame';
import type { CaseView } from './gen/rhein/data2ui/v1/data2ui_pb';
import type { SendInput } from './section';

/** Like the panel, but without gRPC-Web: the data comes from outside. */
@Component({
  selector: 'data2ui-case-view',
  imports: [Broken, CaseContent, Data2uiErrorBoundary, SizeSwitch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [
    { directive: Data2uiFrame, inputs: ['sizes', 'locked', 'size'], outputs: ['sizeChange', 'data2uiError'] },
  ],
  // Nothing catches an error out here, so this template contains nothing that can fail.
  template: `
    <ng-template [d2ErrorBoundary]="null">
      <d2-size-switch />
    </ng-template>
    <!-- The loop rebuilds everything for each case. -->
    @for (id of ids(); track id) {
      <ng-template [d2ErrorBoundary]="brokenAssistant">
        @if (view(); as view) {
          <d2-case-content [view]="view" [send]="send()" />
        }
      </ng-template>
    }
    <ng-template #brokenAssistant let-retry>
      <d2-broken part="assistant" [data]="view()" (retry)="retry()" />
    </ng-template>
  `,
  styleUrl: './data2ui.css',
  encapsulation: ViewEncapsulation.None,
})
export class Data2uiCaseView {
  readonly view = input.required<CaseView>();
  readonly send = input.required<SendInput>();
  protected readonly ids = computed(() => [String(this.view()?.caseId ?? '')]);

  constructor() {
    // The operator's choice applies to their case. It stays when the display is rebuilt after a crash.
    const frame = inject(Data2uiFrame);
    let shown: string | undefined;
    effect(() => {
      const [id] = this.ids();
      if (shown !== undefined && id !== shown) untracked(() => frame.newCase());
      shown = id;
    });
  }
}
