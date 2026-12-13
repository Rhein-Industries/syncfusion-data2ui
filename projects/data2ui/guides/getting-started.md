# Getting started

`@rhein/syncfusion-data2ui` renders typed data from your backend using the Syncfusion controls you allow in Angular. This guide takes you from the tarball to a live panel.

## Requirements

Your web app needs these packages. The package lists them as peer dependencies.

| Package                                                           | Version                       |
| ----------------------------------------------------------------- | ----------------------------- |
| `@angular/core`, `@angular/common`                                | `~21.2.5 \|\| ^22.0.0`        |
| `@syncfusion/ej2-angular-buttons`, `-inputs`                      | `~32.2.7`                     |
| `@syncfusion/ej2-angular-notifications`                           | `~32.2.3`                     |
| `@bufbuild/protobuf`                                              | `^2.17.0`                     |
| `@ngx-grpc/common`, `@ngx-grpc/core`, `@ngx-grpc/grpc-web-client` | `3.1.2`                       |
| `grpc-web`, `google-protobuf`, `rxjs`                             | `^1.5.0`, `^3.21.4`, `^7.8.0` |

The compatibility tests install the tarball in Angular 21.2.5 and 22.3.3 applications with Syncfusion 32.2.7 and ngx-grpc 3.1.2. When upgrading a host that uses NgRx, match its major version to Angular. The 21.2.5 fixture uses NgRx 21.0.1 and `ngx-toastr` 20.0.5. The 22.3.3 fixture uses NgRx 22.0.1 and omits `ngx-toastr` because 20.0.5 requires Angular 21. Data2UI requires neither package.

## Install

The package is the file `rhein-syncfusion-data2ui-0.6.0.tgz`. In the repository, `npm run build` creates it in the folder `dist`.

```bash
npm install ./rhein-syncfusion-data2ui-0.6.0.tgz
```

- If your web app lacks a package from the table above, install it as well.
- Data2UI includes the CSS for its components. Your app supplies the Syncfusion theme and the styles for each registered widget.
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
      <data2ui-case-panel [caseId]="caseId()" grpcEndpoint="grpc.example.com" [accessToken]="auth.token()" />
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

- Replace `grpc.example.com` with your trusted backend or omit `grpcEndpoint` to inherit the app default.
- `AuthService` is part of the example so that the example is complete. In your web app, it is in its own file.
- The panel connects, stays up to date and reconnects after an interruption.
- When `caseId` changes, the panel rebuilds everything for the new case.
- The panel fills the `div`. Its content never changes its size, so give the `div` a height. [Controlling the size](size.md) has more on this and on the inputs `[sizes]`, `locked` and `[(size)]`.

Load the page with the panel only when someone opens it:

1. Save the component in its own file, for example `case-page.ts`.
2. Add it to the routes with `loadComponent`: `{ path: 'case/:caseId', loadComponent: () => import('./case-page').then((m) => m.CasePage) }`.
3. If the case ID comes from the route, as it does here, set up the router with `withComponentInputBinding()`. The router then fills `caseId`.

Keep the panel component import in the route component to let the build defer its code.

## Choose a gRPC-Web endpoint

Set `grpcEndpoint` directly on each live panel. Use a literal address or bind a trusted value from your Angular app.

```html
<data2ui-case-panel caseId="A" grpcEndpoint="grpc.example.com" />
<data2ui-case-panel caseId="B" [grpcEndpoint]="backend()" />
```

| Panel input                      | Base URL used for both `WatchCase` and `SubmitInput`    |
| -------------------------------- | ------------------------------------------------------- |
| `grpc.example.com`               | `https://grpc.example.com`                              |
| `grpc.example.com:8443/rpc`      | `https://grpc.example.com:8443/rpc`                     |
| `localhost:5090`                 | `http://localhost:5090`                                 |
| `127.0.0.1:5090` or `[::1]:5090` | HTTP on the given loopback address                      |
| `https://localhost:7443`         | Explicit HTTPS on localhost                             |
| `/rpc`                           | The web app's origin with the prefix `/rpc`             |
| `/`                              | The web app's origin, overriding any configured backend |

Supply the **base address**. The package appends `/rhein.data2ui.v1.Data2UiService/WatchCase` or `/rhein.data2ui.v1.Data2UiService/SubmitInput`. An explicit `http://` or `https://` takes precedence over the defaults. Use HTTPS for remote endpoints when the web app uses HTTPS. A different origin, including a different port, requires [CORS on the gRPC-Web server](backend.md).

Omit the input or pass `undefined`, `null` or a blank string to use the nearest `provideData2ui({ baseUrl })` setting, then the ngx-grpc default host, then the app's own origin. Existing settings keep their URL semantics. Changing the resolved address closes the old watch, clears its content and opens a fresh watch for the same case and context. Only that panel reconnects.

**Use trusted endpoints.** The selected server receives the bearer token, context and user input. Choose the address from app configuration or an allowlist. Keep it separate from backend messages and route parameters. For an address editor, import `resolveGrpcEndpoint` from `@rhein/syncfusion-data2ui` to preview a nonblank address before applying it. It returns a normalized prefix, an empty string for `/`, or `null` for invalid syntax. It does not check whether the server is trusted or reachable.

The panel rejects invalid addresses, including credentials in the URL, queries, fragments and unsupported schemes. It emits `data2uiError` with `problem: 'rejected'`, status code 3 and `willRetry: false` before requesting a token or sending any calls. Supply a valid address to reconnect.

Try `/samples/endpoint` with `npm run dev`. Enter `localhost:5090`, select **Connect** and toggle the switch. **Use app default** returns to the development proxy.

## Allow component requests

The backend can send a `control` section with a name and typed value. For example, this registration allows a toggle and a text box using the required Syncfusion packages.

```ts
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';
import { basicControls } from '@rhein/syncfusion-data2ui/controls';

export const renderers = provideData2ui({
  controls: { Switch: basicControls.Switch, TextBox: basicControls.TextBox },
});
```

Add `providers: [renderers]` to the page component. If it already has a `provideData2ui` call, add `controls` there. A backend can now send this section inside `view.sections`.

```json
{
  "id": "reminders",
  "control": { "component": "Switch", "label": "Send reminders", "data": { "checked": false }, "editable": true }
}
```

In this example a switch saves immediately and a text box waits for **Send**. You can [change when the app saves](controls.md#when-values-are-saved) for each registration. See [Requesting controls](controls.md) for the calendar example, compatible substitutions and optional dependencies. The existing section presets also work on their own.

## Optional chart and grid

From version 0.3, the default measurement and ticket sections use HTML tables. To keep the earlier controls when upgrading from 0.2, install the modules you use. If your app already has the matching versions, keep them.

```bash
npm install --save-exact @syncfusion/ej2-angular-charts@32.2.7 @syncfusion/ej2-angular-grids@32.2.7
```

Register the renderers on the page that contains your panel. Either entry works on its own. Remove the other import and mapping if you only need one.

```ts
import { MeasurementsChartSection } from '@rhein/syncfusion-data2ui/charts';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';
import { TicketsGridSection } from '@rhein/syncfusion-data2ui/grids';

export const renderers = provideData2ui({
  design: {
    components: { measurements: MeasurementsChartSection, tickets: TicketsGridSection },
  },
});
```

Add `providers: [renderers]` to the page component. If the page already calls `provideData2ui`, merge the mappings into that call. Settings from an outer provider are inherited. The chart and grid modules load when the relevant section appears. Include the Syncfusion Grid styles only when you use the grid. Both optional peers support `~32.2.7`.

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

Optionally configure the default backend URL and the app-wide token in `app.config.ts`. Import `provideData2ui` from `@rhein/syncfusion-data2ui/config` so a lazy route can load the panel and its Syncfusion controls later. The provider accepts an object or a function. Inside the function you can use `inject`.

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

| Setting           | Meaning                                                                                                                                                                                                      | If you leave it out                                                   |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| `baseUrl`         | Default gRPC-Web base URL, overridden by the panel’s `grpcEndpoint`                                                                                                                                          | The ngx-grpc default host or the web app’s origin                     |
| `accessToken`     | function that returns the token of the signed-in person, also as a promise. The package calls it before every call and sends `Authorization: Bearer <token>`. `[accessToken]` on the component wins over it. | no token, unless the component has one                                |
| `interceptors`    | passes an array of `GrpcInterceptor` values from `@ngx-grpc/core`, for example to attach custom metadata to calls                                                                                            | uses any app-wide `GRPC_INTERCEPTORS`                                 |
| `controls`        | Exact backend names mapped to local renderers or a function returning that mapping. A local list replaces the inherited list.                                                                                | No named requests enabled                                             |
| `contextRegistry` | Protobuf schemas for [reading context as JSON in interceptors](#json-in-interceptors)                                                                                                                        | shows only the type URL and byte length for an unknown context        |
| `withCredentials` | sends credentials such as cookies to a backend on another origin                                                                                                                                             | uses `GRPC_WEB_CLIENT_DEFAULT_SETTINGS.withCredentials` if configured |
| `limits`          | limits for rate and volume, see [Limits and crashes](limits.md)                                                                                                                                              | the default values                                                    |
| `design`          | order, titles and your own components, see [Changing the design](design.md)                                                                                                                                  | the look of the package                                               |
| `texts`           | the texts that the package shows to the operator, see "Language" below                                                                                                                                       | English                                                               |
| `locale`          | language tag for dates and times, for example `de-CH`                                                                                                                                                        | the browser decides                                                   |

You can also put `provideData2ui` into the `providers` of a component. It then applies only to this place. The place inherits everything it does not set itself from further out, for example from `app.config.ts`. Use a single `provideData2ui` per place.

Data2UI can create its gRPC-Web client from `provideData2ui` alone. If your app already provides ngx-grpc services, Data2UI also uses its `GRPC_INTERCEPTORS`, `GRPC_CLIENT_FACTORY` and `GRPC_WEB_CLIENT_DEFAULT_SETTINGS`. The panel uses gRPC-Web text mode for streaming.

When upgrading from 0.1.0, migrate custom request interceptors to ngx-grpc's `GrpcInterceptor` type. If your previous `fetch` override sent cookies to the backend on a different origin, set `withCredentials: true`.

## Handle errors in the host

Bind `(data2uiError)` to a method in your app to dispatch an NgRx action or show a notification. Both components report a failed save. The live panel also reports a new visible connection problem. A silent reconnect and repeated attempts for the same visible problem are quiet. The usual messages inside the panel still appear.

```ts
import { Component, signal } from '@angular/core';
import { Data2uiCasePanel, type Data2uiErrorEvent } from '@rhein/syncfusion-data2ui';

@Component({
  selector: 'app-queue',
  imports: [Data2uiCasePanel],
  template: `<data2ui-case-panel caseId="DEMO-2001" (data2uiError)="lastFailure.set($event)" />`,
})
export class Queue {
  readonly lastFailure = signal<Data2uiErrorEvent | null>(null);
}
```

The plain object includes `caseId`, `operation`, `problem`, `willRetry` and the numeric gRPC `statusCode` when available, otherwise `null`. A `SubmitInput` failure also includes `sectionId`. A save is never retried automatically. The event excludes the token, metadata, context, user input and raw exception. Rendering failures still go to Angular's `ErrorHandler`.

Open `/samples/token` and select **Guest without permission** or **Expired token** to see the event. With NgRx, wrap the event in a typed action and dispatch it from your event handler.

```ts
import { createAction, props } from '@ngrx/store';
import type { Data2uiErrorEvent } from '@rhein/syncfusion-data2ui';

export const rpcFailed = createAction('[Data2UI] RPC failed', props<{ error: Data2uiErrorEvent }>());
// In the host component, with an injected Store
// this.store.dispatch(rpcFailed({ error: event }));
```

## Send context from the web app

Open `/samples/context` in the demo. Select a part, enter a path and choose **Apply context**. Tick a step to see the input request. The request log compares the outgoing fields with what the backend decoded for each call. Expand **Protobuf payload** for the type URL and base64 bytes.

Choose **Use current route** and follow **Open details** to use the Angular Router. The sample reads `Router.lastSuccessfulNavigation()` in a computed signal and takes only the primary path segments. It excludes query strings, matrix parameters and fragments. Use an explicit allowlist if paths in your app can contain personal data. The library itself has no router dependency.

The web app can tell the backend what the operator is viewing, such as the selected item or current route. Define a Protobuf message for the app and backend to share:

```proto
syntax = "proto3";

package example.review.v1;

message ReviewContext {
  string selected_item_id = 1;
  string route = 2;
}
```

Generate your TypeScript schema with Protobuf-ES v2 (`protoc-gen-es`, `target=ts`). Pass the schema and typed values to `createData2uiContext`, and bind the result to the panel:

```ts
import { Component, computed, input } from '@angular/core';
import { createData2uiContext, Data2uiCasePanel } from '@rhein/syncfusion-data2ui';
import { ReviewContextSchema } from './gen/example/review/v1/review_context_pb';

@Component({
  selector: 'app-case-review',
  imports: [Data2uiCasePanel],
  template: `<data2ui-case-panel [caseId]="caseId()" [context]="panelContext()" />`,
  host: { style: 'display: block; height: 400px' },
})
export class CaseReview {
  readonly caseId = input.required<string>();
  readonly selectedItemId = input.required<string>();
  readonly route = input.required<string>();

  protected readonly panelContext = computed(() =>
    createData2uiContext(ReviewContextSchema, {
      selectedItemId: this.selectedItemId(),
      route: this.route(),
    }),
  );
}
```

If your app already generates messages with `google-protobuf`, pass the same message's binary payload in a Protobuf `Any`. Use your generated class for the inner message:

```ts
import { create } from '@bufbuild/protobuf';
import { AnySchema } from '@bufbuild/protobuf/wkt';
import { ReviewContext } from './gen/example/review/v1/review_context_pb';

function packContext(message: ReviewContext) {
  return create(AnySchema, {
    typeUrl: 'type.googleapis.com/example.review.v1.ReviewContext',
    value: message.serializeBinary(),
  });
}
```

The bound `Data2uiContext` is a Protobuf `Any`. The panel sends it in the request body of `WatchCase` and `SubmitInput`. Your web app controls rendering and navigation. See [Reading context](backend.md#reading-context) for decoding and validation on the backend.

Changing the context starts a fresh stream for the same case and clears the previous assessment. The panel keeps its size. A value with the same type URL and bytes keeps the current stream. Pass `null` or `undefined` to clear context, or omit the binding when context is unnecessary.

### JSON in interceptors

Both calls send binary Protobuf. When an interceptor calls `JSON.stringify(request.requestData)`, an unregistered or unreadable context appears as `{ typeUrl, byteLength }`. This keeps the call running without exposing the context payload in JSON. To let an interceptor read the decoded fields, register the schema in the relevant component.

```ts
import { createRegistry } from '@bufbuild/protobuf';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';
import { ReviewContextSchema } from './gen/example/review/v1/review_context_pb';

const settings = provideData2ui({ contextRegistry: createRegistry(ReviewContextSchema) });
```

A registered context uses Protobuf JSON with `@type`. The original bytes sent to the backend stay the same. Only enable decoded logging for data that can appear in logs. Other request fields and `toObject()` remain unchanged.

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

| Topic                  | What the package uses                                                                                | What you do                                    |
| ---------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| Theme                  | the styles of Button, CheckBox, TextArea, Rating, Card, Badge, Message, Skeleton and optionally Grid | nothing, if your web app loads the whole theme |
| Language of Syncfusion | the culture and the texts that your web app sets for Syncfusion (`setCulture`, `L10n.load`)          | nothing                                        |
| License                | the key that your web app has registered. Without a key, Syncfusion shows a trial banner.            | nothing                                        |

If your web app loads the styles one by one, add the basics of these components: base, input, tooltip, popup, spinner and pager. The repository lists demo styles in `src/syncfusion.css` and `src/control-theme.css`. The demo loads no CSS for the chart. You set its colors with `design.chart`, see [Changing the design](design.md).

## Transport

Every visible panel keeps one connection to the backend open. Over HTTP/1.1, a browser keeps at most six connections per host open, and every input briefly needs one more. So make sure that one of these is true:

- The connection uses HTTP/2 all the way from the backend to the browser.
- The backend gets its own host name, and `grpcEndpoint` or `baseUrl` names it. The limit of five visible panels remains, but the streams no longer hold up the other requests of your web app. To the browser, this is a different origin: the backend must allow your web app access with CORS, see [Building the backend](backend.md).

A proxy forwards `/rhein.data2ui.v1.Data2UiService` to the backend. For a prefix such as `/rpc`, route `/rpc/rhein.data2ui.v1.Data2UiService` and strip `/rpc` before forwarding. A tab in the background gives up its connection after 30 seconds. It reconnects as soon as it is visible again.

## Package entry points

The table lists common imports. See the [control catalog](controls.md#control-catalog) for the optional entry points and required Syncfusion modules.

| Import from                          | Contains                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | For                                                     |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `@rhein/syncfusion-data2ui`          | `Data2uiCasePanel`, `Data2uiCaseView`, `Data2uiFrame`, `resolveGrpcEndpoint`, `controlGroup`, `ControlComponent`, `ControlRegistry`, `ControlSchema`, `ControlDataSchema`, `createData2uiContext`; the types `Data2uiErrorEvent`, `Data2uiContext`, `Data2uiSize`, `Data2uiSizes`, `Dimensions`, `Kind`, `OperatorInput`, `SendInput`; from the contract `CaseView`, `CaseViewSchema`, `Section`, `SectionSchema`, `SubmitInputRequest`, `SubmitInputRequestSchema`, `Data2UiService`, `Tickets_Status` | the page with the panel                                 |
| `@rhein/syncfusion-data2ui/config`   | `provideData2ui`, `ENGLISH`, `GERMAN`, `DATA2UI_CONFIG`, `DEFAULT_LIMITS`, `resolveLimits`, `injectTexts`; the types `Data2uiConfig`, `Data2uiLimits`, `Data2uiDesign`, `Data2uiTexts`                                                                                                                                                                                                                                                                                                                  | settings, also on the start page                        |
| `@rhein/syncfusion-data2ui/section`  | `SectionComponent`, `SEND_INPUT`, `TimePipe`, `asHtml`, `failureText`, `InputFailedError`, `TooManyInputsError`; the types `SectionInput`, `OperatorInput`, `SendInput`, `DataOf`, `Kind`                                                                                                                                                                                                                                                                                                               | your own sections, see [Changing the design](design.md) |
| `@rhein/syncfusion-data2ui/examples` | `EXAMPLES`, `exampleView`                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | example data for each data type, for tests              |
| `@rhein/syncfusion-data2ui/controls` | `basicControls`, `displayControls`                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | buttons, inputs, messages, badges and cards             |
| `@rhein/syncfusion-data2ui/charts`   | `MeasurementsChartSection`, `chartControls`                                                                                                                                                                                                                                                                                                                                                                                                                                                             | optional Syncfusion measurement chart                   |
| `@rhein/syncfusion-data2ui/grids`    | `TicketsGridSection`, `gridControls`                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | optional sortable Syncfusion ticket grid                |

## Without gRPC-Web

`Data2uiCaseView` shows data that you get in another way. You give it the view in `[view]`, and in `[send]` a function that saves an input. Size, limits, design and language work as they do for the panel. It makes no calls and has no `grpcEndpoint` or `accessToken` input.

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

| Message in the panel                                | Cause                                                                                                                                                                                      |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| "The assistant cannot show anything for this case." | Check `grpcEndpoint`, the configured default and the proxy. An invalid panel address, `INVALID_ARGUMENT`, `NOT_FOUND`, `UNIMPLEMENTED` or HTTP 404 stops automatic retries.                |
| "Your session has expired. Please sign in again."   | The backend returns `UNAUTHENTICATED`: the token is missing, or the backend does not accept it. Check what you pass to `[accessToken]`, or what `accessToken` in `provideData2ui` returns. |
| "You do not have permission to see this case."      | The backend returns `PERMISSION_DENIED`, or a proxy answers with HTTP 403. The panel does not try again by itself. A new token in `[accessToken]` starts it again.                         |

The Python example is enough for point 2. In the repository, `npm run backend` starts it on port 5090. You need uv for this.

- **Address.** From `http://localhost:4320`, set `grpcEndpoint="localhost:5090"`. For a same-origin proxy, omit `grpcEndpoint` and `baseUrl` and forward `/rhein.data2ui.v1.Data2UiService` to `http://localhost:5090`.
- **Token.** Send one of the invented tokens that the example accepts: `demo-token`, `demo-token-ana` or `demo-token-ben`. With `demo-token-guest` you see the message about the missing permission. Without a token, or with an unknown one, you read "Your session has expired. Please sign in again."
- **Cases.** The example has assessments for `DEMO-2001` to `DEMO-2003`. A case ID that it does not know gets an empty view.

The example verifies no signature, issuer, audience or expiry of a token. A real backend must, see [Building the backend](backend.md).

## Next

- [Controlling the size](size.md): set the space, and what the assistant and the operator may change.
- [Limits and crashes](limits.md): limit rate and volume, and what happens in a crash.
- [Changing the design](design.md): theme, CSS variables, titles, order, your own components.
- [Building the backend](backend.md): the contract and the Python example.
- [Adding a data type](data-types.md): a new data type, from the proto file to the component.
