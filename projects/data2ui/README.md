# @rhein/syncfusion-data2ui

The backend can request a Syncfusion control by name and send typed data with it. Angular renders the controls your app approves and sends edited values back over gRPC-Web. The package also supports seven optional presets for existing case views.

[Requesting controls](guides/controls.md) lists all 53 requests and variants, including inputs, dropdowns, calendars, grids, charts and schedules. You can add local renderers using the same protocol.

## Install

The package comes as the file `rhein-syncfusion-data2ui-0.6.0.tgz`.

```bash
npm install ./rhein-syncfusion-data2ui-0.6.0.tgz
```

- If your web app lacks a package listed under "Requirements", install it too.
- The package includes its component CSS. Load your app’s Syncfusion theme for the widgets you use.

## Upgrading from 0.5

Version 0.6 adds an optional `grpcEndpoint` input to `<data2ui-case-panel>`. Existing `provideData2ui({ baseUrl })` and ngx-grpc settings continue to work. The Protobuf contract and peer requirements are unchanged.

## Upgrading from 0.4

The default save behavior has changed. Ratings, switches, dates and other single choices save when the user commits a value. Text and multi-select edits still wait for **Send**. In the feedback preset, changing the rating keeps unsubmitted comments private.

Set `autoSave: false` on a local registration to require confirmation, for example `Rating: { ...basicControls.Rating, autoSave: false }`. See [When values are saved](guides/controls.md#when-values-are-saved) for the defaults. The Protobuf contract and peer requirements are unchanged.

## Upgrading from 0.3

Version 0.4 adds `Section.control` and `SubmitInputRequest.control`. Existing fields keep their original numbers. Regenerate backend code from the included proto and register the controls you need before sending the new sections. Older clients skip unknown sections. If you list `design.sections` explicitly, add `'control'`. Update exhaustive switches on `Kind` or `OperatorInput` and custom translations that implement the full `Data2uiTexts` interface.

## Upgrading from 0.2

Version 0.3 displays measurements and tickets in HTML tables by default. To keep the earlier chart or sortable grid, install and register the corresponding [optional control](guides/getting-started.md#optional-chart-and-grid). Each loads on demand. Existing panel inputs and the gRPC-Web contract still work.

## Request a component

This example uses `@syncfusion/ej2-angular-calendars@32.2.7`. The backend sends this section in `WatchCase`.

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

Register the permitted name on the page with `providers: [renderers]`. A page can use `calendarControls.Calendar` for the same request to show an inline calendar. The backend receives the edited date with the original name.

```ts
import { calendarControls } from '@rhein/syncfusion-data2ui/calendars';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';

export const renderers = provideData2ui({
  controls: { DatePicker: calendarControls.DatePicker },
});
```

The app allows no named requests by default. The [control guide](guides/controls.md) covers the full registration list, typed values and the response.

## Connect a panel

Set the gRPC-Web endpoint on the panel alongside the case ID and the signed-in person's token.

```ts
import { Component, inject, input } from '@angular/core';
import { Data2uiCasePanel } from '@rhein/syncfusion-data2ui';
// Stands in for the service of your web app that signs people in. Its `token` is a signal.
import { AuthService } from './auth.service';

@Component({
  selector: 'app-case-page',
  imports: [Data2uiCasePanel],
  // The div defines the space. What does not fit scrolls inside the panel.
  template: `
    <div style="width: 520px; height: 560px">
      <data2ui-case-panel [caseId]="caseId()" grpcEndpoint="grpc.example.com" [accessToken]="token()" />
    </div>
  `,
})
export class CasePage {
  /** The case ID of the incident. */
  readonly caseId = input.required<string>();
  protected readonly token = inject(AuthService).token;
}
```

- The panel connects, stays up to date and reconnects after an interruption.
- A bare domain uses HTTPS. Use `grpcEndpoint="localhost:5090"` for local HTTP, an explicit URL with a port or path, or `[grpcEndpoint]="backend()"` to change servers at runtime. The same endpoint receives both watches and edits.
- Choose a trusted destination. The panel sends its bearer token and context there. See [endpoint formats and CORS](guides/getting-started.md#choose-a-grpc-web-endpoint).
- Without this input the panel uses `provideData2ui({ baseUrl: 'https://grpc.example.com' })` from `@rhein/syncfusion-data2ui/config` if configured, then the ngx-grpc host, then the web app's origin.
- Add the page with the panel to the routes with `loadComponent` to load it when needed.
- [Getting started](guides/getting-started.md) has the steps in detail, sign-in with `inject` and a checklist.

## Sign-in

The panel sends the token with every call as `Authorization: Bearer <token>`. You can set it in two places:

| Place                                     | Value                                                          | When it applies                                                                                          |
| ----------------------------------------- | -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `[accessToken]` on `<data2ui-case-panel>` | the token, or `null` to send none                              | whenever it is set. It takes precedence over `provideData2ui`.                                           |
| `accessToken` in `provideData2ui`         | a function that returns the token or `null`, also as a promise | when `[accessToken]` is not set on the component. The package asks the function again before every call. |

- If you set neither, the package sends no token.
- The value may start with `Bearer `. The package does not send the word twice.
- When the token on the component changes, the panel reconnects with the new one at once. The current state stays on screen.
- After "Your session has expired. Please sign in again." the panel keeps trying. A new token on the component reconnects it at once.
- After "You do not have permission to see this case." or "The assistant cannot show anything for this case.", update the component's token, case ID or context to start another connection. The function in `provideData2ui` is called once the next request starts.
- `<data2ui-case-view>` has no token, because it makes no calls.

## Host notifications

Bind `(data2uiError)` on the panel or view for typed, serializable save errors. The panel also reports visible connection problems. See [Handle errors in the host](guides/getting-started.md#handle-errors-in-the-host).

## Context from the web app

Bind `[context]` on `<data2ui-case-panel>` to send optional application data such as the selected item or current route. `createData2uiContext` packs a message from your own Protobuf schema for both `WatchCase` and `SubmitInput`. Your web app owns the selection and navigation. See [Send context from the web app](guides/getting-started.md#send-context-from-the-web-app).

## Language

The texts that the package shows to the operator are English by default. The package also contains them in German. You choose them in `provideData2ui`:

```ts
import type { ApplicationConfig } from '@angular/core';
import { GERMAN, provideData2ui } from '@rhein/syncfusion-data2ui/config';

export const appConfig: ApplicationConfig = {
  providers: [provideData2ui({ texts: GERMAN, locale: 'de-CH' })],
};
```

- Put `texts` and `locale` into the same call as `baseUrl`.
- `texts` also takes your own texts. Missing ones stay English. The type `Data2uiTexts` lists all of them.
- `locale` is the language tag for dates and times. Without it, the browser decides.
- The date in the ticket table follows the culture that your web app has set in Syncfusion.
- The content of a case comes from the backend. The package does not translate it.

## What the web app controls

| Topic   | What applies                                                                                                                                                                                                          | Guide                                   |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| Size    | The panel fills its `div`. Its content never changes its size. With `[sizes]` and `locked` you define what the assistant and the operator may change. With `[(size)]` you read and set the size yourself.             | [Controlling the size](guides/size.md)  |
| Limits  | `limits` restricts rate and volume per panel: redraws, inputs, size changes, sections, entries, characters and bytes per message.                                                                                     | [Limits and crashes](guides/limits.md)  |
| Crashes | If a section crashes while it is drawn, a message takes its place. The other sections and the page keep running. Data2UI reports the crash to your `ErrorHandler`.                                                    | [Limits and crashes](guides/limits.md)  |
| Design  | Your Syncfusion theme applies in the panel, except in the chart. With CSS variables (`--d2-…`), your own CSS and `design` you change spacing, titles, order and components. With `design.chart` you change the chart. | [Changing the design](guides/design.md) |

You set `controls`, `limits`, `design`, `texts` and `locale` in `provideData2ui`. In `app.config.ts` they apply to the whole app, in the `providers` of a component only to that place.

## What is in the package

After installation, the package is in `node_modules/@rhein/syncfusion-data2ui`. The demo and the example backend in Python are in the repository, not in the package.

| Path inside                            | Content                                                                                                                                                                                                                                                                                                 |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `README.md`                            | this overview                                                                                                                                                                                                                                                                                           |
| `guides/`                              | [Getting started](guides/getting-started.md), [Requesting controls](guides/controls.md), [Controlling the size](guides/size.md), [Limits and crashes](guides/limits.md), [Changing the design](guides/design.md), [Building the backend](guides/backend.md), [Adding a data type](guides/data-types.md) |
| `proto/rhein/data2ui/v1/data2ui.proto` | the contract between the web UI and the backend. Whoever builds the backend generates their code from this file.                                                                                                                                                                                        |
| `fesm2022/`, `types/`                  | code and types of the public entry points                                                                                                                                                                                                                                                               |

These are the main entry points. The [control catalog](guides/controls.md#control-catalog) lists every family and its optional Syncfusion module.

| Import from                          | Contains                                                                                                                                                                          | For                                        |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `@rhein/syncfusion-data2ui`          | `Data2uiCasePanel` fetches the data itself over gRPC-Web. `Data2uiCaseView` shows data that you get in another way. Also `Data2uiErrorEvent`, context helpers and contract types. | the page with the panel                    |
| `@rhein/syncfusion-data2ui/config`   | `provideData2ui`, `DEFAULT_LIMITS`, the texts `ENGLISH` and `GERMAN`, and the types of the settings.                                                                              | settings, also on the start page           |
| `@rhein/syncfusion-data2ui/section`  | `SectionComponent`, `SEND_INPUT`, the errors `InputFailedError` and `TooManyInputsError`, and helpers                                                                             | your own components for a data type        |
| `@rhein/syncfusion-data2ui/examples` | `EXAMPLES`, `exampleView`                                                                                                                                                         | example data for each data type, for tests |
| `@rhein/syncfusion-data2ui/controls` | `basicControls`, `displayControls`                                                                                                                                                | inputs, buttons and simple displays        |
| `@rhein/syncfusion-data2ui/charts`   | `MeasurementsChartSection`, `chartControls`                                                                                                                                       | optional Syncfusion measurement chart      |
| `@rhein/syncfusion-data2ui/grids`    | `TicketsGridSection`, `gridControls`                                                                                                                                              | optional sortable Syncfusion ticket grid   |

## Requirements

The web app needs these packages. The package lists them as peer dependencies.

| Package                                                           | Version                       |
| ----------------------------------------------------------------- | ----------------------------- |
| `@angular/core`, `@angular/common`                                | `~21.2.5 \|\| ^22.0.0`        |
| `@syncfusion/ej2-angular-buttons`, `-inputs`                      | `~32.2.7`                     |
| `@syncfusion/ej2-angular-notifications`                           | `~32.2.3`                     |
| `@bufbuild/protobuf`                                              | `^2.17.0`                     |
| `@ngx-grpc/common`, `@ngx-grpc/core`, `@ngx-grpc/grpc-web-client` | `3.1.2`                       |
| `grpc-web`, `google-protobuf`, `rxjs`                             | `^1.5.0`, `^3.21.4`, `^7.8.0` |

- The package ships no Syncfusion theme, no Syncfusion culture and no license key. What the web app has set up for these applies. [Getting started](guides/getting-started.md) lists the styles that the theme must contain.

## Transport

The panel speaks gRPC-Web. Each visible panel keeps one connection to the backend open. Over HTTP/1.1, a browser keeps at most six connections per host open, and each input briefly needs another one. So make sure that one of these is true:

- The path from the backend to the browser uses HTTP/2 all the way.
- The backend has its own host name, and `grpcEndpoint` or `baseUrl` points to it. The limit of five visible panels remains, but the streams no longer hold up the other requests of the web app.

A tab in the background releases its connection after 30 seconds. It reconnects as soon as it is visible again. [Getting started](guides/getting-started.md) and [Building the backend](guides/backend.md) describe proxy and CORS.
