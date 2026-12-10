import { Component, signal } from '@angular/core';
import { create } from '@bufbuild/protobuf';
import { type CaseView, CaseViewSchema, Data2uiCaseView } from '@rhein/syncfusion-data2ui';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';
import { FragileFacts } from './fragile-facts';

const view = (facts: { label: string; value: string }[]): CaseView =>
  create(CaseViewSchema, {
    caseId: 'BEISPIEL',
    sections: [
      { id: 'a', content: { case: 'briefing', value: { text: 'Dieser Abschnitt bleibt stehen.' } } },
      { id: 'b', content: { case: 'facts', value: { facts } } },
    ],
  });

@Component({
  selector: 'sample-crash',
  imports: [Data2uiCaseView],
  providers: [provideData2ui({ design: { components: { facts: FragileFacts } } })],
  template: `
    <p>
      <button type="button" class="e-btn" (click)="crash()">Abstürzen lassen</button>
      <button type="button" class="e-btn" (click)="recover()">Gültige Daten senden</button>
      <button type="button" class="e-btn" (click)="clicks.set(clicks() + 1)">Die Seite reagiert: {{ clicks() }}</button>
    </p>
    <div class="place">
      <data2ui-case-view [view]="view()" [send]="send" />
    </div>
  `,
  styles: `
    .place {
      width: 520px;
      max-width: 100%;
      height: 320px;
    }
  `,
})
export class CrashSample {
  protected readonly clicks = signal(0);
  protected readonly view = signal(view([{ label: 'Eintrag', value: 'Eintrag 4' }]));
  protected readonly send = async () => {};

  protected crash(): void {
    this.view.set(view([]));
  }
  protected recover(): void {
    this.view.set(view([{ label: 'Eintrag', value: 'Eintrag 5' }]));
  }
}
