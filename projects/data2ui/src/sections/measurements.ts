import { NgComponentOutlet } from '@angular/common';
import { Component, computed, resource } from '@angular/core';
import { injectTexts } from '../config';
import type { Measurements } from '../gen/rhein/data2ui/v1/data2ui_pb';
import { SectionComponent } from '../section';

/**
 * The chart package is large and is loaded only when a case has measurements. If loading fails, for
 * example because the connection was briefly gone, the operator can try again.
 */
@Component({
  selector: 'd2-measurements',
  imports: [NgComponentOutlet],
  template: `
    @if (!usable()) {
      <p class="d2-note">{{ texts.noMeasurements(data().name) }}</p>
    } @else if (chart.error()) {
      <p class="d2-error">{{ texts.chartFailed }}</p>
      <button type="button" class="e-btn e-small" (click)="chart.reload()">{{ texts.retry }}</button>
    } @else if (chart.value(); as component) {
      <ng-container *ngComponentOutlet="component; inputs: { data: data() }" />
    } @else {
      <div class="d2-chart"></div>
    }
  `,
})
export class MeasurementsSection extends SectionComponent<Measurements> {
  protected readonly texts = injectTexts();
  protected readonly chart = resource({
    loader: () => import('./measurements-chart').then((module) => module.MeasurementsChart),
  });
  /** Without a single valid point there would be nothing to draw. */
  protected readonly usable = computed(() => this.data().points.some(({ at, value }) => at && Number.isFinite(value)));
}
