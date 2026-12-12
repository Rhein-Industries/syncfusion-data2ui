import { Component, DestroyRef, inject, linkedSignal, signal } from '@angular/core';
import { type CheckBoxComponent, CheckBoxModule } from '@syncfusion/ej2-angular-buttons';
import type { NextSteps } from '../gen/rhein/data2ui/v1/data2ui_pb';
import { injectLimits } from '../limits';
import { SEND_INPUT, SectionComponent, asHtml, failureText } from '../section';
import { TimePipe } from '../time-pipe';

/** Checklist. A tick applies at once and is reverted if saving fails. */
@Component({
  selector: 'd2-next-steps',
  imports: [CheckBoxModule, TimePipe],
  template: `
    <ol class="d2-checklist">
      @for (step of data().steps; track step.id) {
        <li>
          <!-- CheckBox inserts the label as HTML, hence asHtml. -->
          <ejs-checkbox
            #box
            [label]="checkboxLabel(step.text)"
            [checked]="chosen().get(step.id) ?? step.done"
            [disabled]="sending().has(step.id)"
            (change)="toggle(step.id, $event.checked, box)"
          />
          @if (step.done && step.doneBy) {
            <span class="d2-note">{{ step.doneBy }}, {{ step.doneAt | d2Time }}</span>
          }
        </li>
      }
    </ol>
    @if (failure(); as failure) {
      <p class="d2-error" role="alert">{{ failure }}</p>
    }
  `,
})
export class NextStepsSection extends SectionComponent<NextSteps> {
  private readonly send = inject(SEND_INPUT);
  /** New data shows what really applies. An old error message no longer fits then. */
  protected readonly failure = linkedSignal<NextSteps, string | null>({ source: this.data, computation: () => null });
  protected readonly sending = signal<ReadonlySet<string>>(new Set());
  /** The operator's ticks until the backend confirms them. New data replaces them. */
  protected readonly chosen = linkedSignal<NextSteps, ReadonlyMap<string, boolean>>({
    source: this.data,
    computation: () => new Map(),
  });

  /** Longer than a new state takes to appear on screen. */
  private readonly settle = 2_000 + 1_000 / injectLimits().redrawsPerSecond;
  private readonly timers = new Set<ReturnType<typeof setTimeout>>();

  constructor() {
    super();
    inject(DestroyRef).onDestroy(() => this.timers.forEach(clearTimeout));
  }

  private later(run: () => void): void {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      run();
    }, this.settle);
    this.timers.add(timer);
  }

  protected checkboxLabel(text: string): string {
    return asHtml(text);
  }

  protected async toggle(stepId: string, done: boolean | undefined, box: CheckBoxComponent): Promise<void> {
    // For (change), Angular also reports the browser event of the same name, without `checked`.
    if (done === undefined) return;
    this.failure.set(null);
    this.chosen.update((chosen) => new Map(chosen).set(stepId, done));
    this.sending.update((sending) => new Set(sending).add(stepId));
    try {
      await this.send(this.sectionId(), { case: 'step', value: { stepId, done } });
      // Usually the next state confirms the tick. If it does not, for example because someone else
      // removed it right away, after a short time the checklist goes back to showing what applies.
      this.later(() =>
        this.chosen.update((chosen) => (chosen.get(stepId) === done ? without(chosen, stepId) : chosen)),
      );
    } catch (error) {
      this.chosen.update((chosen) => without(chosen, stepId));
      // If only the response came too late, the step is saved and the new state already shows it.
      if (this.data().steps.find(({ id }) => id === stepId)?.done === done) return;
      this.failure.set(failureText(error));
      // If it fails at once, Angular has never drawn the tick and does not take it back either.
      box.checked = !done;
    } finally {
      this.sending.update((sending) => new Set([...sending].filter((id) => id !== stepId)));
    }
  }
}

const without = (chosen: ReadonlyMap<string, boolean>, stepId: string): ReadonlyMap<string, boolean> =>
  new Map([...chosen].filter(([id]) => id !== stepId));
