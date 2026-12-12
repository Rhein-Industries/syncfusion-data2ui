import { Component, computed } from '@angular/core';
import { injectTexts } from '@rhein/syncfusion-data2ui/config';
import type { Measurements } from '../gen/rhein/data2ui/v1/data2ui_pb';
import { SectionComponent } from '../section';
import { TimePipe } from '../time-pipe';

/** The default presentation also works in applications without the chart dependency. */
@Component({
  selector: 'd2-measurements',
  imports: [TimePipe],
  template: `
    @if (points().length) {
      <table class="d2-table">
        <caption>
          <strong>{{ data().name }}</strong>
          {{
            data().unit
          }}
          @if (data().limit !== undefined) {
            <span class="d2-note">{{ texts.limit(data().limit + ' ' + data().unit) }}</span>
          }
        </caption>
        <tbody>
          @for (point of points(); track $index) {
            <tr>
              <th scope="row">{{ point.at | d2Time }}</th>
              <td>{{ point.value }}</td>
            </tr>
          }
        </tbody>
      </table>
    } @else {
      <p class="d2-note">{{ texts.noMeasurements(data().name) }}</p>
    }
  `,
})
export class MeasurementsSection extends SectionComponent<Measurements> {
  protected readonly texts = injectTexts();
  protected readonly points = computed(() =>
    this.data().points.filter(({ at, value }) => at && Number.isFinite(value)),
  );
}
