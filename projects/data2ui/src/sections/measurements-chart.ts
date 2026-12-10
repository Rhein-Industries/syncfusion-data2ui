import {
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { timestampDate } from '@bufbuild/protobuf/wkt';
import {
  ChartComponent,
  ChartModule,
  DateTimeService,
  LineSeriesService,
  StripLineService,
  TooltipService,
} from '@syncfusion/ej2-angular-charts';
import { DATA2UI_CONFIG, injectTexts } from '../config';
import type { Measurements } from '../gen/rhein/data2ui/v1/data2ui_pb';

@Component({
  selector: 'd2-measurements-chart',
  // A block, so that the ResizeObserver sees its width. For an inline element it reports nothing.
  host: { style: 'display: block' },
  imports: [ChartModule],
  providers: [DateTimeService, LineSeriesService, StripLineService, TooltipService],
  template: `
    <p>
      {{ data().name }}: <strong>{{ latest() }} {{ data().unit }}</strong>
      @if (data().limit !== undefined) {
        <span class="d2-note">{{ texts.limit(data().limit + ' ' + data().unit) }}</span>
      }
    </p>
    <ejs-chart
      class="d2-chart"
      height="200px"
      [theme]="look?.theme ?? 'Material3'"
      [primaryXAxis]="xAxis()"
      [primaryYAxis]="yAxis()"
      [series]="series()"
      [tooltip]="{ enable: true, header: '', format: '\${point.x}: \${point.y}' }"
      [chartArea]="{ border: { width: 0 } }"
      [accessibility]="{ accessibilityDescription: texts.chart }"
    />
  `,
})
export class MeasurementsChart {
  readonly data = input.required<Measurements>();
  protected readonly texts = injectTexts();
  protected readonly look = inject(DATA2UI_CONFIG).design?.chart;
  private readonly chart = viewChild.required(ChartComponent);

  constructor() {
    // Syncfusion only watches the size of the window. Here, the size of the element changes.
    const element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyed = inject(DestroyRef);
    afterNextRender(() => {
      this.labels.set({ color: 'currentColor', fontFamily: getComputedStyle(element).fontFamily });
      let width = element.offsetWidth;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const observer = new ResizeObserver(() => {
        if (element.offsetWidth === width) return;
        width = element.offsetWidth;
        clearTimeout(timer);
        timer = setTimeout(() => {
          try {
            this.chart().refresh();
          } catch (error) {
            console.warn('Data2UI: the chart could not be resized', error);
          }
        }, 150);
      });
      observer.observe(element);
      destroyed.onDestroy(() => {
        clearTimeout(timer);
        observer.disconnect();
      });
    });
  }

  /** Syncfusion draws in timers of its own, where no error is caught. So it only gets valid points. */
  private readonly points = computed(() => this.data().points.filter(({ at, value }) => at && Number.isFinite(value)));
  protected readonly latest = computed(() => this.points().at(-1)?.value ?? '–');
  /**
   * Syncfusion charts do not know the CSS theme. This chart therefore takes the font and the text color
   * from the place it is in.
   */
  private readonly labels = signal<{ color: string; fontFamily?: string }>({ color: 'currentColor' });
  protected readonly xAxis = computed(() => ({
    valueType: 'DateTime' as const,
    labelFormat: 'HH:mm',
    majorGridLines: { width: 0 },
    labelStyle: this.labels(),
  }));
  protected readonly series = computed(() => [
    {
      type: 'Line' as const,
      xName: 'at',
      yName: 'value',
      width: 2,
      ...(this.look?.color && { fill: this.look.color }),
      animation: { enable: false },
      dataSource: this.points().map(({ at, value }) => ({ at: timestampDate(at!), value })),
    },
  ]);
  /** The range always includes the limit, so that its line is visible. */
  protected readonly yAxis = computed(() => {
    const limit = Number.isFinite(this.data().limit) ? this.data().limit : undefined;
    const values = [...this.points().map(({ value }) => value), ...(limit === undefined ? [] : [limit])];
    return {
      minimum: Math.floor(Math.min(...values) - 1),
      maximum: Math.ceil(Math.max(...values) + 1),
      lineStyle: { width: 0 },
      majorTickLines: { width: 0 },
      labelStyle: this.labels(),
      stripLines:
        limit === undefined
          ? []
          : [
              {
                start: limit,
                size: 2,
                sizeType: 'Pixel' as const,
                color: 'var(--d2-error, #b3261e)',
                zIndex: 'Over' as const,
              },
            ],
    };
  });
}
