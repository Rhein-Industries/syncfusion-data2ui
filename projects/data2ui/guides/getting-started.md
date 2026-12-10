# Getting started

`@rhein/syncfusion-data2ui` is an Angular package for web apps with Angular and Syncfusion. It shows the assistant's assessment of a case with Syncfusion components and keeps it up to date over gRPC-Web. This guide takes you from the tarball to a running panel.

## Requirements

Your web app needs these packages. The package lists them as peer dependencies.

| Package                                                                             | Version                       |
| ----------------------------------------------------------------------------------- | ----------------------------- |
| `@angular/core`, `@angular/common`                                                  | 22.3.0 or later, below 22.4.0 |
| `@syncfusion/ej2-angular-buttons`, `-charts`, `-grids`, `-inputs`, `-notifications` | ^35.2.12                      |
| `@bufbuild/protobuf`                                                                | ^2.17.0                       |
| `@connectrpc/connect`, `@connectrpc/connect-web`                                    | ^2.3.2                        |

The range for Angular is narrow. The package catches crashes with `@boundary`. Angular marks the related type `ErrorDetails` as developer preview. Angular 22.4 needs a new version of the package.

## Install

The package is the file `rhein-syncfusion-data2ui-0.1.0.tgz`. In the repository, `npm run build` creates it in the folder `dist`.

```bash
npm install ./rhein-syncfusion-data2ui-0.1.0.tgz
```

- If your web app lacks a package from the table above, install it as well.
- The CSS of the package is part of its components. You do not include a CSS file.
- The installed package also contains the contract (`proto/rhein/data2ui/v1/data2ui.proto`) and these guides (`guides`).

## Add the panel

Put `<data2ui-case-panel>` into a `div`. Give it the case ID of the incident and the token of the signed-in person.

```ts
import { Component, Injectable, inject, input, signal } from '@angular/core';
import { Data2uiCasePanel } from '@rhein/syncfusion-data2ui';

/** Stands in for the sign-in service of your web app. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly token = signal<string | null>(null);
}

@Component({
  selector: 'app-case-page',
  imports: [Data2uiCasePanel],
  template: `
    <div class="assistant">
      <data2ui-case-panel [caseId]="caseId()" [accessToken]="auth.token()" />
    </div>
  `,
  // The div sets the space. Whatever does not fit scrolls inside the panel.
  styles: `
    .assistant {
      width: 520px;
      height: 560px;
    }
  `,
})
export class CasePage {
  /** The case ID of the incident. Here it comes from the route. */
  readonly caseId = input.required<string>();
  protected readonly auth = inject(AuthService);
}
```

- `AuthService` is part of the example so that the example is complete. In your web app, it is in its own file.
- The panel connects, stays up to date and reconnects after an interruption.
- When `caseId` changes, the panel rebuilds everything for the new case.
- The panel fills the `div`. Its content never changes its size, so give the `div` a height. [Controlling the size](size.md) has more on this and on the inputs `[sizes]`, `locked` and `[(size)]`.

Load the page with the panel only when someone opens it:

1. Save the component in its own file, for example `case-page.ts`.
2. Add it to the routes with `loadComponent`: `{ path: 'case/:caseId', loadComponent: () => import('./case-page').then((m) => m.CasePage) }`.
3. If the case ID comes from the route, as it does here, set up the router with `withComponentInputBinding()`. The router then fills `caseId`.
4. Never import from `@rhein/syncfusion-data2ui` in files of the start page. `app.config.ts` imports only from `@rhein/syncfusion-data2ui/config`.

The reason: `@rhein/syncfusion-data2ui` contains Syncfusion code for Button, CheckBox, Grid, Rating, TextArea, Message and Skeleton. If the start page imports from it, the browser loads this code at startup. With `loadComponent`, the browser loads it together with the page of the panel. The package loads the chart itself, and only when a case has measurements.

## Pass the token

The panel sends the token with every call, as `Authorization: Bearer <token>`. You can pass it in two ways.

**On the component.** Bind the input `[accessToken]`:

```html
<data2ui-case-panel [caseId]="caseId()" [accessToken]="auth.token()" />
```

**For the whole app.** Return it from the function `accessToken` in `provideData2ui`. The next section shows how.

Use the input when a panel must react to a new token at once, and the function when all panels share one sign-in or when the token arrives as a promise.

|                                                                                                             | `[accessToken]` on the component                                         | `accessToken` in `provideData2ui`                                                               |
| ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| Value                                                                                                       | a string or `null`                                                       | a function that returns a string or `null`, directly or as a promise                            |
| New token                                                                                                   | The panel reconnects with it at once. The current state stays on screen. | The package asks the function again before every call. A stream that is already open continues. |
| After "Your session has expired. Please sign in again."                                                     | A new token reconnects the panel at once.                                | The next attempt asks for the token again.                                                      |
| After "You do not have permission to see this case." or "The assistant cannot show anything for this case." | A new token starts the panel again.                                      | The panel does not try again.                                                                   |

- If you set the input, it wins over `provideData2ui`. `null` means: send no token. Without the input, or with `undefined`, the token comes from `provideData2ui`.
- Pass only the token. If the value already starts with `Bearer `, the package does not add it a second time.
- The demo shows the input at `/samples/token`.

## Configure once

You configure the address of the backend and the app-wide token once, in `app.config.ts`. Import only from `@rhein/syncfusion-data2ui/config` there: this entry point contains no Syncfusion code. `provideData2ui` takes an object or a function. Inside the function you can use `inject`.

```ts
import { type ApplicationConfig, Injectable, inject, signal } from '@angular/core';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';

/** Stands in for the sign-in service of your web app. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  readonly token = signal<string | null>(null);
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideData2ui(() => {
      const auth = inject(AuthService);
      return { baseUrl: 'https://data2ui.example.com', accessToken: () => auth.token() };
    }),
  ],
};
```

| Setting        | Meaning                                                                                                                                                                                                      | If you leave it out                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------- |
| `baseUrl`      | address of the gRPC-Web endpoint                                                                                                                                                                             | the host of the web app                |
| `accessToken`  | function that returns the token of the signed-in person, also as a promise. The package calls it before every call and sends `Authorization: Bearer <token>`. `[accessToken]` on the component wins over it. | no token, unless the component has one |
| `interceptors` | further steps before every call, for example for your own headers                                                                                                                                            | none                                   |
| `fetch`        | your own `fetch`, for example with `credentials: 'include'` for cookies on another host                                                                                                                      | the `fetch` of the browser             |
| `limits`       | limits for rate and volume, see [Limits and crashes](limits.md)                                                                                                                                              | the default values                     |
| `design`       | order, titles and your own components, see [Changing the design](design.md)                                                                                                                                  | the look of the package                |
| `texts`        | the texts that the package shows to the operator, see "Language" below                                                                                                                                       | English                                |
| `locale`       | language tag for dates and times, for example `de-CH`                                                                                                                                                        | the browser decides                    |

You can also put `provideData2ui` into the `providers` of a component. It then applies only to this place. The place inherits everything it does not set itself from further out, for example from `app.config.ts`. Use a single `provideData2ui` per place.

## Language

The package speaks English to the operator. It also contains the same texts in German, with Swiss spelling:

```ts
import type { ApplicationConfig } from '@angular/core';
import { GERMAN, provideData2ui } from '@rhein/syncfusion-data2ui/config';

export const appConfig: ApplicationConfig = {
  providers: [provideData2ui({ texts: GERMAN, locale: 'de-CH' })],
};
```

Put `texts` and `locale` into the same call as `baseUrl` and `accessToken`.

- **Single texts.** Name only the ones you want to change: `texts: { send: 'Submit' }`. All others stay English. To start from German, spread it first: `texts: { ...GERMAN, send: 'OK' }`.
- **Another language.** Write an object of the type `Data2uiTexts`. The compiler then reports every text that is missing.
- **Titles.** `texts.titles` always holds the titles of all data types. To change a single title, use `design.titles`, see [Changing the design](design.md).
- **Dates and times.** `locale` applies to the times that the package writes itself, for example in the history. The date in the ticket table follows the culture that your web app sets in Syncfusion.
- **Not included.** The content of a case comes from the backend, in the language in which the backend sends it. The buttons for named sizes show the names from `[sizes]`.

## What your web app already has

The package brings no Syncfusion theme, no Syncfusion language setting and no license key. It uses what your web app has already set up.

| Topic                  | What the package uses                                                                       | What you do                                    |
| ---------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Theme                  | the styles of Button, CheckBox, TextArea, Rating, Card, Badge, Message, Skeleton and Grid   | nothing, if your web app loads the whole theme |
| Language of Syncfusion | the culture and the texts that your web app sets for Syncfusion (`setCulture`, `L10n.load`) | nothing                                        |
| License                | the key that your web app has registered. Without a key, Syncfusion shows a trial banner.   | nothing                                        |

If your web app loads the styles one by one, add the basics of these components: base, input, tooltip, popup, spinner and pager. The full list is in the repository, in `src/syncfusion.css`. The demo loads no CSS for the chart. You set its colors with `design.chart`, see [Changing the design](design.md).

## Transport

Every visible panel keeps one connection to the backend open. Over HTTP/1.1, a browser keeps at most six connections per host open, and every input briefly needs one more. So make sure that one of these is true:

- The connection uses HTTP/2 all the way from the backend to the browser.
- The backend gets its own host name, and `baseUrl` names it. The limit of five visible panels remains, but the streams no longer hold up the other requests of your web app. To the browser, this is a different origin: the backend must allow your web app access with CORS, see [Building the backend](backend.md).

If a proxy forwards the calls, it routes the path `/rhein.data2ui.v1.Data2UiService` to the backend. A tab in the background gives up its connection after 30 seconds. It reconnects as soon as it is visible again.

## The four entry points

The package has four entry points. Each place imports only from the one it needs.

| Import from                          | Contains                                                                                                                                                                                                                                                                                                             | For                                                     |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `@rhein/syncfusion-data2ui`          | `Data2uiCasePanel`, `Data2uiCaseView`, `Data2uiFrame`; the types `Data2uiSize`, `Data2uiSizes`, `Dimensions`, `Kind`, `OperatorInput`, `SendInput`; from the contract `CaseView`, `CaseViewSchema`, `Section`, `SectionSchema`, `SubmitInputRequest`, `SubmitInputRequestSchema`, `Data2UiService`, `Tickets_Status` | the page with the panel                                 |
| `@rhein/syncfusion-data2ui/config`   | `provideData2ui`, `ENGLISH`, `GERMAN`, `DATA2UI_CONFIG`, `DEFAULT_LIMITS`, `resolveLimits`, `injectTexts`; the types `Data2uiConfig`, `Data2uiLimits`, `Data2uiDesign`, `Data2uiTexts`                                                                                                                               | settings, also on the start page                        |
| `@rhein/syncfusion-data2ui/section`  | `SectionComponent`, `SEND_INPUT`, `TimePipe`, `asHtml`, `failureText`, `InputFailedError`, `TooManyInputsError`; the types `SectionInput`, `OperatorInput`, `SendInput`, `DataOf`, `Kind`                                                                                                                            | your own sections, see [Changing the design](design.md) |
| `@rhein/syncfusion-data2ui/examples` | `EXAMPLES`, `exampleView`                                                                                                                                                                                                                                                                                            | example data for each data type, for tests              |

## Without gRPC-Web

`Data2uiCaseView` shows data that you get in another way. You give it the view in `[view]`, and in `[send]` a function that saves an input. Size, limits, design and language work as they do for the panel. It has no `[accessToken]`, because it makes no calls.

```ts
import { JsonPipe } from '@angular/common';
import { Component, signal } from '@angular/core';
import { clone, create } from '@bufbuild/protobuf';
import { CaseViewSchema, Data2uiCaseView, type OperatorInput, type SendInput } from '@rhein/syncfusion-data2ui';

/** Data2UI does not care where the data comes from. Here it is in the code. */
const START = create(CaseViewSchema, {
  caseId: 'EXAMPLE',
  sections: [
    { id: 'a', content: { case: 'briefing', value: { text: 'This item is ready for review.' } } },
    {
      id: 'b',
      content: {
        case: 'nextSteps',
        value: {
          steps: [
            { id: '1', text: 'Review the details' },
            { id: '2', text: 'Close the case' },
          ],
        },
      },
    },
  ],
});

@Component({
  selector: 'sample-own-data',
  imports: [Data2uiCaseView, JsonPipe],
  template: `
    <div class="place">
      <data2ui-case-view [view]="view()" [send]="send" />
    </div>
    <p>Last input: {{ last() | json }}</p>
  `,
  styles: `
    .place {
      width: 520px;
      max-width: 100%;
      height: 260px;
    }
  `,
})
export class OwnDataSample {
  protected readonly view = signal(START);
  protected readonly last = signal<OperatorInput | null>(null);

  /**
   * Saves the input and returns the new state through `view`: only the new state shows what applies.
   * If the promise rejects, the tick jumps back and the operator sees a message.
   */
  protected readonly send: SendInput = async (sectionId, input) => {
    this.last.set(input);
    if (input.case !== 'step') return;
    const next = clone(CaseViewSchema, this.view());
    for (const section of next.sections) {
      if (section.id !== sectionId || section.content.case !== 'nextSteps') continue;
      const step = section.content.value.steps.find(({ id }) => id === input.value.stepId);
      if (step) step.done = input.value.done;
    }
    this.view.set(next);
  };
}
```

You return the new state through `view`: only that state shows what applies. If the promise from `send` rejects, the section takes the input back and the operator reads a message.

## Does it work?

Open the page with the panel and check these points in order.

1. **Without a backend.** If nobody answers at the address, the panel shows two placeholders and then "No connection to the assistant. Trying again." The rest of the page stays usable. The panel keeps trying: first after about 1 second, then with twice the interval each time, up to 15 seconds.
2. **With a backend.** The message disappears with the next attempt, and the sections appear. If the backend has nothing for the case ID, you read "There is no assessment for this case yet." The connection works in that case too.
3. **Call.** In the network tab of the browser, a call to `/rhein.data2ui.v1.Data2UiService/WatchCase` stays open. It carries the header `Authorization: Bearer <token>` if you pass a token.
4. **Live.** Open the same case in two windows and tick a step under "Next steps". The tick appears in both.
5. **Look.** Every section is a card in the theme of your web app. No Syncfusion trial banner appears.

If you read a different message, this table helps. [Limits and crashes](limits.md) lists all messages.

| Message in the panel                                | Cause                                                                                                                                                                                                                                                                  |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "The assistant cannot show anything for this case." | The backend returns `INVALID_ARGUMENT`, `NOT_FOUND` or `UNIMPLEMENTED`, or a different server answers at the address with HTTP 404. The panel does not try again by itself. Without `baseUrl`, the panel calls the host of the web app. Check `baseUrl` and the proxy. |
| "Your session has expired. Please sign in again."   | The backend returns `UNAUTHENTICATED`: the token is missing, or the backend does not accept it. Check what you pass to `[accessToken]`, or what `accessToken` in `provideData2ui` returns.                                                                             |
| "You do not have permission to see this case."      | The backend returns `PERMISSION_DENIED`, or a proxy answers with HTTP 403. The panel does not try again by itself. A new token in `[accessToken]` starts it again.                                                                                                     |

The Python example is enough for point 2. In the repository, `npm run backend` starts it on port 5090. You need uv for this.

- **Address.** Leave out `baseUrl`. In the development server of your web app, forward the path `/rhein.data2ui.v1.Data2UiService` to `http://localhost:5090`.
- **Token.** Send one of the invented tokens that the example accepts: `demo-token`, `demo-token-ana` or `demo-token-ben`. With `demo-token-guest` you see the message about the missing permission. Without a token, or with an unknown one, you read "Your session has expired. Please sign in again."
- **Cases.** The example has assessments for `DEMO-2001` to `DEMO-2003`. A case ID that it does not know gets an empty view.

The example verifies no signature, issuer, audience or expiry of a token. A real backend must, see [Building the backend](backend.md).

## Next

- [Controlling the size](size.md): set the space, and what the assistant and the operator may change.
- [Limits and crashes](limits.md): limit rate and volume, and what happens in a crash.
- [Changing the design](design.md): theme, CSS variables, titles, order, your own components.
- [Building the backend](backend.md): the contract and the Python example.
- [Adding a data type](data-types.md): a new data type, from the proto file to the component.
