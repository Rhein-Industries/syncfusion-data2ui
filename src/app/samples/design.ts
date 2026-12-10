import { Component, ViewEncapsulation, signal } from '@angular/core';
import { Data2uiCasePanel } from '@rhein/syncfusion-data2ui';
import { type Data2uiDesign, provideData2ui } from '@rhein/syncfusion-data2ui/config';
import { OwnNextSteps } from './own-next-steps';

const design: Data2uiDesign = {
  // Nur diese Abschnitte, in dieser Reihenfolge.
  sections: ['nextSteps', 'briefing', 'measurements', 'facts'],
  titles: { nextSteps: 'Jetzt zu tun', facts: 'Falldetails' },
  components: { nextSteps: OwnNextSteps },
  // Diagramme folgen keinem CSS-Theme, darum stehen ihre Farben hier.
  chart: { theme: 'Material3', color: '#006978' },
};

@Component({
  selector: 'sample-design',
  imports: [Data2uiCasePanel],
  providers: [provideData2ui({ design })],
  template: `
    <p>
      <label><input type="checkbox" [checked]="own()" (change)="own.set(!own())" /> Eigenes CSS</label>
    </p>
    <div class="design-place" [class.own-theme]="own()">
      <data2ui-case-panel caseId="DEMO-2001" />
    </div>
  `,
  // In der Web-App steht dieses CSS im globalen Stylesheet. `None` macht es auch hier global.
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
