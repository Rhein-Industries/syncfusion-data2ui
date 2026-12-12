import type { ControlRegistry } from '@rhein/syncfusion-data2ui';
import { calendarControls } from '@rhein/syncfusion-data2ui/calendars';
import { basicControls, displayControls } from '@rhein/syncfusion-data2ui/controls';
import { dropdownControls } from '@rhein/syncfusion-data2ui/dropdowns';
import { chartControls } from '@rhein/syncfusion-data2ui/charts';
import { gridControls } from '@rhein/syncfusion-data2ui/grids';
import { navigationControls } from '@rhein/syncfusion-data2ui/navigation';
import { splitButtonControls } from '@rhein/syncfusion-data2ui/splitbuttons';
import { popupControls } from '@rhein/syncfusion-data2ui/popups';
import { scheduleControls } from '@rhein/syncfusion-data2ui/schedule';

// The application chooses which renderers to make available. Each group loads on demand.
export const catalog: Record<string, ControlRegistry> = {
  'Dates and times': calendarControls,
  'Buttons and inputs': basicControls,
  'Dropdowns and lists': dropdownControls,
  Charts: chartControls,
  'Data grid': gridControls,
  Navigation: navigationControls,
  'Split buttons': splitButtonControls,
  Popups: popupControls,
  Schedule: scheduleControls,
  'Messages and cards': displayControls,
};

// Only the demo opts in to every group. An app can list individual names instead.
export const demoControls: ControlRegistry = Object.assign({}, ...Object.values(catalog));
