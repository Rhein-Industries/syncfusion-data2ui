// Settings that Syncfusion needs once: British dates and numbers, and no telemetry.
// Your web app already has its own. The package itself sets none of this.
import { Telemetry, loadCldr, setCulture } from '@syncfusion/ej2-base';
import calendar from '@syncfusion/ej2-cldr-data/main/en-GB/ca-gregorian.json';
import numbers from '@syncfusion/ej2-cldr-data/main/en-GB/numbers.json';
import timeZones from '@syncfusion/ej2-cldr-data/main/en-GB/timeZoneNames.json';
import numberingSystems from '@syncfusion/ej2-cldr-data/supplemental/numberingSystems.json';
import weekData from '@syncfusion/ej2-cldr-data/supplemental/weekData.json';

// In development mode, Syncfusion would otherwise report the components in use to an Azure service.
Telemetry.disable();

loadCldr(numberingSystems, weekData, calendar, numbers, timeZones);
setCulture('en-GB');
