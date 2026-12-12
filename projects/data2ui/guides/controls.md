# Requesting controls

The backend names a component and supplies its data. Angular looks up that name in the app's `controls` list. Each entry points to a local renderer that accepts one kind of data. The app chooses the theme, behavior and allowed substitutions.

## Request a date picker

Send a section in `WatchCaseResponse.view.sections`. This guide shows the Protobuf JSON representation of the messages. The panel uses the same gRPC-Web connection for controls and presets.

```json
{
  "id": "due",
  "control": {
    "component": "DatePicker",
    "label": "Due date",
    "data": { "date": "2026-12-18" },
    "editable": true
  }
}
```

The `id` identifies this field in the case. Another date picker in the same view needs a different ID. Keep the ID when the value changes. Use a new one when you change the meaning, options or component of a field. You can put several controls in a view in any order and mix them with presets.

The app needs the Syncfusion calendar module and the styles for the control. If it already uses the matching version, keep it. Otherwise install it with `npm install --save-exact @syncfusion/ej2-angular-calendars@32.2.7`.

```ts
import { calendarControls } from '@rhein/syncfusion-data2ui/calendars';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';

export const renderers = provideData2ui({
  controls: { DatePicker: calendarControls.DatePicker },
});
```

Add `providers: [renderers]` to the Angular component that contains the panel or view. If it already calls `provideData2ui`, put `controls` in that call. The registration above allows just `DatePicker`. Choose one of these mappings to change how the same request appears.

| App configuration                                       | Result for the same backend request                                              |
| ------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `controls: { DatePicker: calendarControls.DatePicker }` | A date input with a popup calendar                                               |
| `controls: { DatePicker: calendarControls.Calendar }`   | An inline calendar                                                               |
| `controls: {}`                                          | An unavailable message for this section. No renderer loads and no input is sent. |

Names are exact and case-sensitive. With no registration, the app accepts no named requests. A child provider inherits the outer list until it supplies its own. Its list then replaces the whole outer list. A signal or function returning a `ControlRegistry` can change the list while the panel is open. If you set `design.sections`, include `'control'` there.

## Save a value

The backend must set `editable: true` and the local renderer must support edits. Choosing a date saves it immediately by default. Both calendar mappings above produce the same `SubmitInputRequest`.

```json
{
  "caseId": "review-12",
  "sectionId": "due",
  "control": {
    "component": "DatePicker",
    "data": { "date": "2026-12-21" }
  }
}
```

The original request name identifies the field type on the server. The local substitute stays in the app. If the panel has [application context](getting-started.md#send-context-from-the-web-app), that also travels with the request. With `Data2uiCaseView` your `send` callback receives the section ID and the typed `control` input.

On the server, authorize the user and match the case, section and original component against the current definition. Check edit permission, the data variant, allowed IDs and bounds before saving. Repeating a save must have the same effect. Return success after saving, then stream the whole updated view. See [Building the backend](backend.md) for errors and retries. The example uses `samples/controls.py`, `control_validation.py` and `store.py` under `backend/src/data2ui_backend`.

## When values are saved

The Angular registration controls when an edit becomes a request. Both modes use the same validation, rate limits and `SubmitInput` message. Read-only fields never submit. Loading data, rendering a substitute or receiving an update from the server sends nothing.

| Default behavior                                           | Controls                                                                                                                                                             |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Save a completed selection or toggle                       | `Rating`, `CheckBox`, `Switch`, `Button`, `Fab`, `SpeedDial`, `RadioButton`, `ChipList`, `DropDownList`, `ComboBox`, `DropDownTree`, `DropDownButton`, `SplitButton` |
| Save a committed date, time, range or color                | `DatePicker`, `Calendar`, `TimePicker`, `DateTimePicker`, `DateRangePicker`, `ColorPicker`                                                                           |
| Preview as you drag and save on release or keyboard commit | `Slider`                                                                                                                                                             |
| Keep a draft until **Send**                                | `TextBox`, `TextArea`, `MaskedTextBox`, `NumericTextBox`, `AutoComplete`, `Mention`, `MultiSelect`, `ListBox`                                                        |

Tap a star to choose a rating. On a touchscreen, sliding across the stars previews a value until you lift your finger. Scrolling vertically or cancelling the swipe leaves the rating unchanged. This also applies to the feedback preset.

To require confirmation for a rating, change only the local registration. The same setting works on a substitute. For example, `DatePicker: { ...calendarControls.Calendar, autoSave: false }` uses a calendar with a **Send** button.

```ts
import { basicControls } from '@rhein/syncfusion-data2ui/controls';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';

export const renderers = provideData2ui({
  controls: {
    Rating: { ...basicControls.Rating, autoSave: false },
    Switch: basicControls.Switch,
  },
});
```

A failed automatic save keeps the edit and offers **Try again**. The panel never retries on its own. In the separate feedback preset, choosing stars submits only the new rating and the previously saved comment. Send a draft comment explicitly after choosing a rating.

## Control catalog

Import a group from the indicated path under `@rhein/syncfusion-data2ui`. Register entries individually or spread a group, for example `controls: { ...basicControls, ...calendarControls }`. Each group loads its Syncfusion renderer on demand. The names below are the 53 supported requests, including chart variants and CSS components. Other Syncfusion widgets can use a local renderer.

| Path and group                          | Requested component                                                                                   | Field in `data` | Can submit |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------- | --------------- | ---------- |
| `/controls` · `basicControls`           | `TextBox`, `TextArea`, `MaskedTextBox`, `ColorPicker`                                                 | `text`          | Yes        |
| `/controls` · `basicControls`           | `NumericTextBox`, `Slider`, `Rating`                                                                  | `number`        | Yes        |
| `/controls` · `basicControls`           | `CheckBox`, `Switch`, `Button`, `Fab`                                                                 | `checked`       | Yes        |
| `/controls` · `basicControls`           | `RadioButton`, `ChipList`, `SpeedDial`                                                                | `selectedId`    | Yes        |
| `/controls` · `displayControls`         | `Message`, `Badge`, `Card`, `Toast`, `Skeleton`                                                       | `text`          | No         |
| `/calendars` · `calendarControls`       | `DatePicker`, `Calendar`                                                                              | `date`          | Yes        |
| `/calendars` · `calendarControls`       | `TimePicker`                                                                                          | `time`          | Yes        |
| `/calendars` · `calendarControls`       | `DateTimePicker`                                                                                      | `dateTime`      | Yes        |
| `/calendars` · `calendarControls`       | `DateRangePicker`                                                                                     | `dateRange`     | Yes        |
| `/dropdowns` · `dropdownControls`       | `DropDownList`, `ComboBox`, `DropDownTree`                                                            | `selectedId`    | Yes        |
| `/dropdowns` · `dropdownControls`       | `AutoComplete`, `Mention`                                                                             | `text`          | Yes        |
| `/dropdowns` · `dropdownControls`       | `MultiSelect`, `ListBox`                                                                              | `selection`     | Yes        |
| `/splitbuttons` · `splitButtonControls` | `DropDownButton`, `SplitButton`                                                                       | `selectedId`    | Yes        |
| `/navigation` · `navigationControls`    | `Accordion`, `Tab`, `TreeView`, `Breadcrumb`, `Toolbar`, `Stepper`, `Menu`, `ContextMenu`, `Carousel` | `selectedId`    | No         |
| `/navigation` · `navigationControls`    | `AppBar`                                                                                              | `text`          | No         |
| `/popups` · `popupControls`             | `Dialog`, `Tooltip`                                                                                   | `text`          | No         |
| `/grids` · `gridControls`               | `Grid`                                                                                                | `table`         | No         |
| `/charts` · `chartControls`             | `Chart` (line), `ColumnChart`, `BarChart`, `AreaChart`, `PieChart`, `DoughnutChart`                   | `series`        | No         |
| `/schedule` · `scheduleControls`        | `Schedule`                                                                                            | `events`        | No         |

The `/controls` groups use the package's required peers. Optional groups use `@syncfusion/ej2-angular-` followed by `calendars`, `dropdowns`, `splitbuttons`, `navigations`, `popups`, `grids`, `charts` or `schedule`. The demo pins 32.2.7 for these modules except `schedule`, which uses 32.2.3. A host loading individual theme files should include the matching styles for each registered control. See `src/syncfusion.css` and `src/control-theme.css` in the repository.

## Data shapes

Every request has a nonempty `component` and `label`. Use exactly one field of `ControlData.value`. Plain text stays text. The contract has no fields for HTML, templates, event handlers, URLs to load or arbitrary Syncfusion properties.

- `text` is a string. `ColorPicker` uses `#RRGGBB`. `AutoComplete` offers the option labels as suggestions and accepts free text. `Mention` offers names after `@`. `Toast` and `Dialog` open on a user click.
- `MaskedTextBox` accepts digits. Put `mask` beside `data` and use `0` for each required digit. A mask can include spaces, parentheses and hyphens, up to 64 characters. For `"mask": "000-000"` send `"data": { "text": "009865" }` to preserve leading zeros.
- `checked` is a boolean. `Button` and `Fab` act as toggles. `Badge` and `Card` use Syncfusion styles.
- `number` is finite. The optional `min`, `max` and positive `step` go beside `data`. Steps start at `min` or zero. `Slider` defaults to 0 through 100 in steps of 1. `Rating` uses whole stars, with a default maximum of 5 and a limit of 20.
- Dates use `YYYY-MM-DD` from 1900 through 2099. Times use `HH:mm` and local date-times use `YYYY-MM-DDTHH:mm`. A range is `{ "dateRange": { "start": "2026-12-14", "end": "2026-12-18" } }`. The end may equal the start.
- `selectedId` names one option. `selection` holds a list of distinct IDs, for example `{ "selection": { "ids": ["draft", "review"] } }`. For a tree, list parents before children and set `parentId` on each child. Navigation controls use the selected ID for the initial view. Browsing them is local.
- The panel checks the full value, lists and text against the [configured limits](limits.md) before loading a renderer. A mismatch leaves that section unavailable for editing. A failed save keeps the draft for retry and emits `data2uiError`.

For a dropdown, send options alongside the selected ID. The backend receives just the selected ID in `data` when the operator saves.

```json
{
  "id": "stage",
  "control": {
    "component": "DropDownList",
    "label": "Stage",
    "options": [
      { "id": "draft", "label": "Draft" },
      { "id": "review", "label": "Review", "description": "Check the proposal" }
    ],
    "data": { "selectedId": "review" },
    "editable": true
  }
}
```

For a grid, chart or schedule, each control below can be used as the `control` field in a separate section. Table rows have one text cell per column. Chart values are finite numbers. Schedule events use absolute Protobuf timestamps and end after they start.

```json
[
  {
    "component": "Grid",
    "label": "Review list",
    "data": { "table": { "columns": ["Team", "Stage"], "rows": [{ "cells": ["Design", "Ready"] }] } }
  },
  {
    "component": "ColumnChart",
    "label": "Items by stage",
    "data": {
      "series": {
        "points": [
          { "label": "Draft", "value": 7 },
          { "label": "Ready", "value": 9 }
        ]
      }
    }
  },
  {
    "component": "Schedule",
    "label": "Upcoming events",
    "data": {
      "events": {
        "items": [{ "label": "Review", "start": "2026-12-18T09:30:00Z", "end": "2026-12-18T10:15:00Z" }]
      }
    }
  }
]
```

## Add a local renderer

Use an existing data shape to add another Syncfusion component or apply an app-specific policy without changing the proto. For example, the app can show a read-only date using its own Angular component. Save this as `local-date.ts`.

```ts
import { Component } from '@angular/core';
import { ControlComponent } from '@rhein/syncfusion-data2ui';

@Component({
  selector: 'app-local-date',
  template: `<time [attr.datetime]="read('date')">{{ read('date') }}</time>`,
})
export class LocalDate extends ControlComponent {}
```

Register it with the page provider. The name on the left is the backend's original request. The local renderer below accepts a date and has no edit permission.

```ts
import { controlGroup } from '@rhein/syncfusion-data2ui';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';

const local = controlGroup({ LocalDate: 'date' }, () => import('./local-date').then((m) => m.LocalDate));

export const renderers = provideData2ui({ controls: { DatePicker: local.LocalDate } });
```

For a local renderer that needs **Send**, pass `true` as the third argument to `controlGroup`. For automatic saving, pass `{ autoSave: true }` or list specific names such as `{ autoSave: ['LocalDate'] }`. The other names in that group use **Send**. Respect `disabled()` and call `this.edit()({ case: 'date', value: '2026-12-21' })` for a user edit or `this.edit()(null)` for an incomplete value. Each valid, changed value in automatic mode triggers a save, so call `edit()` only when the user completes the choice. The panel handles validation and errors. Use [Adding a data type](data-types.md) when a new shape needs its own Protobuf definition.

## Combine controls in a sidebar

In `/samples/sidebar` the backend sends one case with eight sections for stage, due date, completion, team, priority, reminders, project name and notes. The same `Section.control` shape works for each field. The demo app puts one `<data2ui-case-panel>` in a collapsible `<aside>`. Its project summary reads the same stream through an ngx-grpc interceptor, so unsent edits stay in the sidebar.

Use **More fields** or scroll inside the panel. Choose a star to save the priority immediately. Only the project name and notes wait for **Send**. Type a note, press Escape and reopen **Details**. The sidebar keeps the unsent text and scroll position. Choose **Send** beside Notes to update the overview. On small screens, collapse the sidebar to see the saved state.

The backend definition is in `backend/src/data2ui_backend/samples/sidebar.py`. The Angular example is in `src/app/samples/sidebar.ts` and `sidebar.css`. For sizing and focus behavior, see [Collapsible sidebar](size.md#collapsible-sidebar).

## Try the live example

Run `npm run dev` and open `/samples/controls`. Choose **DatePicker** under **Backend request**, then **Use Calendar instead** under **Angular app**. Pick another day to save it. Choose **Require Send** to see what happens when the host requires confirmation. Compare the incoming `WatchCase` data and outgoing `SubmitInput` message. **Confirmed by the backend** appears when the stream contains the submitted value. Choose **Block this component** to see the fallback.
