import { Component, computed } from '@angular/core';
import { timestampDate } from '@bufbuild/protobuf/wkt';
import { GridModule, SortService } from '@syncfusion/ej2-angular-grids';
import { type Tickets, Tickets_Status as Status } from '../gen/rhein/data2ui/v1/data2ui_pb';
import { SectionComponent } from '../section';

const STATUS: Record<Status, { text: string; style: string }> = {
  [Status.UNSPECIFIED]: { text: 'Unbekannt', style: 'e-badge-secondary' },
  [Status.OPEN]: { text: 'Offen', style: 'e-badge-warning' },
  [Status.IN_PROGRESS]: { text: 'In Arbeit', style: 'e-badge-info' },
  [Status.CLOSED]: { text: 'Erledigt', style: 'e-badge-success' },
};

@Component({
  selector: 'd2-tickets',
  imports: [GridModule],
  providers: [SortService],
  template: `<ejs-grid [dataSource]="rows()" [allowSorting]="true" [allowSelection]="false" [allowTextWrap]="true">
    <e-columns>
      <e-column field="number" headerText="Nummer" width="90" />
      <e-column field="subject" headerText="Betreff" />
      <e-column field="status" headerText="Status" width="95">
        <ng-template #template let-row>
          <span class="e-badge" [class]="row.style">{{ row.status }}</span>
        </ng-template>
      </e-column>
      <e-column field="openedAt" headerText="Eröffnet" width="110" type="date" format="dd.MM.yyyy" />
    </e-columns>
  </ejs-grid>`,
})
export class TicketsSection extends SectionComponent<Tickets> {
  protected readonly rows = computed(() =>
    this.data().tickets.map(({ number, subject, status, openedAt }) => {
      // Ein neuerer Status, den dieses Frontend nicht kennt, erscheint als «Unbekannt».
      const { text, style } = STATUS[status] ?? STATUS[Status.UNSPECIFIED];
      return { number, subject, status: text, style, openedAt: openedAt ? timestampDate(openedAt) : null };
    }),
  );
}
