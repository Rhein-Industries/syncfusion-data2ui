import { Component, signal } from '@angular/core';
import { Data2uiCasePanel } from '@rhein/syncfusion-data2ui';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';

@Component({
  selector: 'sample-limits',
  imports: [Data2uiCasePanel],
  // Applies only to this component. Everything else, such as the token, still comes from app.config.ts.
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
      <button type="button" class="e-btn" (click)="clicks.set(clicks() + 1)">The page responds: {{ clicks() }}</button>
    </p>
    <div class="places">
      <div class="place">
        <data2ui-case-panel caseId="DEMO-FLOOD" />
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
