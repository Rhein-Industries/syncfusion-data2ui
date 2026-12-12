import { controlGroup } from '@rhein/syncfusion-data2ui';

export const navigationControls = controlGroup(
  {
    Accordion: 'selectedId',
    Tab: 'selectedId',
    TreeView: 'selectedId',
    Breadcrumb: 'selectedId',
    Toolbar: 'selectedId',
    Stepper: 'selectedId',
    Menu: 'selectedId',
    ContextMenu: 'selectedId',
    Carousel: 'selectedId',
    AppBar: 'text',
  },
  () => import('./navigation-control').then((m) => m.NavigationControl),
  false,
);
