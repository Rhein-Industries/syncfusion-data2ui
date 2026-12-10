import { Component, signal } from '@angular/core';
import { Data2uiCasePanel } from '@rhein/syncfusion-data2ui';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';

@Component({
  selector: 'sample-limits',
  imports: [Data2uiCasePanel],
  // Gilt nur für diese Komponente. Adresse und Anmeldung kommen weiter aus app.config.ts.
  providers: [
    provideData2ui({
      limits: {
        redrawsPerSecond: 1,
        entries: 5,
        inputsPerMinute: 3,
      },
    }),
  ],
  template: `
    <p>
      <button type="button" class="e-btn" (click)="clicks.set(clicks() + 1)">Die Seite reagiert: {{ clicks() }}</button>
    </p>
    <div class="places">
      <div class="place">
        <data2ui-case-panel caseId="DEMO-FLUT" />
      </div>
      <div class="place">
        <data2ui-case-panel caseId="DEMO-2001" />
      </div>
    </div>
  `,
  styles: `
    .places {
      display: flex;
      flex-wrap: wrap;
      gap: 24px;
    }
    .place {
      flex: 1 1 320px;
      height: 400px;
    }
  `,
})
export class LimitsSample {
  protected readonly clicks = signal(0);
}
