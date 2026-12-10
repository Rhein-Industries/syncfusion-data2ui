import { Pipe, type PipeTransform } from '@angular/core';
import { type Timestamp, timestampDate } from '@bufbuild/protobuf/wkt';

const format = new Intl.DateTimeFormat('de-CH', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

/** «10.12., 12:40» aus einem Protobuf-Zeitstempel. */
@Pipe({ name: 'd2Time' })
export class TimePipe implements PipeTransform {
  transform(timestamp: Timestamp | undefined): string {
    return timestamp ? format.format(timestampDate(timestamp)) : '';
  }
}
