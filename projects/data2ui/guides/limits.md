# Limits and crashes

Data2UI shows data that a backend and an assistant deliver. Too much data, data that is too large or faulty data must not slow down your web app or make it crash. This guide lists the limits and shows how you set them. It explains what happens in a crash and what is not shielded. The demo shows both under "Samples": "Limit rate and volume" and "Contain crashes".

## Limits

Each panel counts on its own. The limits apply to `<data2ui-case-panel>` and to `<data2ui-case-view>`. The exception is `bytesPerMessage`: it applies only to `<data2ui-case-panel>`, because only the panel has a connection.

| Limit                  | Default               | What happens above it                                                                                                                                                                                            |
| ---------------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `redrawsPerSecond`     | 2                     | The panel redraws at most this often. Intermediate states are dropped. The newest state always appears.                                                                                                          |
| `inputsPerMinute`      | 30                    | The panel sends no further inputs. The last 60 seconds count.                                                                                                                                                    |
| `sizeChangesPerMinute` | 6                     | The panel grants the assistant's first size request at once, then at most one every 10 seconds (60 divided by the value). In between, it remembers the newest size request. See [Controlling the size](size.md). |
| `sections`             | 20                    | Further sections do not appear. Only sections that the design shows count.                                                                                                                                       |
| `entries`              | 200                   | Longer lists are shortened. Measurements and history keep the newest entries, all other lists keep the first ones.                                                                                               |
| `characters`           | 5000                  | Longer texts end with "…" after this many characters. IDs stay whole.                                                                                                                                            |
| `bytesPerMessage`      | 4 MiB, given in bytes | The stream ends before the browser reads the message. The panel reconnects.                                                                                                                                      |

In `<data2ui-case-panel>`, intermediate states are dropped before Angular hears about them. That is why Angular does not check the page for every state. In `<data2ui-case-view>`, the limit takes effect later, in the display: every state that you pass to `[view]` reaches Angular. Your own components get data that is already shortened.

## Setting limits

You set limits with `provideData2ui`, in the same call as the address and the token (see [Getting started](getting-started.md)). In `app.config.ts`, they apply to the whole app:

```ts
import type { ApplicationConfig } from '@angular/core';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';

export const appConfig: ApplicationConfig = {
  providers: [provideData2ui({ baseUrl: 'https://data2ui.example.com', limits: { characters: 2000 } })],
};
```

In the `providers` of a component, they apply only to this component and everything in it:

```ts
import { Component, input } from '@angular/core';
import { Data2uiCasePanel } from '@rhein/syncfusion-data2ui';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';

@Component({
  selector: 'app-case-summary',
  imports: [Data2uiCasePanel],
  // Applies only to this component. The address and the token still come from app.config.ts.
  providers: [provideData2ui({ limits: { redrawsPerSecond: 1, entries: 5, inputsPerMinute: 3 } })],
  template: `<data2ui-case-panel [caseId]="caseId()" />`,
  // The element of the component sets the space of the panel.
  host: { style: 'display: block; height: 400px' },
})
export class CaseSummary {
  readonly caseId = input.required<string>();
}
```

- A place takes every limit that it does not set itself from further out. In `CaseSummary`, the three values of its own apply, then `characters: 2000` from the app, and the default values for the rest.
- Use exactly one call of `provideData2ui` per place. Two calls in the same `providers` are not merged: only the last one applies.
- Every value must be greater than 0. `Infinity` removes a limit.
- The package reports an invalid value in the console. The default value then applies, not the value from further out.

## What the operator sees

Above a limit, the operator reads a text of the package or nothing. This guide quotes the English texts, which are the default. You change the language or single texts with `texts` in `provideData2ui`, see [Getting started](getting-started.md).

| Limit                               | Display                                                                                                                                                      |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `redrawsPerSecond`                  | No message. The display changes less often and ends with the newest state.                                                                                   |
| `inputsPerMinute`                   | "Too many inputs. Please wait a moment." In the next steps, the tick jumps back. In the feedback, the input stays, and the operator can send it again later. |
| `sizeChangesPerMinute`              | No message. The panel changes its size less often.                                                                                                           |
| `sections`, `entries`, `characters` | Below the sections, it says "Very long content has been shortened."                                                                                          |
| `bytesPerMessage`                   | "The assistant sent more data than allowed. Trying again." The last state stays on screen.                                                                   |

## What is shielded

A crash in the display stays inside the panel. The page of your web app keeps running.

| Protection                              | Effect                                                                                                                                                                                                                                                                           |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Error boundary for each section         | Every section is inside an Angular error boundary (`@boundary`). If it crashes while drawing, "This part cannot be shown." appears in its place, with the button "Try again". Its title and the other sections stay.                                                             |
| Error boundary around the whole content | If the display fails outside a section, for example because the data as a whole is unusable, the frame shows "The assistant cannot be shown right now." with the same button. The page around the panel keeps running. The connection stays open.                                |
| Automatic retry                         | When the data of a crashed part changes, the part tries again by itself. This happens at most three times per minute in each panel. Exception: if the part of `<data2ui-case-panel>` that holds the connection crashes, there is no automatic retry. The button always works.    |
| Separation in the layout                | The frame has `contain: strict`. Its content never determines its size. It moves and covers nothing outside. Whatever does not fit scrolls inside the frame. If you override `contain`, you give up this protection. More in [Controlling the size](size.md).                    |
| CSS of the package                      | Every rule of the package depends on a class that starts with `d2-`. It affects nothing outside the panel. Almost all rules have the lowest specificity (`:where`): a rule of your web app that names a class wins. [Changing the design](design.md) lists the three exceptions. |
| Checked data                            | The built-in sections check their data before Syncfusion gets it. A measurement without a time or without a valid number is dropped.                                                                                                                                             |

## What is not shielded

The error boundaries only catch errors while drawing, for example in the constructor or in the template of a component. The frame only separates the layout. It is not an iframe: Data2UI runs in the same thread and in the same document as your web app.

- Errors in event handlers, for example on `(click)` in a component of your own.
- Errors in promises and timers.
- Errors in Syncfusion callbacks. Syncfusion draws in its own timers. So in your own components, give Syncfusion only data that you have checked.
- Computing time. An endless loop or an expensive calculation in a component of your own blocks the whole tab.
- CSS from outside. The rules of your web app also apply inside the panel. This is intended, because it is how the theme of your web app takes effect.

With the first three points, the page keeps running, but no message appears in the panel. Angular reports errors in event handlers to the `ErrorHandler`. Errors in promises and timers reach it only if your web app has set that up: with Zone.js or with `provideBrowserGlobalErrorListeners()`.

## Reporting crashes

Angular reports every caught crash to the `ErrorHandler` of your web app. This way you hear about the crash even though the page keeps running.

- If the `ErrorHandler` has the method `onViewError`, Angular calls `onViewError(error, details)`. It then does not call `handleError` for this crash.
- Otherwise, Angular calls `handleError(error)`.
- A part that is permanently broken does not report its error for every state. It reports the error when it crashes and after every new attempt that fails again. Automatic retries happen at most three times per minute in each panel.

| Value                                                    | Content                                                                                                    |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `error`                                                  | The error. If the thrown value was not an `Error`, it is in `error.cause`.                                 |
| `details.declarationType`, `details.declarationInstance` | The component in which the error occurred, and its instance. This can be an internal class of the package. |
| `details.boundary.type`                                  | The component whose template contains the error boundary. With Data2UI, this is a class of the package.    |
| `details.boundary.reset`                                 | A function that redraws the caught part, like "Try again".                                                 |

If you want to log these crashes separately, add `onViewError` to your `ErrorHandler`:

```ts
import { type ErrorDetails, ErrorHandler, Injectable } from '@angular/core';

@Injectable()
export class AppErrorHandler implements ErrorHandler {
  handleError(error: unknown): void {
    console.error(error);
  }

  // Crashes that an error boundary has caught. Angular does not call handleError for them.
  onViewError(error: Error, details: ErrorDetails): void {
    console.error('Display crashed, the page keeps running', details.boundary?.type.name, error);
  }
}
```

Angular marks the type `ErrorDetails` as developer preview. `onViewError` can therefore change with a new Angular version. The package requires Angular 22.3.0 or later, below 22.4.0, see [Getting started](getting-started.md).

## Connection

`<data2ui-case-panel>` keeps one stream open per case. If the stream fails, the panel shows a message and reconnects. In the table, "new token" means: the value of `[accessToken]` on the component changes.

| Condition         | Trigger                                                                              | The operator reads                                         | Automatic retry                                                                                  | With a new token                              |
| ----------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| Connecting        | No state yet                                                                         | Placeholders instead of text                               | The first attempt is running                                                                     | Connects again at once                        |
| Connected         | A state has arrived                                                                  | The sections                                               | Not needed                                                                                       | Reconnects at once, the state stays on screen |
| No connection     | Any other error, for example a lost network or `UNAVAILABLE`, and a stream that ends | "No connection to the assistant. Trying again."            | After 1 s, then twice as long each time, at most 15 s                                            | Tries again at once                           |
| Overloaded        | `RESOURCE_EXHAUSTED`                                                                 | "The assistant is overloaded. Trying again."               | After 15 s                                                                                       | Tries again at once                           |
| Message too large | More than `bytesPerMessage`                                                          | "The assistant sent more data than allowed. Trying again." | After 15 s                                                                                       | Tries again at once                           |
| Session expired   | `UNAUTHENTICATED`                                                                    | "Your session has expired. Please sign in again."          | After 15 s. Without `[accessToken]`, every attempt asks `accessToken` in `provideData2ui` again. | Tries again at once                           |
| No permission     | `PERMISSION_DENIED`                                                                  | "You do not have permission to see this case."             | None                                                                                             | Starts again at once                          |
| Rejected request  | `INVALID_ARGUMENT`, `NOT_FOUND`, `UNIMPLEMENTED`                                     | "The assistant cannot show anything for this case."        | None                                                                                             | Starts again at once                          |

- Every waiting time varies at random by up to 25 percent. This way, not all panels call at the same moment.
- If a stream ends that has already delivered a state, the first new attempt is silent. This applies to "No connection" and "Session expired". The message appears if this attempt fails too.
- If such a stream lasted at least 10 s, the waiting time starts again at 1 s. A heartbeat alone does not count as a state.
- The last state stays visible below the message. The message disappears with the next state.
- With "No permission" and "Rejected request", the last state disappears. A new attempt follows only with a new token on the component, with another case ID or when the panel is created again. The message then disappears at once, and the placeholders appear.
- After a new token, the waiting time starts again at 1 s. In a tab in the background, the panel connects with the new token as soon as the tab is visible.
- The panel does not notice when the function `accessToken` in `provideData2ui` would return a new token. It asks the function only before the next call. After "No permission" and "Rejected request", there is no next call. Use `[accessToken]` on the component if a new token must start the panel again.
- Connection errors appear as a warning in the console (`Data2UI: connection interrupted`). The `ErrorHandler` does not get them.

## Tabs in the background and HTTP/1.1

- If a tab is in the background for more than 30 s, the panel closes its stream. The last state stays on screen. As soon as the tab is visible again, the panel reconnects. A new panel also waits to connect until its tab is visible.
- If the backend is silent for 75 s, the panel sets up the stream again. The contract requires a heartbeat from the backend at least every 30 s.
- Over HTTP/1.1, a browser keeps at most six connections per host open. Every visible case takes up one of them, and every input briefly needs one more. So use HTTP/2 all the way to the browser. A separate host name for the backend does not remove the limit, but it keeps the other requests of your web app free. More in [Getting started](getting-started.md).

## The backend protects itself

All limits in this guide protect the browser. They do not protect the backend: whoever calls it directly bypasses them. The backend must protect itself. The Python example shows where:

| File                                    | Protection                                                                                                                                                                                                                                                                  |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/src/data2ui_backend/auth.py`   | `current_person` reads the person from the bearer token. A missing or unknown token gets `UNAUTHENTICATED`.                                                                                                                                                                 |
| `backend/src/data2ui_backend/limit.py`  | `PerMinute` counts the calls per person. `take` allows at most `limit` calls in any period of one minute.                                                                                                                                                                   |
| `backend/src/data2ui_backend/server.py` | `_admit` determines the person for every call and checks IDs (at most 100 characters) and permission. `submit_input` allows each person at most 60 inputs per minute (`INPUTS_PER_MINUTE`). `watch_case` allows each person at most 20 open streams (`STREAMS_PER_PERSON`). |

If there are too many inputs or too many streams, the example answers with `RESOURCE_EXHAUSTED`. For `WatchCase`, the panel then shows the condition "Overloaded". For `SubmitInput`, the operator reads "Too many inputs. Please wait a moment."

Sign-in and permission are only placeholders in the example. It accepts invented tokens and verifies no signature, issuer, audience or expiry. Its permission check `may_see` refuses only the invented person Guest. A real backend must check both. More in [Building the backend](backend.md).
