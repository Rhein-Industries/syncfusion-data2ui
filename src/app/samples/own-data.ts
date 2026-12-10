import { JsonPipe } from '@angular/common';
import { Component, signal } from '@angular/core';
import { clone, create } from '@bufbuild/protobuf';
import { CaseViewSchema, Data2uiCaseView, type OperatorInput, type SendInput } from '@rhein/syncfusion-data2ui';

/** Data2UI does not care where the data comes from. Here it is in the code. */
const START = create(CaseViewSchema, {
  caseId: 'EXAMPLE',
  sections: [
    { id: 'a', content: { case: 'briefing', value: { text: 'This item is ready for review.' } } },
    {
      id: 'b',
      content: {
        case: 'nextSteps',
        value: {
          steps: [
            { id: '1', text: 'Review the details' },
            { id: '2', text: 'Close the case' },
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
    <p>Last input: {{ last() | json }}</p>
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
   * Saves the input and returns the new state through `view`: only the new state shows what applies.
   * If the promise rejects, the tick jumps back and the operator sees a message.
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
