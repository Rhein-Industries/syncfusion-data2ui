# Data2UI

Data2UI means: the assistant delivers data, and the web app draws it with its own Syncfusion components. The assistant never sends a finished user interface.

This repository contains the Angular package `@rhein/syncfusion-data2ui`. It shows the assistant's assessment of a case and keeps it up to date over gRPC-Web. The repository also contains a demo, an example backend in Python, and the contract between the web UI and the backend.

<p align="center">
  <img src="docs/images/panel.png" width="460" alt="The panel with a briefing, next steps to tick, a chart of pending items with a limit, and key facts">
</p>

## Choosing a branch

| Branch    | Intended use                                                         |
| --------- | -------------------------------------------------------------------- |
| `main`    | Current integration, built with Angular 21.2.5 and TypeScript 5.9.3  |
| `develop` | Angular 22.3.3 development and upgrade testing with TypeScript 6.0.2 |
| `initial` | Original implementation for reference                                |

Use `main` for the current partner app. Both active branches include the context demo and use Syncfusion 32.2 and ngx-grpc 3.1.2. Each branch tests its own package in Angular 21 and 22 applications.

## What you get

```html
<div style="width: 520px; height: 560px">
  <data2ui-case-panel [caseId]="caseId()" [accessToken]="token()" />
</div>
```

- **A live panel.** It connects to the backend, stays up to date and reconnects after an interruption.
- **Seven data types.** Briefing, next steps, measurements, key facts, history, tickets and a rating. The operator can tick steps and send a rating.
- **Sign-in with a bearer token.** You pass the token to the component. The panel sends it to the backend with every call as `Authorization: Bearer <token>`. When the token changes, the panel reconnects with the new one at once.
- **Optional context from the web app.** Tell the backend which item or route the operator is viewing using your own Protobuf message. See [Send context from the web app](projects/data2ui/guides/getting-started.md#send-context-from-the-web-app).
- **Optional controls.** Measurements and tickets use tables by default. The demo registers the [Syncfusion chart and grid](projects/data2ui/guides/getting-started.md#optional-chart-and-grid) separately.
- **Error reporting.** Bind `(data2uiError)` to handle typed watch and save failures in your app or NgRx store.
- **Two languages.** The texts of the package are available in English (the default) and German. You can also set your own.
- **Control stays with the web app.** You decide on size, limits and design. If a section crashes, the other sections and the page keep running.
- **Use without gRPC-Web.** `<data2ui-case-view>` shows data that you get in another way.

This is the path of the data:

```text
Web UI (the web app with this package) <── gRPC-Web ──> backend <── assessment ── assistant
```

- The contract `proto/rhein/data2ui/v1/data2ui.proto` applies between the web UI and the backend.
- The path from the assistant to the backend is not part of the contract. In this repository, the example backend invents the assessments itself.

To use the package in your web app, read [Getting started](projects/data2ui/guides/getting-started.md). To try the demo, read on.

## What it looks like

**The assistant delivers data, the web app draws it.** The first page of the demo shows both sides. Change the data on the left, or tick a step on the right.

<img src="docs/images/how-it-works.png" width="820" alt="The data from the backend as JSON on the left, and the sections drawn from it on the right">

| Design                                                                                                                                   | Crashes                                                                                                                                     |
| :--------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------ |
| Your Syncfusion theme applies. Titles, order and components can be replaced.                                                             | A section has crashed. The other section and the page keep running.                                                                         |
| <img src="docs/images/design.png" width="400" alt="The same case with custom CSS, other titles and an own component for the next steps"> | <img src="docs/images/crash.png" width="400" alt="A crashed section shows a message and a button to try again, the section above it stays"> |

| Size                                                                                                                 | Bearer token                                                                                                                                   |
| :------------------------------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------- |
| The panel (solid line) stays inside its div (dashed line). You decide which sizes are allowed.                       | The backend knows who is asking. Without permission, the panel shows nothing but this message.                                                 |
| <img src="docs/images/size.png" width="400" alt="The panel in the size large, with buttons for the two named sizes"> | <img src="docs/images/token.png" width="400" alt="A person without permission sees the message: You do not have permission to see this case."> |

**Limits.** On the left, the backend sends 100 states per second with 2000 facts each. The panel draws one per second and shows five facts. On the right, the fourth input within a minute is refused.

<img src="docs/images/limits.png" width="820" alt="Two panels: one shortens a flood of data, the other refuses an input because there were too many">

## Start the demo

Use Node.js 24.15 or later in the 24.x series and uv. The backend requires Python 3.12 or later (`backend/pyproject.toml`). uv runs the backend, the backend tests and the Python plugins of `npm run proto`.

```bash
npm install
npm run dev
```

`npm run dev` starts the backend and the demo together.

| Address                 | What runs there                                                                                                     |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `http://localhost:4320` | The demo. Open this address in the browser.                                                                         |
| `http://localhost:5090` | The example backend with gRPC-Web. The development server of the demo forwards the calls to it (`proxy.conf.json`). |

In this mode, the demo uses the package directly from the source code. A change under `projects/data2ui/src` takes effect at once.

## Docker

```bash
docker compose up --build
```

Then open `http://localhost:8080`.

- One container runs. In it, the example backend also serves the built demo.
- Docker first builds the package, then the demo. The demo uses the built package, the way a web app installs it.
- The container is for viewing and trying things out, not for production. The server speaks HTTP/1.1 without TLS, accepts only invented tokens and keeps everything in memory.
- If the environment variable `SYNCFUSION_LICENSE` is not set when you run the command, it builds without a license key. Syncfusion then shows a trial banner. The comment at the top of the `Dockerfile` explains how to build with a key. The file `syncfusion-license.txt` is not part of the build (`.dockerignore`).

## Commands

| Command               | Purpose                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------ |
| `npm run dev`         | start the backend (port 5090) and the demo (port 4320) together                                  |
| `npm run start`       | start only the demo                                                                              |
| `npm run backend`     | start only the example backend                                                                   |
| `npm test`            | run Vitest package tests and pytest backend tests                                                |
| `npm run build`       | build the package and pack it as `dist/rhein-syncfusion-data2ui-0.3.0.tgz`                       |
| `npm run build:demo`  | build the package, then build the demo against the built package (`dist/demo`)                   |
| `npm run test:demo`   | exercise the current production demo in headless Chromium after `npm run build:demo`             |
| `npm run test:compat` | pack the library, install it in clean Angular 21 and 22 apps, and check the minimal installation |
| `npm run proto`       | check the contract and regenerate the code for the package and the backend                       |
| `npm run docker`      | the same as `docker compose up --build`                                                          |

### Checking a release

Run `npx playwright install chromium` once or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to a local Chromium executable. Then run `npm run test:compat`. To check just one configuration, append `-- 21`, `-- 22` or `-- minimal`.

Each configuration installs the same Angular 21 build of the package outside the repository with strict peer checks. Angular compiles the demo with the installed declarations and no source aliases. Both full configurations run the library tests and compile [an NgRx host](scripts/compat/ngrx.ts) against the installed library. The minimal Angular 21 app omits both optional Syncfusion modules and their registration. All three run the same live gRPC-Web checks in Chromium, including context, saves, permission errors and recovery. The test starts its own backend on a free port.

### Upgrading the host app

The host dependency checks in `scripts/verify-package.mjs` run outside the library. The published package has no NgRx or toast dependency.

| Host    | Angular | NgRx   | TypeScript | Zone.js | Notifications in the host |
| ------- | ------- | ------ | ---------- | ------- | ------------------------- |
| Current | 21.2.5  | 21.0.1 | 5.9.3      | 0.15.1  | `ngx-toastr` 20.0.5       |
| Upgrade | 22.3.3  | 22.0.1 | 6.0.2      | 0.16.0  | `ngx-toastr` omitted      |

`ngx-toastr` 20.0.5 requires Angular 21. Before updating the host to Angular 22, use a release that declares Angular 22 support or migrate those notifications. Upgrade the NgRx packages together. Keep strict peer checks enabled. Both configurations use Syncfusion 32.2, ngx-grpc 3.1.2 and grpc-web 1.5.0.

## What the demo shows

| Page           | Address       | Content                                                                                                                                                                                                                                                  |
| -------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "How it works" | `/`           | The data from the backend on the left, the result on the right. You change the data and see the effect. The path of the data is shown below. Needs no backend.                                                                                           |
| "Samples"      | `/samples/…`  | Eight samples: "Put it into a div", "Pass the bearer token", "Send part and route context", "Control the size", "Limit rate and volume", "Contain crashes", "Change the design", "Without gRPC-Web". Each one runs on the page and shows its code below. |
| "Data types"   | `/data-types` | Every data type with its data and how it is drawn. Needs no backend.                                                                                                                                                                                     |
| "Guides"       | `/guides/…`   | The six guides from `projects/data2ui/guides`.                                                                                                                                                                                                           |

The demo sends the invented token `demo-token` (`src/app/app.config.ts`). In the sample "Pass the bearer token" you switch between several tokens.

Open `/samples/context`, choose a part and apply the context. Each part has its own checklist. Tick a step to compare the request and the backend receipt for both `WatchCase` and `SubmitInput`. Expand **Protobuf payload** for the type URL and bytes. Select **Use current route** and then **Open details** to send the new Angular path automatically.

## Where things are

| Path                                   | Content                                                                                                                                                                                             |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `projects/data2ui/src`                 | The package: components, connection and limits. The components of the data types are under `sections/`. The texts for the operator are in `texts.ts`, in English and German.                        |
| `projects/data2ui/guides`              | The guides. They are also part of the package and appear in the demo.                                                                                                                               |
| `src/app`                              | The demo. The code of the samples is under `samples/`.                                                                                                                                              |
| `backend/src/data2ui_backend`          | The example backend. `server.py`, `auth.py`, `store.py` and `limit.py` fulfill the contract. `demo.py` and `samples/` invent the data. `web.py` and `container.py` serve the demo in the container. |
| `proto/rhein/data2ui/v1/data2ui.proto` | The contract. Its comments describe transport, sign-in, errors and size limits.                                                                                                                     |
| `Dockerfile`, `compose.yaml`           | The demo in a container.                                                                                                                                                                            |

- `projects/data2ui/src/gen` and `backend/src/rhein` are generated from the contract. Never change them by hand. `npm run proto` regenerates them.
- `demo/proto` defines the sample's own context. The same command regenerates `src/app/samples/gen` and `backend/src/example`. These files stay out of the npm package.
- `src/syncfusion.ts` and `src/syncfusion.css` set the Syncfusion culture (`en-GB`) and theme for the demo. The package ships neither.

## The package

`npm run build` builds the package into `dist/data2ui` and packs it as `dist/rhein-syncfusion-data2ui-0.3.0.tgz`. Install this file in your web app:

```bash
npm install ./rhein-syncfusion-data2ui-0.3.0.tgz
```

- The package is called `@rhein/syncfusion-data2ui` and has version 0.3.0.
- The build also puts the contract (`proto/`) and the guides (`guides/`) into the package.
- The package ships its own texts for the operator. It ships no Syncfusion theme, no Syncfusion culture and no license key. Those of the web app apply.
- `npm run build:demo` links `dist/data2ui` to `node_modules/@rhein/syncfusion-data2ui`. The demo is then built from the built package, not from the source code.

The overview for web apps is in [projects/data2ui/README.md](projects/data2ui/README.md). That file is also part of the package. The guides:

| Guide                                                         | Content                                                      |
| ------------------------------------------------------------- | ------------------------------------------------------------ |
| [Getting started](projects/data2ui/guides/getting-started.md) | from the tarball to a running panel                          |
| [Controlling the size](projects/data2ui/guides/size.md)       | who may change the size of the panel                         |
| [Limits and crashes](projects/data2ui/guides/limits.md)       | limits for rate and volume, and what happens in a crash      |
| [Changing the design](projects/data2ui/guides/design.md)      | theme, CSS, titles, order and your own components            |
| [Building the backend](projects/data2ui/guides/backend.md)    | what a backend must do to fulfill the contract               |
| [Adding a data type](projects/data2ui/guides/data-types.md)   | a new data type in the contract, the package and the backend |

## Versions and license key

| Part                                   | Version in this repository                   |
| -------------------------------------- | -------------------------------------------- |
| Node.js                                | 24                                           |
| Angular                                | 21.2.5 on `main`, 22.3.3 in the upgrade test |
| Syncfusion EJ2                         | 32.2                                         |
| TypeScript                             | 5.9.3 on `main`, 6.0.2 in the upgrade test   |
| `ngx-grpc`                             | 3.1.2                                        |
| Python                                 | 3.12 or later. The container uses 3.13.      |
| `connectrpc`, `protobuf-py`, `uvicorn` | 0.13, 0.7, 0.56                              |

The npm registry marks `@ngx-grpc` 3.1.2 as unmaintained. It stays pinned for compatibility. The message adapter and status mapping live in `grpc-message.ts` and `rpc-errors.ts`, with transport in `client.ts`.

Without a license key, Syncfusion shows a trial banner. For Docker, see the section "Docker". To activate the key locally:

1. Put the key into the file `syncfusion-license.txt` in the project folder, or set the environment variable `SYNCFUSION_LICENSE`. The file is listed in `.gitignore`.
2. Run `npx syncfusion-license activate`.
3. Delete the folder `.angular/cache` and restart `npm run dev`. Otherwise the development server keeps serving the old copy without the key.

## What the example backend does not do

The example shows how a backend fulfills the contract. For production, this is missing:

- **Sign-in:** `auth.py` reads the bearer token but accepts only invented ones: `demo-token`, `demo-token-ana`, `demo-token-ben` and `demo-token-guest`. A missing or unknown token gets `UNAUTHENTICATED`. The example verifies no signature, issuer, audience or expiry. A real backend must.
- **Permission:** `may_see` in `server.py` refuses only the guest (`demo-token-guest`). Everyone else may see every case.
- **Assessments:** `demo.py` and `samples/` invent them. In a real backend, the part that receives the assessments calls `store.save()`.
- **Storage:** Everything is in the memory of one process. Operator inputs are lost on a restart.
- **Transport:** The server speaks HTTP/1.1 without TLS. Over HTTP/1.1, a browser keeps at most six connections per host open. Each visible panel takes up one, and each input briefly needs another. More than five visible panels are therefore not possible.

To test your own web app against the example backend, send one of the invented tokens.

[Building the backend](projects/data2ui/guides/backend.md) describes what a real backend must do.
