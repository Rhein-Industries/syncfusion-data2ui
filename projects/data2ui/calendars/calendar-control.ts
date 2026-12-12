import { Component, computed } from '@angular/core';
import { ControlComponent } from '@rhein/syncfusion-data2ui';
import {
  CalendarModule,
  DatePickerModule,
  DateRangePickerModule,
  DateTimePickerModule,
  TimePickerModule,
} from '@syncfusion/ej2-angular-calendars';

// Use local fields throughout. A date-only value must never move a day when converted to UTC.
const two = (n: number) => String(n).padStart(2, '0');
const datePart = (d: Date) =>
  [String(d.getFullYear()).padStart(4, '0'), two(d.getMonth() + 1), two(d.getDate())].join('-');
const timePart = (d: Date) => two(d.getHours()) + ':' + two(d.getMinutes());
const localDate = (date: string) => new Date(date + 'T00:00:00');
const usable = (d: unknown): d is Date => d instanceof Date && Number.isFinite(d.getTime());

@Component({
  selector: 'd2-calendar-control',
  imports: [CalendarModule, DatePickerModule, DateRangePickerModule, DateTimePickerModule, TimePickerModule],
  template: `
    @switch (variant()) {
      @case ('DatePicker') {
        <ejs-datepicker
          [value]="day()"
          [enabled]="!disabled()"
          [htmlAttributes]="label()"
          format="yyyy-MM-dd"
          (change)="$event.isInteracted && update($event.value)"
        />
      }
      @case ('Calendar') {
        <ejs-calendar
          [value]="day()"
          [enabled]="!disabled()"
          [attr.aria-label]="control().label"
          (change)="$event.isInteracted && update($event.value)"
        />
      }
      @case ('TimePicker') {
        <ejs-timepicker
          [value]="time()"
          [enabled]="!disabled()"
          [htmlAttributes]="label()"
          format="HH:mm"
          (change)="$event.isInteracted && update($event.value)"
        />
      }
      @case ('DateTimePicker') {
        <ejs-datetimepicker
          [value]="instant()"
          [enabled]="!disabled()"
          [htmlAttributes]="label()"
          format="yyyy-MM-dd HH:mm"
          (change)="$event.isInteracted && update($event.value)"
        />
      }
      @case ('DateRangePicker') {
        <ejs-daterangepicker
          [startDate]="range().start"
          [endDate]="range().end"
          format="yyyy-MM-dd"
          [htmlAttributes]="label()"
          [enabled]="!disabled()"
          (change)="$event.isInteracted && updateRange($event.startDate, $event.endDate)"
        />
      }
    }
  `,
})
export class CalendarControl extends ControlComponent {
  protected readonly label = computed(() => ({ 'aria-label': this.control().label }));
  protected readonly day = computed(() => localDate(this.read('date')));
  protected readonly time = computed(() => new Date('2000-01-01T' + this.read('time')));
  protected readonly instant = computed(() => new Date(this.read('dateTime')));
  protected readonly range = computed(() => {
    const value = this.read('dateRange');
    return { start: localDate(value.start), end: localDate(value.end) };
  });

  protected update(value: Date | null | undefined) {
    if (value === undefined) return;
    if (!usable(value)) return this.edit()(null);
    switch (this.variant()) {
      case 'TimePicker':
        return this.edit()({ case: 'time', value: timePart(value) });
      case 'DateTimePicker':
        return this.edit()({ case: 'dateTime', value: datePart(value) + 'T' + timePart(value) });
      default:
        return this.edit()({ case: 'date', value: datePart(value) });
    }
  }

  protected updateRange(start?: Date | null, end?: Date | null) {
    if (start === undefined && end === undefined) return;
    this.edit()(
      usable(start) && usable(end)
        ? { case: 'dateRange', value: { start: datePart(start), end: datePart(end) } }
        : null,
    );
  }
}
