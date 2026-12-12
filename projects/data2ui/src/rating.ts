import { Component, ElementRef, afterRenderEffect, inject, input, output, viewChild } from '@angular/core';
import { type RatingChangedEventArgs, RatingComponent, RatingModule } from '@syncfusion/ej2-angular-inputs';

/** Use the same Syncfusion rating for named controls and the feedback preset. */
@Component({
  selector: 'd2-rating',
  imports: [RatingModule],
  template: `
    <input
      ejs-rating
      [value]="value()"
      [itemsCount]="count()"
      [disabled]="disabled()"
      (valueChanged)="change($event)"
    />
  `,
  host: {
    '(touchstart)': 'begin($event)',
    '(touchend)': 'end($event)',
    '(touchcancel)': 'end()',
  },
  styles: `
    :host {
      display: block;
      touch-action: pan-y pinch-zoom;
    }
  `,
})
export class Data2uiRating {
  readonly value = input.required<number>();
  readonly label = input.required<string>();
  readonly count = input(5);
  readonly disabled = input(false);
  readonly committed = output<number>();
  private readonly rating = viewChild.required(RatingComponent);
  private start?: { x: number; y: number; value: number; saved: number; cancelled?: boolean };

  constructor() {
    // Syncfusion puts the keyboard focus on a separate element beside its hidden input.
    const host = inject<ElementRef<HTMLElement>>(ElementRef);
    afterRenderEffect({
      write: () => {
        const label = this.label();
        host.nativeElement.querySelector('[role="slider"]')?.setAttribute('aria-label', label);
      },
    });
  }

  protected change({ value, isInteracted, event }: RatingChangedEventArgs) {
    // Syncfusion emits a change for each star crossed by a finger, even during vertical scrolling.
    if (isInteracted && !this.disabled() && event?.type !== 'touchmove') this.committed.emit(value);
  }

  protected begin(event: TouchEvent) {
    if (event.touches.length !== 1) {
      if (this.start) this.start.cancelled = true;
      return;
    }
    if (this.disabled()) return;
    const { clientX: x, clientY: y } = event.touches[0];
    this.start = { x, y, value: this.rating().value, saved: this.value() };
  }

  protected end(event?: TouchEvent) {
    const start = this.start;
    if (!start || event?.touches.length) return;
    this.start = undefined;
    const rating = this.rating();
    const point = event?.changedTouches[0];
    const horizontal = point && Math.abs(point.clientX - start.x) > Math.max(6, Math.abs(point.clientY - start.y));
    if (horizontal && !start.cancelled && !this.disabled() && start.saved === this.value() && rating.value >= 1) {
      if (rating.value !== start.value) this.committed.emit(rating.value);
      return;
    }
    // Discard the preview on a scroll, a cancelled gesture or a newer backend value.
    const restore = start.saved === this.value() ? start.value : this.value();
    if (rating.value !== restore) {
      rating.value = restore;
      rating.dataBind();
    }
  }
}
