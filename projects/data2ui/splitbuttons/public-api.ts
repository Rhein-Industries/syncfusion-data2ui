import { controlGroup } from '@rhein/syncfusion-data2ui';

export const splitButtonControls = controlGroup(
  { DropDownButton: 'selectedId', SplitButton: 'selectedId' },
  () => import('./splitbutton-control').then((m) => m.SplitButtonControl),
  { autoSave: true },
);
