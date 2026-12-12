import { Component, input } from '@angular/core';
import { GridModule, SortService } from '@syncfusion/ej2-angular-grids';
import { type TicketRow, injectTexts } from '@rhein/syncfusion-data2ui';

@Component({
  selector: 'd2-tickets-grid',
  imports: [GridModule],
  providers: [SortService],
  template: `<ejs-grid [dataSource]="rows()" [allowSorting]="true" [allowSelection]="false" [allowTextWrap]="true">
    <e-columns>
      <e-column field="number" [headerText]="texts.ticketNumber" width="90" />
      <e-column field="subject" [headerText]="texts.ticketSubject" />
      <e-column field="status" [headerText]="texts.ticketStatus" width="95">
        <ng-template #template let-row>
          <span class="e-badge" [class]="row.style">{{ row.status }}</span>
        </ng-template>
      </e-column>
      <e-column field="openedAt" [headerText]="texts.ticketOpened" width="110" type="date" format="yMd" />
    </e-columns>
  </ejs-grid>`,
})
export class TicketsGrid {
  protected readonly texts = injectTexts();
  readonly rows = input.required<TicketRow[]>();
}
