import { Component, ViewEncapsulation, computed, effect, inject, input, untracked } from '@angular/core';
import { Broken } from './broken';
import { CaseConnection } from './case-connection';
import { Data2uiFrame, SizeSwitch } from './frame';

/** Alles zu einem Case, live per gRPC-Web. Ein Absturz bleibt in diesem Rahmen. */
@Component({
  selector: 'data2ui-case-panel',
  imports: [Broken, CaseConnection, SizeSwitch],
  hostDirectives: [{ directive: Data2uiFrame, inputs: ['sizes', 'locked', 'size'], outputs: ['sizeChange'] }],
  // Hier draussen fängt nichts einen Fehler ab. Darum steht in diesem Template nichts, was scheitern kann.
  template: `
    @boundary {
      <d2-size-switch />
    } @error {}
    <!-- Die Schleife baut für jeden Case alles neu auf. -->
    @for (id of ids(); track id) {
      @boundary {
        <d2-case-connection [caseId]="id" />
      } @error {
        <d2-broken text="Der Assistent lässt sich gerade nicht anzeigen." (retry)="$reset()" />
      }
    }
  `,
  styleUrl: './data2ui.css',
  encapsulation: ViewEncapsulation.None,
})
export class Data2uiCasePanel {
  readonly caseId = input.required<string>();
  protected readonly ids = computed(() => [String(this.caseId() ?? '')]);

  constructor() {
    // Die Wahl des Operators gilt für seinen Case. Baut sich die Anzeige nach einem Absturz neu auf, bleibt sie.
    const frame = inject(Data2uiFrame);
    let shown: string | undefined;
    effect(() => {
      const [id] = this.ids();
      if (shown !== undefined && id !== shown) untracked(() => frame.newCase());
      shown = id;
    });
  }
}
