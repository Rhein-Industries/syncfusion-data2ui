import { Component, signal } from '@angular/core';
import { Data2uiCasePanel } from '@rhein/syncfusion-data2ui';

/**
 * Die Cases, die das Beispiel-Backend erfindet (demo.py).
 * Die Web-App gibt die Case-ID vor.
 */
const CASES = [
  { id: 'DEMO-2001', note: 'Alle Datentypen. Alle fünf Sekunden kommt ein neuer Messwert.' },
  { id: 'DEMO-2002', note: 'Der Case ändert sich, kurz darauf ersetzt eine neue Auswertung die alte.' },
  { id: 'DEMO-2003', note: 'Alle Texte enthalten HTML. Es muss wörtlich erscheinen, nie als Formatierung.' },
  { id: 'DEMO-2004', note: 'Zu diesem Case gibt es noch keine Auswertung.' },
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
  // Das div bestimmt den Platz. Was nicht hineinpasst, scrollt im Panel.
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
