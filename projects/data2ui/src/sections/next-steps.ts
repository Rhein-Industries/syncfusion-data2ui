import { Component, DestroyRef, inject, linkedSignal, signal } from '@angular/core';
import { type CheckBoxComponent, CheckBoxModule } from '@syncfusion/ej2-angular-buttons';
import type { NextSteps } from '../gen/rhein/data2ui/v1/data2ui_pb';
import { injectLimits } from '../limits';
import { SEND_INPUT, SectionComponent, asHtml, failureText } from '../section';
import { TimePipe } from '../time-pipe';

/** Checkliste. Ein Haken gilt sofort und springt zurück, wenn das Speichern scheitert. */
@Component({
  selector: 'd2-next-steps',
  imports: [CheckBoxModule, TimePipe],
  template: `
    <ol class="d2-checklist">
      @for (step of data().steps; track step.id) {
        <li>
          <!-- CheckBox setzt die Beschriftung als HTML ein, darum asHtml. -->
          <ejs-checkbox
            #box
            [label]="asHtml(step.text)"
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
  protected readonly asHtml = asHtml;
  /** Neue Daten zeigen, was wirklich gilt. Eine alte Fehlermeldung passt dann nicht mehr. */
  protected readonly failure = linkedSignal<NextSteps, string | null>({ source: this.data, computation: () => null });
  protected readonly sending = signal<ReadonlySet<string>>(new Set());
  /** Gesetzte Haken, bis das Backend sie bestätigt. Neue Daten lösen sie ab. */
  protected readonly chosen = linkedSignal<NextSteps, ReadonlyMap<string, boolean>>({
    source: this.data,
    computation: () => new Map(),
  });

  /** Länger, als ein neuer Stand bis zur Anzeige braucht. */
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

  protected async toggle(stepId: string, done: boolean | undefined, box: CheckBoxComponent): Promise<void> {
    // Angular meldet bei (change) auch das gleichnamige Ereignis des Browsers, ohne `checked`.
    if (done === undefined) return;
    this.failure.set(null);
    this.chosen.update((chosen) => new Map(chosen).set(stepId, done));
    this.sending.update((sending) => new Set(sending).add(stepId));
    try {
      await this.send(this.sectionId(), { case: 'step', value: { stepId, done } });
      // Meist bestätigt der nächste Stand den Haken. Tut er es nicht, etwa weil jemand anderes ihn
      // gleich wieder entfernt hat, zeigt die Checkliste nach kurzer Zeit wieder, was gilt.
      this.later(() =>
        this.chosen.update((chosen) => (chosen.get(stepId) === done ? without(chosen, stepId) : chosen)),
      );
    } catch (error) {
      this.chosen.update((chosen) => without(chosen, stepId));
      // Kam nur die Antwort zu spät, ist der Schritt gespeichert und der neue Stand zeigt ihn schon.
      if (this.data().steps.find(({ id }) => id === stepId)?.done === done) return;
      this.failure.set(failureText(error));
      // Scheitert es sofort, hat Angular den Haken nie gezeichnet und nimmt ihn auch nicht zurück.
      box.checked = !done;
    } finally {
      this.sending.update((sending) => new Set([...sending].filter((id) => id !== stepId)));
    }
  }
}

const without = (chosen: ReadonlyMap<string, boolean>, stepId: string): ReadonlyMap<string, boolean> =>
  new Map([...chosen].filter(([id]) => id !== stepId));
