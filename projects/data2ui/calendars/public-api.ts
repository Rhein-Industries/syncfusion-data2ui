import { controlGroup } from '@rhein/syncfusion-data2ui';

export const calendarControls = controlGroup(
  {
    DatePicker: 'date',
    Calendar: 'date',
    TimePicker: 'time',
    DateTimePicker: 'dateTime',
    DateRangePicker: 'dateRange',
  },
  () => import('./calendar-control').then((m) => m.CalendarControl),
  { autoSave: true },
);
