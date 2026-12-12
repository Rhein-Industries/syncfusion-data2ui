import { Component, computed, inject } from '@angular/core';
import { ControlComponent, DATA2UI_CONFIG } from '@rhein/syncfusion-data2ui';
import {
  AccumulationChartModule,
  AccumulationLegendService,
  AreaSeriesService,
  BarSeriesService,
  CategoryService,
  ChartModule,
  ColumnSeriesService,
  LineSeriesService,
  PieSeriesService,
  type SeriesModel,
  type AccumulationSeriesModel,
} from '@syncfusion/ej2-angular-charts';

@Component({
  selector: 'd2-chart-control',
  imports: [ChartModule, AccumulationChartModule],
  providers: [
    CategoryService,
    AreaSeriesService,
    BarSeriesService,
    ColumnSeriesService,
    LineSeriesService,
    PieSeriesService,
    AccumulationLegendService,
  ],
  template: `
    @if (variant() === 'PieChart' || variant() === 'DoughnutChart') {
      <ejs-accumulationchart height="240px" [theme]="theme" [series]="pie()" [legendSettings]="{ visible: true }" />
    } @else {
      <ejs-chart
        height="240px"
        [theme]="theme"
        [primaryXAxis]="{ valueType: 'Category' }"
        [series]="series()"
        [legendSettings]="{ visible: false }"
      />
    }
    <details>
      <summary>{{ control().label }}</summary>
      <table class="d2-table">
        <tbody>
          @for (point of points(); track $index) {
            <tr>
              <th scope="row">{{ point.label }}</th>
              <td>{{ point.value }}</td>
            </tr>
          }
        </tbody>
      </table>
    </details>
  `,
})
export class ChartControl extends ControlComponent {
  protected readonly theme = inject(DATA2UI_CONFIG).design?.chart?.theme ?? 'Material3';
  protected readonly points = computed(() => this.read('series').points.map(({ label, value }) => ({ label, value })));
  protected readonly series = computed<SeriesModel[]>(() => [
    {
      type:
        this.variant() === 'ColumnChart'
          ? 'Column'
          : this.variant() === 'AreaChart'
            ? 'Area'
            : this.variant() === 'BarChart'
              ? 'Bar'
              : 'Line',
      xName: 'label',
      yName: 'value',
      dataSource: this.points(),
      animation: { enable: false },
      marker: { visible: this.variant() === 'Chart' },
    },
  ]);
  protected readonly pie = computed<AccumulationSeriesModel[]>(() => [
    {
      type: 'Pie',
      innerRadius: this.variant() === 'DoughnutChart' ? '55%' : '0%',
      xName: 'label',
      yName: 'value',
      dataSource: this.points(),
      animation: { enable: false },
    },
  ]);
}
