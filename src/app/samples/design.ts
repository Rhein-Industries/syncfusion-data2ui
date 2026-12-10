import { Component, ViewEncapsulation, signal } from '@angular/core';
import { Data2uiCasePanel } from '@rhein/syncfusion-data2ui';
import { type Data2uiDesign, provideData2ui } from '@rhein/syncfusion-data2ui/config';
import { OwnNextSteps } from './own-next-steps';

const design: Data2uiDesign = {
  // Only these sections, in this order.
  sections: ['nextSteps', 'briefing', 'measurements', 'facts'],
  titles: { nextSteps: 'To do now', facts: 'Case details' },
  components: { nextSteps: OwnNextSteps },
  // Charts do not follow a CSS theme, so their colors are set here.
  chart: { theme: 'Material3', color: '#006978' },
};

@Component({
  selector: 'sample-design',
  imports: [Data2uiCasePanel],
  providers: [provideData2ui({ design })],
  template: `
    <p>
      <label><input type="checkbox" [checked]="own()" (change)="own.set(!own())" /> Custom CSS</label>
    </p>
    <div class="design-place" [class.own-theme]="own()">
      <data2ui-case-panel caseId="DEMO-2001" />
    </div>
  `,
  // In your web app, this CSS goes into the global stylesheet. `None` makes it global here too.
  styleUrl: './design.css',
  styles: `
    .design-place {
      width: 520px;
      max-width: 100%;
      height: 480px;
    }
  `,
  encapsulation: ViewEncapsulation.None,
})
export class DesignSample {
  protected readonly own = signal(true);
}
