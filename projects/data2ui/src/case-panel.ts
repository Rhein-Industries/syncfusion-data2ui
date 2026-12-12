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
import { equals } from '@bufbuild/protobuf';
import { AnySchema } from '@bufbuild/protobuf/wkt';
import { Broken } from './broken';
import { CaseConnection } from './case-connection';
import type { Data2uiContext } from './context';
import { Data2uiErrorBoundary } from './error-boundary';
import { Data2uiFrame, SizeSwitch } from './frame';

/** Everything about a case, live over gRPC-Web. A crash stays inside this frame. */
@Component({
  selector: 'data2ui-case-panel',
  imports: [Broken, CaseConnection, Data2uiErrorBoundary, SizeSwitch],
  changeDetection: ChangeDetectionStrategy.OnPush,
  hostDirectives: [
    { directive: Data2uiFrame, inputs: ['sizes', 'locked', 'size'], outputs: ['sizeChange', 'data2uiError'] },
  ],
  // Nothing catches an error out here, so this template contains nothing that can fail.
  template: `
    <ng-template [d2ErrorBoundary]="null">
      <d2-size-switch />
    </ng-template>
    <!-- A new case or context has its own connection and assessment. -->
    @for (selection of selections(); track selection) {
      <ng-template [d2ErrorBoundary]="brokenAssistant">
        <d2-case-connection [caseId]="selection.caseId" [context]="selection.context" [accessToken]="accessToken()" />
      </ng-template>
    }
    <ng-template #brokenAssistant let-retry>
      <d2-broken part="assistant" (retry)="retry()" />
    </ng-template>
  `,
  styleUrl: './data2ui.css',
  encapsulation: ViewEncapsulation.None,
})
export class Data2uiCasePanel {
  readonly caseId = input.required<string>();
  /** Optional application data sent with every watch and input for this selection. */
  readonly context = input<Data2uiContext | null>();
  /**
   * Token of the signed-in person. The panel sends it with every call as `Authorization: Bearer …`.
   * When it changes, the panel reconnects with the new one at once. Without this input, the token
   * comes from `provideData2ui`; `null` means: send none.
   */
  readonly accessToken = input<string | null>();
  private readonly id = computed(() => String(this.caseId() ?? ''));
  private readonly selectedContext = computed(() => this.context() ?? undefined, {
    equal: (before, after) => before === after || (!!before && !!after && equals(AnySchema, before, after)),
  });
  protected readonly selections = computed(() => [{ caseId: this.id(), context: this.selectedContext() }]);

  constructor() {
    // The operator's choice applies to their case. It stays when the display is rebuilt after a crash.
    const frame = inject(Data2uiFrame);
    let shown: string | undefined;
    effect(() => {
      const id = this.id();
      if (shown !== undefined && id !== shown) untracked(() => frame.newCase());
      shown = id;
    });
  }
}
