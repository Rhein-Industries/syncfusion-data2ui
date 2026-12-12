import { Component, computed } from '@angular/core';
import { timestampDate } from '@bufbuild/protobuf/wkt';
import { TimePipe } from '../time-pipe';
import { type Data2uiTexts, injectTexts } from '@rhein/syncfusion-data2ui/config';
import { type Tickets, Tickets_Status as Status } from '../gen/rhein/data2ui/v1/data2ui_pb';
import { SectionComponent } from '../section';

const STATUS = {
  [Status.UNSPECIFIED]: { text: 'unknown', style: 'e-badge-secondary' },
  [Status.OPEN]: { text: 'open', style: 'e-badge-warning' },
  [Status.IN_PROGRESS]: { text: 'inProgress', style: 'e-badge-info' },
  [Status.CLOSED]: { text: 'closed', style: 'e-badge-success' },
} as const satisfies Record<Status, { text: keyof Data2uiTexts['ticketStatuses']; style: string }>;

export interface TicketRow {
  number: string;
  subject: string;
  status: string;
  style: string;
  openedAt: Date | null;
}

@Component({
  selector: 'd2-tickets',
  imports: [TimePipe],
  template: `
    <table class="d2-table">
      <thead>
        <tr>
          <th scope="col">{{ texts.ticketNumber }}</th>
          <th scope="col">{{ texts.ticketSubject }}</th>
          <th scope="col">{{ texts.ticketStatus }}</th>
          <th scope="col">{{ texts.ticketOpened }}</th>
        </tr>
      </thead>
      <tbody>
        @for (row of rows(); track $index) {
          <tr>
            <td>{{ row.number }}</td>
            <td>{{ row.subject }}</td>
            <td>
              <span class="e-badge" [class]="row.style">{{ row.status }}</span>
            </td>
            <td>{{ row.openedAt | d2Time }}</td>
          </tr>
        }
      </tbody>
    </table>
  `,
})
export class TicketsSection extends SectionComponent<Tickets> {
  protected readonly texts = injectTexts();
  protected readonly rows = computed<TicketRow[]>(() =>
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
