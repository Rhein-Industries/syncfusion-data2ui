import { Component, computed, inject, linkedSignal } from '@angular/core';
import { ButtonModule } from '@syncfusion/ej2-angular-buttons';
import { RatingModule, TextAreaModule } from '@syncfusion/ej2-angular-inputs';
import type { Feedback } from '../gen/rhein/data2ui/v1/data2ui_pb';
import { SEND_INPUT, SectionComponent, failureText } from '../section';

type Status = 'idle' | 'sending' | 'saved' | { failure: string };

@Component({
  selector: 'd2-feedback',
  imports: [ButtonModule, RatingModule, TextAreaModule],
  template: `
    <!-- Syncfusion bekommt den gespeicherten Wert und führt ihn beim Bearbeiten selbst. So bleibt der Cursor stehen. -->
    <input
      ejs-rating
      [value]="data().stars ?? 0"
      [disabled]="status() === 'sending'"
      (valueChanged)="rate($event.value, $event.isInteracted)"
    />
    <ejs-textarea
      width="100%"
      placeholder="Kommentar (freiwillig)"
      [rows]="2"
      [maxLength]="500"
      [value]="data().comment"
      [enabled]="status() !== 'sending'"
      [htmlAttributes]="{ 'aria-label': 'Kommentar' }"
      (input)="write($event.value)"
    ></ejs-textarea>
    <!-- attr.disabled statt disabled: Syncfusion übernimmt die Eigenschaft erst beim nächsten Ereignis. -->
    <div class="d2-actions">
      <button
        ejs-button
        type="button"
        [isPrimary]="true"
        [attr.disabled]="!stars() || status() === 'sending' ? '' : null"
        (click)="submit()"
      >
        Senden
      </button>
      <span role="status">
        @if (status() === 'saved') {
          <span class="d2-note">Gespeichert</span>
        }
        @if (failure(); as failure) {
          <span class="d2-error">{{ failure }}</span>
        }
      </span>
    </div>
  `,
})
export class FeedbackSection extends SectionComponent<Feedback> {
  private readonly send = inject(SEND_INPUT);
  protected readonly stars = linkedSignal(() => this.data().stars ?? 0);
  private readonly comment = linkedSignal(() => this.data().comment);
  /** Neue Daten zeigen, was gilt: Eine alte Fehlermeldung passt dann nicht mehr. Der Rest bleibt stehen. */
  protected readonly status = linkedSignal<Feedback, Status>({
    source: this.data,
    computation: (_, previous) => (typeof previous?.value === 'object' ? 'idle' : (previous?.value ?? 'idle')),
  });
  protected readonly failure = computed(() => {
    const status = this.status();
    return typeof status === 'object' ? status.failure : null;
  });

  /** Das gleichnamige Ereignis des Browsers kommt ohne Wert an und zählt nicht. */
  protected write(comment: string | undefined): void {
    if (comment === undefined) return;
    this.comment.set(comment);
    this.edited();
  }

  /** Syncfusion meldet auch Werte, die mit neuen Daten kommen. Als Änderung zählt nur, was der Operator wählt. */
  protected rate(stars: number, byOperator: boolean): void {
    this.stars.set(stars);
    if (byOperator) this.edited();
  }

  /** «Gespeichert» gilt für das, was gesendet wurde, nicht für das, was der Operator danach ändert. */
  private edited(): void {
    if (this.status() !== 'sending') this.status.set('idle');
  }

  protected async submit(): Promise<void> {
    this.status.set('sending');
    try {
      await this.send(this.sectionId(), { case: 'feedback', value: { stars: this.stars(), comment: this.comment() } });
      this.status.set('saved');
    } catch (error) {
      this.status.set({ failure: failureText(error) });
    }
  }
}
