import { controlGroup } from '@rhein/syncfusion-data2ui';

export const basicControls = controlGroup(
  {
    TextBox: 'text',
    MaskedTextBox: 'text',
    TextArea: 'text',
    NumericTextBox: 'number',
    Slider: 'number',
    Rating: 'number',
    ColorPicker: 'text',
    CheckBox: 'checked',
    Switch: 'checked',
    Button: 'checked',
    Fab: 'checked',
    SpeedDial: 'selectedId',
    RadioButton: 'selectedId',
    ChipList: 'selectedId',
  },
  () => import('./basic-control').then((m) => m.BasicControl),
  {
    autoSave: [
      'Rating',
      'Slider',
      'ColorPicker',
      'CheckBox',
      'Switch',
      'Button',
      'Fab',
      'SpeedDial',
      'RadioButton',
      'ChipList',
    ],
  },
);

export const displayControls = controlGroup(
  { Message: 'text', Badge: 'text', Card: 'text', Toast: 'text', Skeleton: 'text' },
  () => import('./display-control').then((m) => m.DisplayControl),
  false,
);
