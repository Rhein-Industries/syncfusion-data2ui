# Building the backend

This guide shows what a backend must do so that the web UI can show the assistant's assessments in the web app. The proto file is authoritative. The Python example in the repository shows one possible implementation. [Getting started](getting-started.md) describes how the web app adds the web UI.

## Find the contract and generate code

The contract is in two places:

- in the repository at `proto/rhein/data2ui/v1/data2ui.proto`
- in the installed package at `node_modules/@rhein/syncfusion-data2ui/proto/rhein/data2ui/v1/data2ui.proto`

Read the comments in this file first. What it says applies. The web UI must not rely on anything that a backend does beyond it.

In the repository, `npm run proto` generates the code for both sides. The command needs the packages from `npm install`, and uv. It runs `buf lint` and `buf generate`. `buf.gen.yaml` lists three plugins. `protoc-gen-es` generates TypeScript into `projects/data2ui/src/gen`. `protoc-gen-py` and `protoc-gen-connectrpc` generate Python into `backend/src`. buf starts these two through `uv run --project backend`. Never change generated code by hand.

Your backend does not have to be written in Python. Any language with an implementation of Protobuf and gRPC-Web will do. The web UI speaks only gRPC-Web. A Connect library is therefore enough only if it also offers gRPC-Web, like `connectrpc` in the Python example. For your language, you write your own `buf.gen.yaml` with its plugins.

## The two calls

| Call                              | Type                    | Purpose                                                                    |
| --------------------------------- | ----------------------- | -------------------------------------------------------------------------- |
| `WatchCase(WatchCaseRequest)`     | stream from the backend | Delivers everything the assistant shows the signed-in person about a case. |
| `SubmitInput(SubmitInputRequest)` | one response            | Saves a control value, a checklist change or a rating.                     |

Both calls are under the path `/rhein.data2ui.v1.Data2UiService/`.

## Sending a component with data

Send a [control request](controls.md#request-a-date-picker) in `CaseView.sections`. Agree on the allowed component names and value types with the Angular app. Each section contains a stable ID, the component name, a label and one typed value. The app may replace the requested component with a compatible one or decline it. The other sections remain usable.

For editable controls, validate `SubmitInputRequest.control` against the stored section. Check the identity and access rights first, then the original name, edit permission, data type, bounds and option IDs. An input cannot redefine the options. Reject an outdated section or changed component with `FAILED_PRECONDITION` and a malformed value with `INVALID_ARGUMENT`. Check [the save example](controls.md#save-a-value) for the exact message.

## Reading context

Both request messages can carry an optional `google.protobuf.Any` in `context`. It is field 2 in `WatchCaseRequest` and field 5 in `SubmitInputRequest`. The web app and backend share the schema for the message inside the `Any`. For the [context example](getting-started.md#send-context-from-the-web-app), `type_url` is `type.googleapis.com/example.review.v1.ReviewContext` and `value` contains the binary Protobuf encoding of `ReviewContext`.

Check the type URL against the message types your app supports, then decode and validate the value using the corresponding generated message class. Treat context as input from the browser. Authenticate the person through the bearer token, and check their permission for the case and any item named in the context. A backend that serves the same view for every context can ignore the field.

### Demo validation and receipts

In `backend/src/data2ui_backend/samples/context.py`, both RPCs accept the example schema for `DEMO-2001`. The decoder checks the type URL, a 1 KiB payload limit, the selected ID (`part-a` or `part-b`) and a local path of at most 200 characters. It rejects unknown types, invalid bytes, unknown parts and invalid paths with `INVALID_ARGUMENT`. Requests without context still use the original case store.

Each part has separate section IDs and saved steps. The route belongs to the current request. `WatchCase` adds the decoded fields to a copy of the view for that stream. A successful `SubmitInput` returns the re-encoded fields in the `demo-review-context` trailer. The example interceptor reads these receipts for comparison. Both are demo diagnostics. Other backends can omit them and keep the same service contract.

## Checklist of rules

Check your backend against this list. It summarizes the comments in the proto file.

1. **First response at once.** `WatchCase` sends the current state as its first message. A case without an assessment, or one that your backend does not know yet, is not an error: you send a `CaseView` without sections. Never answer with `NOT_FOUND` in this situation: after that, the web UI does not ask again by itself.
2. **Always the whole state.** With every change, you send the whole new `CaseView`. You may skip intermediate states. The web UI draws only a few times per second.
3. **Heartbeat.** If nothing changes, you send a `WatchCaseResponse` without `view` at least every 30 seconds. After 75 seconds of silence, the web UI reconnects.
4. **Ending the stream.** You may end the stream at any time; the web UI then reconnects. A stream must not outlive its token or the permission. When the token expires, you end the stream with `UNAUTHENTICATED`. When the person loses access, you end it with `PERMISSION_DENIED`. The web UI ends the stream itself when the operator closes the case, when the panel gets a new token or context, or when the tab has been in the background for more than 30 seconds.
5. **Stable IDs.** `Section.id` is unique within the case. It stays the same as long as only values change: this way the operator keeps a comment they have started. A new assessment gets new IDs. `Step.id` is unique within the section. The web UI never shows IDs and never shortens them.
6. **Feedback per person.** `Feedback` is the only section that differs from person to person. Each person gets only their own rating.
7. **Respond only after saving.** `SubmitInput` responds once the input is saved. The response is empty. Everyone who has the case open gets the new state through `WatchCase`.
8. **Twice acts like once.** After 10 seconds without a response, the web UI gives up. The operator can then send the same input again. If a step is already in the requested state, nothing changes, not even who completed it. A `FeedbackInput` replaces the previous rating of this person.
9. **Plain text and typed data.** The web app owns rendering. Timestamps are absolute (UTC) and display in the operator’s time zone. Calendar inputs carry local dates and times. The frontend determines the order of the data types. Several sections of the same data type stay in your order.
10. **Keep to the size limits.** A message has at most 4 MiB, an ID at most 100 characters. The web UI rejects larger messages. It then says "The assistant sent more data than allowed. Trying again." and tries again after about 15 seconds. It shows at most 20 sections, 200 entries per list and 5000 characters per text, unless the web app sets other values. The web UI cuts off the rest: the oldest entries for measurements and in the history, the last ones in other presets. An oversized control is rejected as a whole so its value and options stay intact. [Limits and crashes](limits.md) has more on this.
11. **Protect yourself.** The limits of the web UI protect only the browser. Your backend limits calls and open streams itself. Above its limits, it answers with `RESOURCE_EXHAUSTED`.
12. **Size is only a request.** `CaseView.size` is usually empty. If you set it, always send `name` and pixels together: the backend does not know what the web app allows. You agree on the names with the web app. A name that the web app does not know has no effect. The pixels are between 200 and 4000. 0 means: fill the surrounding element in this direction. A size request takes effect when it changes. Repeating it in every state does no harm. The web UI accepts at most six changes per minute, unless the web app sets another value. In between, the web UI remembers the newest size request. [Controlling the size](size.md) describes what the web app does with it.
13. **Only extend the contract.** New fields and new data types are possible at any time. Older web UIs skip them. Field numbers and types of existing fields never change. If that is not enough, a package `v2` is created. [Adding a data type](data-types.md) describes how a data type is added.

## Error codes

These codes apply to both calls. The right column shows what the web UI does for `WatchCase`.

| Code                 | When you send it                                      | What the web UI does                                                                                                                                                                                                    |
| -------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `UNAUTHENTICATED`    | The token is missing, invalid or expired.             | If the stream has already delivered a state, it reconnects silently with the token that is current by then. Otherwise it says "Your session has expired. Please sign in again." and tries again after about 15 seconds. |
| `PERMISSION_DENIED`  | The person may not see this case.                     | It clears the display and says "You do not have permission to see this case." It does not try again by itself.                                                                                                          |
| `INVALID_ARGUMENT`   | The request is invalid, for example an empty case ID. | It clears the display and says "The assistant cannot show anything for this case." It does not try again by itself.                                                                                                     |
| `RESOURCE_EXHAUSTED` | There are too many calls.                             | It says "The assistant is overloaded. Trying again." The next attempt follows after about 15 seconds.                                                                                                                   |
| `UNAVAILABLE`        | The backend is temporarily unavailable.               | It says "No connection to the assistant. Trying again." and tries again after about 1 second. The interval doubles up to 15 seconds.                                                                                    |

For `WatchCase`, this also applies:

- The web UI treats `NOT_FOUND` and `UNIMPLEMENTED` like `INVALID_ARGUMENT`. For a case without an assessment, you therefore never send `NOT_FOUND`, but the empty `CaseView`.
- It treats every other code like `UNAVAILABLE`.
- As long as it keeps trying, the last state stays visible.
- If a stream has already delivered a state and ends without an error or with `UNAVAILABLE`, the first new attempt is silent. The message "No connection to the assistant. Trying again." appears if that attempt fails too.
- A new token in `[accessToken]` on the panel starts a new attempt at once, whatever the code was. After `PERMISSION_DENIED`, `INVALID_ARGUMENT`, `NOT_FOUND` and `UNIMPLEMENTED`, the panel waits for a new token or a change of endpoint, case or context.

For `SubmitInput`, the web UI repeats nothing by itself. The operator reads a message, and a tick they set jumps back. When the operator tries again, the web UI sends the token that is current by then.

| Code                  | When you send it                                                                                     | What the operator reads                  |
| --------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `INVALID_ARGUMENT`    | The input is missing or outside the allowed range: `stars` 1 to 5, `comment` at most 500 characters. | "Not saved. Please try again."           |
| `FAILED_PRECONDITION` | The section, requested component or step has changed.                                                | "Not saved. Please try again."           |
| `RESOURCE_EXHAUSTED`  | The person sends too many inputs.                                                                    | "Too many inputs. Please wait a moment." |
| any other code        | Also: no response after 10 seconds.                                                                  | "Not saved. Please try again."           |

The messages in these tables are the default texts. The web app can change them with `texts`, see [Changing the design](design.md).

## Transport

- The panel uses gRPC-Web text mode (`application/grpc-web-text`). The example backend accepts both text and binary gRPC-Web.
- HTTP/2 all the way to the browser works best. Over HTTP/1.1, a browser keeps at most six connections per host open. Each visible case takes up one of them, and each input briefly needs one more: more than five visible cases do not work this way. A separate host name for the backend does not remove this limit; it only prevents the streams from holding up the other requests of the web app.
- If the backend uses a different origin (scheme, host or port) from the web app, allow the web app's origin with CORS. Allow `POST` and request headers such as `content-type`, `authorization`, `x-grpc-web`, `x-user-agent` and `grpc-timeout`, plus any headers added by interceptors. Expose the response headers `grpc-status`, `grpc-message` and `grpc-status-details-bin`. If the web app sets `withCredentials: true`, allow credentials and name the web app's origin explicitly.

## Token and permission

The web UI sends the token of the signed-in person with every call, in the header `authorization: Bearer <token>`. This applies to `WatchCase` and to `SubmitInput`.

- The token comes from the web app: from the input `[accessToken]` on the panel or, without this input, from the function `accessToken` in `provideData2ui`. The web UI asks this function again before every call. [Getting started](getting-started.md) describes both ways.
- If the web app provides no token, the header is missing.
- When the panel gets a new token in `[accessToken]`, the web UI ends the running stream and calls `WatchCase` again with the new token at once.

Your backend does this for every call, for reading as well as for writing:

1. Read the token from the header `authorization`. If the header is missing or does not start with `Bearer`, answer with `UNAUTHENTICATED`.
2. Verify the token: signature, issuer, audience and expiry. For a JWT, you use the keys of your identity provider. Until then, trust nothing in the token. If a check fails, answer with `UNAUTHENTICATED`.
3. Read the person from the token. The messages never contain the person.
4. Check whether this person may see this case. If not, answer with `PERMISSION_DENIED`.
5. End a running stream when its token expires or the person loses access, see rule 4.

In the Python example, `auth.py` is the place for steps 1 to 3. Both calls get the person from there:

```py
PEOPLE = {
    "demo-token": "Demo operator",
    "demo-token-ana": "Ana",
    "demo-token-ben": "Ben",
    "demo-token-guest": "Guest",
}


def current_person(ctx: RequestContext) -> str:
    """The person behind the token. Never read the person from the message itself."""
    scheme, _, token = (ctx.request_headers.get("authorization") or "").partition(" ")
    person = PEOPLE.get(token.strip()) if scheme.lower() == "bearer" else None
    if person is None:
        raise ConnectError(Code.UNAUTHENTICATED, "The token is missing, unknown or expired")
    return person
```

These tokens are invented. The example only looks them up in a table. It verifies no signature, issuer, audience or expiry. In a real backend, you replace `PEOPLE` with the checks from step 2.

## The Python example

The example is in `backend/`. It needs Python 3.12 or later and uv. It uses `connectrpc` 0.13, `protobuf-py` 0.7 and `uvicorn`. You import `protobuf-py` as `protobuf`. It is not the `protobuf` package from Google. The server is an ASGI app and speaks gRPC-Web itself. A proxy such as Envoy is not needed.

| File in `backend/src/data2ui_backend/` | Content                                                                             |
| -------------------------------------- | ----------------------------------------------------------------------------------- |
| `auth.py`                              | `current_person`: reads the bearer token and returns the person                     |
| `server.py`                            | `Data2UiBackend` with `watch_case` and `submit_input`, plus `may_see`               |
| `store.py`                             | `CaseStore`: the state of each case, the rating of each person, waiting for changes |
| `limit.py`                             | `PerMinute`: limits the inputs per person                                           |
| `demo.py`, `samples/`                  | invented assessments; they replace the assistant                                    |
| `web.py`, `container.py`               | also serve the built demo in the container                                          |

`backend/tests/test_server.py` checks what the contract promises: the sign-in, the errors, the limits and the heartbeat. `npm run test:backend` runs all tests in `backend/tests`.

In `server.py`, both calls start with `_admit`. `_admit` gets the person from `current_person`. If the token is missing or unknown, the answer is `UNAUTHENTICATED`. If an ID is missing or has more than 100 characters, it is `INVALID_ARGUMENT`. If `may_see` does not allow the case, it is `PERMISSION_DENIED`. After that, `watch_case` counts the person's open streams and passes on every state:

```py
    async def watch_case(
        self, request: WatchCaseRequest, ctx: RequestContext
    ) -> AsyncIterator[WatchCaseResponse]:
        person = self._admit(ctx, request.case_id)
        if self._streams[person] >= STREAMS_PER_PERSON:
            raise ConnectError(Code.RESOURCE_EXHAUSTED, "Too many open cases")
        self._streams[person] += 1
        try:
            # Without a change, `None` comes: it becomes the empty message, the heartbeat.
            async for view in self._store.watch(request.case_id, person, KEEPALIVE_SECONDS):
                yield WatchCaseResponse(view=view)
        finally:
            self._streams[person] -= 1
            if not self._streams[person]:
                del self._streams[person]
```

`CaseStore.watch` first returns the current state, then every new one. Whoever reads slowly skips intermediate states. If nothing changes for 30 seconds, it returns `None`.

`set_step` in `store.py` shows how the same input twice acts like once:

```py
    def set_step(
        self, case_id: str, section_id: str, step_id: str, done: bool, person: str
    ) -> None:
        def change(view: CaseView) -> None:
            steps = _content(view, section_id, NextSteps).steps
            step = next((s for s in steps if s.id == step_id), None)
            if step is None:
                raise InputRejectedError("This step no longer exists")
            if step.done == done:
                # The same input again: whoever completed the step first stays recorded.
                return
            step.done = done
            step.done_by = person if done else ""
            step.done_at = Timestamp.now() if done else None

        self.update(case_id, change)
```

`update` copies the state, applies the change and calls `save`. `save` wakes all streams that wait for this case. If the section is missing, `_content` raises an `InputRejectedError`. `submit_input` turns it into `FAILED_PRECONDITION`.

## What the example does not do

The example is not a backend for production. You solve these points yourself:

| Topic        | In the example                                                                                                                                                                                                               | In a real backend                                                                                            |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Sign-in      | `current_person` accepts four invented tokens and verifies no signature, issuer, audience or expiry.                                                                                                                         | You verify the token from `authorization` and read the person from it. Otherwise you send `UNAUTHENTICATED`. |
| Permission   | `may_see` returns `False` only for the person "Guest". All others see every case.                                                                                                                                            | You check the permission of this person for this case.                                                       |
| Open streams | The example checks token and permission only when the stream starts.                                                                                                                                                         | You end the stream when the token expires or the person loses access.                                        |
| Assessments  | `demo.py` and `samples/` invent them.                                                                                                                                                                                        | Whatever receives the assistant's assessments calls `store.save(view)`.                                      |
| Storage      | Everything is in the memory of one process.                                                                                                                                                                                  | With several processes, you need shared storage that passes changes on to all of them.                       |
| Limits       | 60 inputs per minute and 20 open streams per person (`INPUTS_PER_MINUTE`, `STREAMS_PER_PERSON`). It does not check the size of a message.                                                                                    | You set your own values and keep to the 4 MiB.                                                               |
| Transport    | Started with `npm run backend`, it speaks HTTP/1.1. A browser then keeps at most six connections open. With inputs, that is enough for five visible panels. Its development CORS settings allow the local demo on port 4320. | You need HTTP/2 all the way to the browser. With a separate host name, you set the CORS headers.             |

## Try your backend with the demo

Run `npm run dev` and open `http://localhost:4320/samples/endpoint`. Try `localhost:5090` for a direct connection to the Python example, or enter a trusted gRPC-Web base address such as `https://grpc.example.com/api`. Select **Connect** to send `WatchCase` for `CONTROL-Switch` and toggle the switch to send `SubmitInput`. This sample always uses the invented token `demo-token`.

The development server allows direct browser calls from HTTP origins on `localhost`, `127.0.0.1` and `[::1]` on port 4320. The container serves the app and API on the same origin. For your own backend, configure CORS for the web app's origin or use a same-origin proxy.

**Use app default** returns to the demo's proxy. By default, `proxy.conf.json` forwards `/rhein.data2ui.v1.Data2UiService` to `http://localhost:5090`. To point all samples that inherit this setting at your backend, follow these steps.

1. Start your backend. It offers the service directly under `/rhein.data2ui.v1.Data2UiService`, without a path in front.
2. Enter its address in `proxy.conf.json` as `target`.
3. Start only the demo with `npm run start`. You do not need the Python example from `npm run dev` now.
4. Open `http://localhost:4320/samples/panel`.

Keep in mind:

- The demo sends the invented token `demo-token`. If your backend verifies the token, return a valid one from `accessToken` in `src/app/app.config.ts`. Otherwise the demo says "Your session has expired. Please sign in again." The samples `/samples/token` and `/samples/endpoint` set their own example tokens.
- The demo asks for fixed case IDs: `DEMO-2001` to `DEMO-2004`, `DEMO-SIZE` and `DEMO-FLOOD`. If your backend has no assessment for one of them and follows rule 1, the demo says "There is no assessment for this case yet." Enter your own case IDs in `src/app/samples/panel.ts`.
- To compare, start the Python example alone with `npm run backend`. If you connect your own web app to it, send one of the tokens from `auth.py`. With `demo-token`, `demo-token-ana` and `demo-token-ben` you see every case. `demo-token-guest` gets `PERMISSION_DENIED`, a missing or unknown token `UNAUTHENTICATED`.
