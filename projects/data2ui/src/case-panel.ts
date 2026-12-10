import { Component, ViewEncapsulation, computed, effect, inject, input, untracked } from '@angular/core';
import { Broken } from './broken';
import { CaseConnection } from './case-connection';
import { Data2uiFrame, SizeSwitch } from './frame';

/** Everything about a case, live over gRPC-Web. A crash stays inside this frame. */
@Component({
  selector: 'data2ui-case-panel',
  imports: [Broken, CaseConnection, SizeSwitch],
  hostDirectives: [{ directive: Data2uiFrame, inputs: ['sizes', 'locked', 'size'], outputs: ['sizeChange'] }],
  // Nothing catches an error out here, so this template contains nothing that can fail.
  template: `
    @boundary {
      <d2-size-switch />
    } @error {}
    <!-- The loop rebuilds everything for each case. -->
    @for (id of ids(); track id) {
      @boundary {
        <d2-case-connection [caseId]="id" [accessToken]="accessToken()" />
      } @error {
        <d2-broken part="assistant" (retry)="$reset()" />
      }
    }
  `,
  styleUrl: './data2ui.css',
  encapsulation: ViewEncapsulation.None,
})
export class Data2uiCasePanel {
  readonly caseId = input.required<string>();
  /**
   * Token of the signed-in person. The panel sends it with every call as `Authorization: Bearer …`.
   * When it changes, the panel reconnects with the new one at once. Without this input, the token
   * comes from `provideData2ui`; `null` means: send none.
   */
  readonly accessToken = input<string | null>();
  protected readonly ids = computed(() => [String(this.caseId() ?? '')]);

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
