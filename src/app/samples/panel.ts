import { Component, signal } from '@angular/core';
import { Data2uiCasePanel } from '@rhein/syncfusion-data2ui';

/**
 * The cases that the example backend invents (demo.py).
 * Your application supplies the case ID.
 */
const CASES = [
  { id: 'DEMO-2001', note: 'All seven presets. A new measurement arrives every five seconds.' },
  { id: 'DEMO-2002', note: 'The case changes. Shortly after that, a new assessment replaces the old one.' },
  { id: 'DEMO-2003', note: 'All texts contain HTML. It must appear literally, never as formatting.' },
  { id: 'DEMO-2004', note: 'There is no assessment for this case yet.' },
];

@Component({
  selector: 'sample-panel',
  imports: [Data2uiCasePanel],
  template: `
    <p>
      @for (case of cases; track case.id) {
        <button type="button" class="e-btn" [attr.aria-pressed]="case === chosen()" (click)="chosen.set(case)">
          {{ case.id }}
        </button>
      }
    </p>
    <p>{{ chosen().note }}</p>
    <div class="place">
      <data2ui-case-panel [caseId]="chosen().id" />
    </div>
  `,
  // The div determines the space. What does not fit scrolls inside the panel.
  styles: `
    .place {
      width: 520px;
      max-width: 100%;
      height: 560px;
    }
  `,
})
export class PanelSample {
  protected readonly cases = CASES;
  protected readonly chosen = signal(CASES[0]);
}
