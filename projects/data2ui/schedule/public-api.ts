import { controlGroup } from '@rhein/syncfusion-data2ui';

export const scheduleControls = controlGroup(
  { Schedule: 'events' },
  () => import('./schedule-control').then((m) => m.ScheduleControl),
  false,
);
