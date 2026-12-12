import { controlGroup } from '@rhein/syncfusion-data2ui';

export const dropdownControls = controlGroup(
  {
    DropDownList: 'selectedId',
    ComboBox: 'selectedId',
    AutoComplete: 'text',
    Mention: 'text',
    MultiSelect: 'selection',
    ListBox: 'selection',
    DropDownTree: 'selectedId',
  },
  () => import('./dropdown-control').then((m) => m.DropdownControl),
  { autoSave: ['DropDownList', 'ComboBox', 'DropDownTree'] },
);
