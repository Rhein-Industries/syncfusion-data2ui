// Einmalige Einstellungen für Syncfusion: Schweizer Zahlen und Daten, deutsche Texte, keine Telemetrie.
// In der Web-App gibt es das schon; das Paket selbst stellt nichts davon ein.
import { L10n, Telemetry, loadCldr, setCulture } from '@syncfusion/ej2-base';
import calendar from '@syncfusion/ej2-cldr-data/main/de-CH/ca-gregorian.json';
import numbers from '@syncfusion/ej2-cldr-data/main/de-CH/numbers.json';
import timeZones from '@syncfusion/ej2-cldr-data/main/de-CH/timeZoneNames.json';
import numberingSystems from '@syncfusion/ej2-cldr-data/supplemental/numberingSystems.json';
import weekData from '@syncfusion/ej2-cldr-data/supplemental/weekData.json';
import texts from '@syncfusion/ej2-locale/src/de.json';

// Syncfusion meldet im Entwicklungsmodus sonst die verwendeten Komponenten an einen Azure-Dienst.
Telemetry.disable();

loadCldr(numberingSystems, weekData, calendar, numbers, timeZones);
// Syncfusion liefert die Texte nur für «de». Für die Schweiz gelten dieselben.
L10n.load({ 'de-CH': texts.de });
setCulture('de-CH');
