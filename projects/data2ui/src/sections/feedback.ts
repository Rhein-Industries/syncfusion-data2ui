import { Component, computed, inject, linkedSignal } from '@angular/core';
import { ButtonModule } from '@syncfusion/ej2-angular-buttons';
import { RatingModule, TextAreaModule } from '@syncfusion/ej2-angular-inputs';
import { injectTexts } from '@rhein/syncfusion-data2ui/config';
import type { Feedback } from '../gen/rhein/data2ui/v1/data2ui_pb';
import { SEND_INPUT, SectionComponent, failureText } from '../section';

type Status = 'idle' | 'sending' | 'saved' | { failure: string };

@Component({
  selector: 'd2-feedback',
  imports: [ButtonModule, RatingModule, TextAreaModule],
  template: `
    <!-- Syncfusion gets the saved value and tracks edits itself. This way the cursor stays in place. -->
    <input
      ejs-rating
      [value]="data().stars ?? 0"
      [disabled]="status() === 'sending'"
      (valueChanged)="rate($event.value, $event.isInteracted)"
    />
    <ejs-textarea
      width="100%"
      [placeholder]="texts.commentPlaceholder"
      [rows]="2"
      [maxLength]="500"
      [value]="data().comment"
      [enabled]="status() !== 'sending'"
      [htmlAttributes]="{ 'aria-label': texts.comment }"
      (input)="write($event.value)"
    ></ejs-textarea>
    <!-- attr.disabled instead of disabled: Syncfusion applies the property only at the next event. -->
    <div class="d2-actions">
      <button
        ejs-button
        type="button"
        [isPrimary]="true"
        [attr.disabled]="!stars() || status() === 'sending' ? '' : null"
        (click)="submit()"
      >
        {{ texts.send }}
      </button>
      <span role="status">
        @if (status() === 'saved') {
          <span class="d2-note">{{ texts.saved }}</span>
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
  protected readonly texts = injectTexts();
  protected readonly stars = linkedSignal(() => this.data().stars ?? 0);
  private readonly comment = linkedSignal(() => this.data().comment);
  /** New data shows what applies, so an old error message no longer fits. Any other status stays. */
  protected readonly status = linkedSignal<Feedback, Status>({
    source: this.data,
    computation: (_, previous) => (typeof previous?.value === 'object' ? 'idle' : (previous?.value ?? 'idle')),
  });
  protected readonly failure = computed(() => {
    const status = this.status();
    return typeof status === 'object' ? status.failure : null;
  });

  /** The browser event of the same name arrives without a value and does not count. */
  protected write(comment: string | undefined): void {
    if (comment === undefined) return;
    this.comment.set(comment);
    this.edited();
  }

  /**
   * Syncfusion also reports values that come with new data. Only what the operator chooses counts as a
   * change.
   */
  protected rate(stars: number, byOperator: boolean): void {
    this.stars.set(stars);
    if (byOperator) this.edited();
  }

  /** "Saved" applies to what was sent, not to what the operator changes afterward. */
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
