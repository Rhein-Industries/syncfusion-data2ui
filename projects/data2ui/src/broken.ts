import { Component, computed, effect, inject, input, output } from '@angular/core';
import { injectTexts } from '@rhein/syncfusion-data2ui/config';
import { Data2uiFrame } from './frame';

/** How often per minute crashed parts of a panel start again by themselves. The button always works. */
const AUTOMATIC_PER_MINUTE = 3;

/**
 * Takes the place of a crashed part. With new data the part tries again by itself, but not without
 * limit: otherwise a permanently broken part would report the same error with every state.
 */
@Component({
  selector: 'd2-broken',
  template: `
    <p class="d2-error" role="alert">{{ text() }}</p>
    <button type="button" class="e-btn e-small" (click)="retry.emit()">{{ texts.retry }}</button>
  `,
  host: { class: 'd2-broken' },
})
export class Broken {
  readonly part = input.required<'section' | 'assistant'>();
  readonly data = input<unknown>();
  readonly retry = output();

  protected readonly texts = injectTexts();
  protected readonly text = computed(() =>
    this.part() === 'section' ? this.texts.sectionBroken : this.texts.assistantBroken,
  );

  constructor() {
    const { retries } = inject(Data2uiFrame);
    let first = true;
    effect(() => {
      this.data();
      if (!first && retries.take(AUTOMATIC_PER_MINUTE)) this.retry.emit();
      first = false;
    });
  }
}
