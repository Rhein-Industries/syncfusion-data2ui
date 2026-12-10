import { Component } from '@angular/core';
import type { History } from '../gen/rhein/data2ui/v1/data2ui_pb';
import { SectionComponent } from '../section';
import { TimePipe } from '../time-pipe';

/**
 * The history as a list. The Syncfusion Timeline is not suitable: it first treats every text as a CSS
 * selector. An entry "body" would insert the whole page.
 */
@Component({
  selector: 'd2-history',
  imports: [TimePipe],
  template: `<ol class="d2-history">
    @for (entry of data().entries; track $index) {
      <li>
        <time>{{ entry.at | d2Time }}</time> {{ entry.text }}
      </li>
    }
  </ol>`,
})
export class HistorySection extends SectionComponent<History> {}
