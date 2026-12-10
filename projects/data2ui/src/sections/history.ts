import { Component } from '@angular/core';
import type { History } from '../gen/rhein/data2ui/v1/data2ui_pb';
import { SectionComponent } from '../section';
import { TimePipe } from '../time-pipe';

/**
 * Verlauf als Liste. Die Timeline von Syncfusion passt nicht: Sie behandelt jeden Text zuerst als
 * CSS-Selektor. Ein Eintrag «body» würde die ganze Seite einfügen.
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
