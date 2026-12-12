import { MeasurementsChartSection } from '@rhein/syncfusion-data2ui/charts';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';
import { TicketsGridSection } from '@rhein/syncfusion-data2ui/grids';
import { demoControls } from '../samples/control-catalog';

// Register only on pages with panels. Each Syncfusion module loads when its section first appears.
export const demoRenderers = provideData2ui({
  controls: demoControls,
  design: { components: { measurements: MeasurementsChartSection, tickets: TicketsGridSection } },
});
