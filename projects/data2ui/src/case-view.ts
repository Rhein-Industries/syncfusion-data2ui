import { Component, ViewEncapsulation, computed, effect, inject, input, untracked } from '@angular/core';
import { Broken } from './broken';
import { CaseContent } from './case-content';
import { Data2uiFrame, SizeSwitch } from './frame';
import type { CaseView } from './gen/rhein/data2ui/v1/data2ui_pb';
import type { SendInput } from './section';

/** Wie das Panel, aber ohne gRPC-Web: Die Daten kommen von aussen. */
@Component({
  selector: 'data2ui-case-view',
  imports: [Broken, CaseContent, SizeSwitch],
  hostDirectives: [{ directive: Data2uiFrame, inputs: ['sizes', 'locked', 'size'], outputs: ['sizeChange'] }],
  // Hier draussen fängt nichts einen Fehler ab. Darum steht in diesem Template nichts, was scheitern kann.
  template: `
    @boundary {
      <d2-size-switch />
    } @error {}
    <!-- Die Schleife baut für jeden Case alles neu auf. -->
    @for (id of ids(); track id) {
      @boundary {
        @if (view(); as view) {
          <d2-case-content [view]="view" [send]="send()" />
        }
      } @error {
        <d2-broken text="Der Assistent lässt sich gerade nicht anzeigen." [data]="view()" (retry)="$reset()" />
      }
    }
  `,
  styleUrl: './data2ui.css',
  encapsulation: ViewEncapsulation.None,
})
export class Data2uiCaseView {
  readonly view = input.required<CaseView>();
  readonly send = input.required<SendInput>();
  protected readonly ids = computed(() => [String(this.view()?.caseId ?? '')]);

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
