import { Component, inject, signal } from '@angular/core';
import { ButtonModule } from '@syncfusion/ej2-angular-buttons';
import { type DataOf, SEND_INPUT, SectionComponent, failureText } from '@rhein/syncfusion-data2ui/section';

/** Ersetzt die Checkliste: zeigt nur den nächsten offenen Schritt. */
@Component({
  selector: 'sample-own-next-steps',
  imports: [ButtonModule],
  template: `
    @if (next(); as step) {
      <p>{{ step.text }}</p>
      <button
        ejs-button
        type="button"
        [isPrimary]="true"
        [attr.disabled]="sending() ? '' : null"
        (click)="finish(step.id)"
      >
        Erledigt
      </button>
    } @else {
      <p>Alles erledigt.</p>
    }
    @if (failure(); as failure) {
      <p class="d2-error" role="alert">{{ failure }}</p>
    }
  `,
})
export class OwnNextSteps extends SectionComponent<DataOf<'nextSteps'>> {
  private readonly send = inject(SEND_INPUT);
  protected readonly sending = signal(false);
  protected readonly failure = signal<string | null>(null);

  protected next() {
    return this.data().steps.find((step) => !step.done);
  }

  protected async finish(stepId: string): Promise<void> {
    this.sending.set(true);
    this.failure.set(null);
    try {
      await this.send(this.sectionId(), { case: 'step', value: { stepId, done: true } });
    } catch (error) {
      this.failure.set(failureText(error));
    } finally {
      this.sending.set(false);
    }
  }
}
