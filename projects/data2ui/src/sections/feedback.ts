import { Component, computed, inject, linkedSignal } from '@angular/core';
import { ButtonModule } from '@syncfusion/ej2-angular-buttons';
import { RatingModule, TextAreaModule } from '@syncfusion/ej2-angular-inputs';
import { injectTexts } from '@rhein/syncfusion-data2ui/config';
import type { Feedback } from '../gen/rhein/data2ui/v1/data2ui_pb';
import { SEND_INPUT, SectionComponent, failureText } from '../section';

type Status = 'idle' | 'sending' | 'saved' | { failure: string };
type Saved = { stars: number; comment: string };
const sameFeedback = (a: Saved, b: Saved) => a.stars === b.stars && a.comment === b.comment;

@Component({
  selector: 'd2-feedback',
  imports: [ButtonModule, RatingModule, TextAreaModule],
  template: `
    <input
      ejs-rating
      [value]="saved().stars"
      [disabled]="status() === 'sending'"
      (valueChanged)="rate($event.value, $event.isInteracted)"
    />
    <ejs-textarea
      width="100%"
      [placeholder]="texts.commentPlaceholder"
      [rows]="2"
      [maxLength]="500"
      [value]="savedComment()"
      [enabled]="status() !== 'sending'"
      [htmlAttributes]="{ 'aria-label': texts.comment }"
      (input)="write($event.value)"
    ></ejs-textarea>
    <div class="d2-actions" [attr.aria-busy]="status() === 'sending'">
      @if (failure() && stars() !== saved().stars) {
        <button ejs-button type="button" (click)="submit('rating')">{{ texts.retry }}</button>
      } @else if (hasDraft()) {
        <button
          ejs-button
          type="button"
          [isPrimary]="true"
          [attr.aria-label]="texts.send + ' ' + texts.comment"
          [attr.disabled]="!stars() || status() === 'sending' ? '' : null"
          (click)="submit('comment')"
        >
          {{ texts.send }}
        </button>
      }
      <span role="status">
        @if (failure(); as failure) {
          <span class="d2-error">{{ failure }}</span>
        } @else if (status() === 'saved' && !hasDraft()) {
          <span class="d2-note">{{ texts.saved }}</span>
        }
      </span>
    </div>
  `,
})
export class FeedbackSection extends SectionComponent<Feedback> {
  private readonly send = inject(SEND_INPUT);
  protected readonly texts = injectTexts();
  protected readonly saved = linkedSignal(() => ({ stars: this.data().stars ?? 0, comment: this.data().comment }), {
    equal: sameFeedback,
  });
  protected readonly stars = linkedSignal(() => this.saved().stars);
  // A star change echoes the saved comment. Preserve text the user hasn't submitted.
  protected readonly savedComment = computed(() => this.saved().comment);
  private readonly comment = linkedSignal(this.savedComment);
  protected readonly hasDraft = computed(() => this.comment() !== this.savedComment());
  protected readonly status = linkedSignal<Saved, Status>({
    source: this.saved,
    computation: (_, previous) => (previous?.value === 'sending' ? 'sending' : 'idle'),
  });
  protected readonly failure = computed(() => {
    const status = this.status();
    return typeof status === 'object' ? status.failure : null;
  });

  protected write(comment: string | undefined): void {
    if (comment === undefined || this.status() === 'sending') return;
    this.comment.set(comment);
    if (this.stars() === this.saved().stars) this.status.set('idle');
  }

  protected rate(stars: number, byOperator: boolean): void {
    if (!byOperator || this.status() === 'sending' || stars === this.stars()) return;
    this.stars.set(stars);
    this.status.set('idle');
    if (stars !== this.saved().stars) void this.submit('rating');
  }

  protected async submit(part: 'rating' | 'comment'): Promise<void> {
    const stars = this.stars();
    if (!Number.isInteger(stars) || stars < 1 || stars > 5 || this.status() === 'sending') return;
    const before = this.saved();
    // FeedbackInput replaces both values. A rating must never submit an unfinished comment.
    const value = { stars, comment: part === 'comment' ? this.comment() : before.comment };
    this.status.set('sending');
    try {
      await this.send(this.sectionId(), { case: 'feedback', value });
      if (this.saved() === before) this.saved.set(value);
      this.status.set(sameFeedback(this.saved(), value) ? 'saved' : 'idle');
    } catch (error) {
      this.status.set(this.saved() === before ? { failure: failureText(error) } : 'idle');
    }
  }
}
