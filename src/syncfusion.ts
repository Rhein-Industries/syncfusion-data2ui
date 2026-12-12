// Settings that Syncfusion needs once: British dates and numbers.
// Your web app already has its own. The package itself sets none of this.
import { L10n, loadCldr, setCulture } from '@syncfusion/ej2-base';
import calendar from '@syncfusion/ej2-cldr-data/main/en-GB/ca-gregorian.json';
import numbers from '@syncfusion/ej2-cldr-data/main/en-GB/numbers.json';
import timeZones from '@syncfusion/ej2-cldr-data/main/en-GB/timeZoneNames.json';
import numberingSystems from '@syncfusion/ej2-cldr-data/supplemental/numberingSystems.json';
import weekData from '@syncfusion/ej2-cldr-data/supplemental/weekData.json';

loadCldr(numberingSystems, weekData, calendar, numbers, timeZones);
L10n.load({ 'en-GB': { grid: { EmptyRecord: 'No tickets to display', SortDescription: 'Press Enter to sort' } } });
setCulture('en-GB');
