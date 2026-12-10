# @rhein/syncfusion-data2ui

`@rhein/syncfusion-data2ui` is an Angular package for web apps with Angular and Syncfusion. It shows the assistant's assessment of a case: briefing, next steps and more data. The assistant delivers data. The package draws it with Syncfusion components and keeps it up to date over gRPC-Web.

## Install

The package comes as the file `rhein-syncfusion-data2ui-0.1.0.tgz`.

```bash
npm install ./rhein-syncfusion-data2ui-0.1.0.tgz
```

- If your web app lacks a package listed under "Requirements", install it too.
- You do not include a CSS file. The CSS of the package is inside its components.

## Shortest setup

Set the address of the backend in `app.config.ts`. Import only from `@rhein/syncfusion-data2ui/config` there.

```ts
import type { ApplicationConfig } from '@angular/core';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';

export const appConfig: ApplicationConfig = {
  providers: [provideData2ui({ baseUrl: 'https://data2ui.example.com' })],
};
```

Then put the panel into a `div` and give it the case ID and the token of the signed-in person.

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
      <data2ui-case-panel [caseId]="caseId()" [accessToken]="token()" />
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
- Without `baseUrl`, the package calls the host of the web app.
- Add the page with the panel to the routes with `loadComponent`. If the start page imports from `@rhein/syncfusion-data2ui`, the browser loads the Syncfusion code of the package at startup.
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
- After "You do not have permission to see this case." or "The assistant cannot show anything for this case." the panel does not retry by itself. It starts again when the token on the component changes. A new value from the function in `provideData2ui` does not start it again.
- `<data2ui-case-view>` has no token, because it makes no calls.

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
| Crashes | If a section crashes while it is drawn, a message takes its place. The other sections and the page keep running. Angular reports the crash to your `ErrorHandler`.                                                    | [Limits and crashes](guides/limits.md)  |
| Design  | Your Syncfusion theme applies in the panel, except in the chart. With CSS variables (`--d2-…`), your own CSS and `design` you change spacing, titles, order and components. With `design.chart` you change the chart. | [Changing the design](guides/design.md) |

You set `limits`, `design`, `texts` and `locale` in `provideData2ui`. In `app.config.ts` they apply to the whole app, in the `providers` of a component only to that place.

## What is in the package

After installation, the package is in `node_modules/@rhein/syncfusion-data2ui`. The demo and the example backend in Python are in the repository, not in the package.

| Path inside                            | Content                                                                                                                                                                                                                                                                  |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `README.md`                            | this overview                                                                                                                                                                                                                                                            |
| `guides/`                              | six guides: [Getting started](guides/getting-started.md), [Controlling the size](guides/size.md), [Limits and crashes](guides/limits.md), [Changing the design](guides/design.md), [Building the backend](guides/backend.md), [Adding a data type](guides/data-types.md) |
| `proto/rhein/data2ui/v1/data2ui.proto` | the contract between the web UI and the backend. Whoever builds the backend generates their code from this file.                                                                                                                                                         |
| `fesm2022/`, `types/`                  | code and types of the four entry points                                                                                                                                                                                                                                  |

You import from four entry points. Each place imports only from the one it needs. [Getting started](guides/getting-started.md) lists all exports.

| Import from                          | Contains                                                                                                                                                      | For                                        |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| `@rhein/syncfusion-data2ui`          | `Data2uiCasePanel` fetches the data itself over gRPC-Web. `Data2uiCaseView` shows data that you get in another way. Also types and schemas from the contract. | the page with the panel                    |
| `@rhein/syncfusion-data2ui/config`   | `provideData2ui`, `DEFAULT_LIMITS`, the texts `ENGLISH` and `GERMAN`, and the types of the settings. Contains no Syncfusion code.                             | settings, also on the start page           |
| `@rhein/syncfusion-data2ui/section`  | `SectionComponent`, `SEND_INPUT`, the errors `InputFailedError` and `TooManyInputsError`, and helpers                                                         | your own components for a data type        |
| `@rhein/syncfusion-data2ui/examples` | `EXAMPLES`, `exampleView`                                                                                                                                     | example data for each data type, for tests |

## Requirements

The web app needs these packages. The package lists them as peer dependencies.

| Package                                                                             | Version                       |
| ----------------------------------------------------------------------------------- | ----------------------------- |
| `@angular/core`, `@angular/common`                                                  | 22.3.0 or later, below 22.4.0 |
| `@syncfusion/ej2-angular-buttons`, `-charts`, `-grids`, `-inputs`, `-notifications` | ^35.2.12                      |
| `@bufbuild/protobuf`                                                                | ^2.17.0                       |
| `@connectrpc/connect`, `@connectrpc/connect-web`                                    | ^2.3.2                        |

- The range for Angular is narrow. The package catches crashes with `@boundary`. Angular marks the related type `ErrorDetails` as developer preview. It can change with a new Angular version. Angular 22.4 needs a new version of the package.
- The package ships no Syncfusion theme, no Syncfusion culture and no license key. What the web app has set up for these applies. [Getting started](guides/getting-started.md) lists the styles that the theme must contain.

## Transport

The panel speaks gRPC-Web. Each visible panel keeps one connection to the backend open. Over HTTP/1.1, a browser keeps at most six connections per host open, and each input briefly needs another one. So make sure that one of these is true:

- The path from the backend to the browser uses HTTP/2 all the way.
- The backend has its own host name, and `baseUrl` points to it. The limit of five visible panels remains, but the streams no longer hold up the other requests of the web app.

A tab in the background releases its connection after 30 seconds. It reconnects as soon as it is visible again. [Getting started](guides/getting-started.md) and [Building the backend](guides/backend.md) describe proxy and CORS.
