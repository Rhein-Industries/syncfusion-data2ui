import { controlGroup } from '@rhein/syncfusion-data2ui';

export const popupControls = controlGroup(
  { Dialog: 'text', Tooltip: 'text' },
  () => import('./popup-control').then((m) => m.PopupControl),
  false,
);
