import { NgComponentOutlet } from '@angular/common';
import { Component, computed, resource } from '@angular/core';
import { controlGroup, type DataOf, SectionComponent, injectTexts } from '@rhein/syncfusion-data2ui';

/**
 * The chart package is large and is loaded only when a case has measurements. If loading fails, for
 * example because the connection was briefly gone, the operator can try again.
 */
@Component({
  selector: 'd2-measurements-with-chart',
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
export class MeasurementsChartSection extends SectionComponent<DataOf<'measurements'>> {
  protected readonly texts = injectTexts();
  protected readonly usable = computed(() => this.data().points.some(({ at, value }) => at && Number.isFinite(value)));
  protected readonly chart = resource({
    params: () => (this.usable() ? true : undefined),
    loader: () => import('./measurements-chart').then((module) => module.MeasurementsChart),
  });
}

export const chartControls = controlGroup(
  {
    Chart: 'series',
    ColumnChart: 'series',
    BarChart: 'series',
    AreaChart: 'series',
    PieChart: 'series',
    DoughnutChart: 'series',
  },
  () => import('./chart-control').then((m) => m.ChartControl),
  false,
);
