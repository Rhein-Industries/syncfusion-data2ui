import { Component, effect, inject, input, output } from '@angular/core';
import { Data2uiFrame } from './frame';

/** So oft je Minute beginnen abgestürzte Teile eines Panels von selbst neu. Die Schaltfläche geht immer. */
const AUTOMATIC_PER_MINUTE = 3;

/**
 * Steht an der Stelle eines abgestürzten Teils. Mit neuen Daten versucht er es von selbst nochmals,
 * aber nicht beliebig oft: Sonst meldete ein dauerhaft defekter Teil bei jedem Stand denselben Fehler.
 */
@Component({
  selector: 'd2-broken',
  template: `
    <p class="d2-error" role="alert">{{ text() }}</p>
    <button type="button" class="e-btn e-small" (click)="retry.emit()">Nochmals versuchen</button>
  `,
  host: { class: 'd2-broken' },
})
export class Broken {
  readonly text = input.required<string>();
  readonly data = input<unknown>();
  readonly retry = output();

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
