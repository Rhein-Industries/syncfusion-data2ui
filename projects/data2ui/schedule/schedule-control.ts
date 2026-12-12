import { Component, computed } from '@angular/core';
import { timestampDate } from '@bufbuild/protobuf/wkt';
import { ControlComponent, asHtml } from '@rhein/syncfusion-data2ui';
import { AgendaService, ScheduleModule } from '@syncfusion/ej2-angular-schedule';

@Component({
  selector: 'd2-schedule-control',
  imports: [ScheduleModule],
  providers: [AgendaService],
  template: `
    <ejs-schedule
      height="360px"
      currentView="Agenda"
      [views]="['Agenda']"
      [selectedDate]="first()"
      [eventSettings]="settings()"
      [readonly]="true"
      [showQuickInfo]="false"
      [allowDragAndDrop]="false"
      [allowResizing]="false"
    />
  `,
})
export class ScheduleControl extends ControlComponent {
  protected readonly settings = computed(() => ({
    dataSource: this.read('events').items.map((event, i) => ({
      Id: i + 1,
      Subject: asHtml(event.label),
      StartTime: timestampDate(event.start!),
      EndTime: timestampDate(event.end!),
    })),
  }));
  protected readonly first = computed(() => {
    const events = this.settings().dataSource;
    return events.length ? new Date(Math.min(...events.map((event) => event.StartTime.getTime()))) : new Date();
  });
}
