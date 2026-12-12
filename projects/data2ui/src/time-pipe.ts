import { Pipe, type PipeTransform, inject } from '@angular/core';
import { type Timestamp, timestampDate } from '@bufbuild/protobuf/wkt';
import { DATA2UI_CONFIG } from '@rhein/syncfusion-data2ui/config';

/** Day, month and time of a protobuf timestamp, for example "10/12, 12:40", in the configured locale. */
@Pipe({ name: 'd2Time' })
export class TimePipe implements PipeTransform {
  private readonly format = new Intl.DateTimeFormat(inject(DATA2UI_CONFIG).locale, {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  transform(timestamp: Timestamp | Date | null | undefined): string {
    return timestamp ? this.format.format(timestamp instanceof Date ? timestamp : timestampDate(timestamp)) : '';
  }
}
