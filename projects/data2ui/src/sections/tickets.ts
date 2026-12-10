import { Component, computed } from '@angular/core';
import { timestampDate } from '@bufbuild/protobuf/wkt';
import { GridModule, SortService } from '@syncfusion/ej2-angular-grids';
import { type Data2uiTexts, injectTexts } from '../config';
import { type Tickets, Tickets_Status as Status } from '../gen/rhein/data2ui/v1/data2ui_pb';
import { SectionComponent } from '../section';

const STATUS = {
  [Status.UNSPECIFIED]: { text: 'unknown', style: 'e-badge-secondary' },
  [Status.OPEN]: { text: 'open', style: 'e-badge-warning' },
  [Status.IN_PROGRESS]: { text: 'inProgress', style: 'e-badge-info' },
  [Status.CLOSED]: { text: 'closed', style: 'e-badge-success' },
} as const satisfies Record<Status, { text: keyof Data2uiTexts['ticketStatuses']; style: string }>;

@Component({
  selector: 'd2-tickets',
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
export class TicketsSection extends SectionComponent<Tickets> {
  protected readonly texts = injectTexts();
  protected readonly rows = computed(() =>
    this.data().tickets.map(({ number, subject, status, openedAt }) => {
      // A newer status that this frontend does not know appears as "Unknown".
      const { text, style } = STATUS[status] ?? STATUS[Status.UNSPECIFIED];
      return {
        number,
        subject,
        status: this.texts.ticketStatuses[text],
        style,
        openedAt: openedAt ? timestampDate(openedAt) : null,
      };
    }),
  );
}
