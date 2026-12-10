import { JsonPipe } from '@angular/common';
import { Component, signal } from '@angular/core';
import { clone, create } from '@bufbuild/protobuf';
import { CaseViewSchema, Data2uiCaseView, type OperatorInput, type SendInput } from '@rhein/syncfusion-data2ui';

/** Woher die Daten kommen, ist Data2UI egal. Hier stehen sie im Code. */
const START = create(CaseViewSchema, {
  caseId: 'BEISPIEL',
  sections: [
    { id: 'a', content: { case: 'briefing', value: { text: 'Dieser Eintrag ist bereit zur Prüfung.' } } },
    {
      id: 'b',
      content: {
        case: 'nextSteps',
        value: {
          steps: [
            { id: '1', text: 'Details prüfen' },
            { id: '2', text: 'Case schliessen' },
          ],
        },
      },
    },
  ],
});

@Component({
  selector: 'sample-own-data',
  imports: [Data2uiCaseView, JsonPipe],
  template: `
    <div class="place">
      <data2ui-case-view [view]="view()" [send]="send" />
    </div>
    <p>Letzte Eingabe: {{ last() | json }}</p>
  `,
  styles: `
    .place {
      width: 520px;
      max-width: 100%;
      height: 260px;
    }
  `,
})
export class OwnDataSample {
  protected readonly view = signal(START);
  protected readonly last = signal<OperatorInput | null>(null);

  /**
   * Speichert die Eingabe und gibt den neuen Stand über `view` zurück: Erst er zeigt, was gilt.
   * Schlägt das Promise fehl, springt der Haken zurück und der Operator sieht eine Meldung.
   */
  protected readonly send: SendInput = async (sectionId, input) => {
    this.last.set(input);
    if (input.case !== 'step') return;
    const next = clone(CaseViewSchema, this.view());
    for (const section of next.sections) {
      if (section.id !== sectionId || section.content.case !== 'nextSteps') continue;
      const step = section.content.value.steps.find(({ id }) => id === input.value.stepId);
      if (step) step.done = input.value.done;
    }
    this.view.set(next);
  };
}
