# Data2UI

Data2UI heisst: Der Assistent liefert Daten, und die Web-App zeichnet sie mit ihren eigenen Syncfusion-Komponenten. Dieses Repository enthält dafür das Angular-Paket `@rhein/syncfusion-data2ui`: Es zeigt die Auswertung des Assistenten zu einem Case und hält sie per gRPC-Web aktuell. Dazu kommen eine Demo, ein Beispiel-Backend in Python und der Vertrag zwischen Web-UI und Backend.

`Web-UI (die Web-App mit diesem Paket) <── gRPC-Web ──> Backend <── Auswertung ── Assistent`

- Zwischen Web-UI und Backend gilt der Vertrag `proto/rhein/data2ui/v1/data2ui.proto`.
- Der Weg vom Assistenten zum Backend ist nicht Teil des Vertrags. In diesem Repository erfindet das Beispiel-Backend die Auswertungen selbst.

## Starten

Du brauchst Node.js 24 (mindestens 24.15) und uv. Das Backend verlangt Python ab 3.12 (`backend/pyproject.toml`). uv startet das Backend, die Tests des Backends und die Python-Plugins von `npm run proto`.

```bash
npm install
npm run dev
```

`npm run dev` startet das Backend und die Demo zusammen.

| Adresse                 | Was dort läuft                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `http://localhost:4320` | Die Demo. Diese Adresse öffnest du im Browser.                                                                            |
| `http://localhost:5090` | Das Beispiel-Backend mit gRPC-Web. Der Entwicklungsserver der Demo leitet die Aufrufe dorthin weiter (`proxy.conf.json`). |

Die Demo nutzt das Paket dabei direkt aus dem Quellcode. Eine Änderung unter `projects/data2ui/src` wirkt sofort.

## Docker

```bash
docker compose up --build
```

Danach öffnest du `http://localhost:8080`.

- Es läuft ein Container. Darin liefert das Beispiel-Backend auch die gebaute Demo aus.
- Der Build baut zuerst das Paket und dann die Demo gegen das gebaute Paket, so wie die Web-App es installiert.
- Der Container ist zum Ansehen und Ausprobieren da, nicht für den Betrieb. Der Server spricht HTTP/1.1 ohne TLS, prüft keine Anmeldung und hält alles im Arbeitsspeicher.
- Ist die Umgebungsvariable `SYNCFUSION_LICENSE` beim Aufruf nicht gesetzt, baut der Befehl ohne Lizenzschlüssel. Syncfusion zeigt dann ein Testbanner. Wie du mit Schlüssel baust, steht im Kommentar am Anfang des `Dockerfile`. Die Datei `syncfusion-license.txt` kommt nicht in den Build (`.dockerignore`).

## Befehle

| Befehl               | Zweck                                                                                  |
| -------------------- | -------------------------------------------------------------------------------------- |
| `npm run dev`        | Backend (Port 5090) und Demo (Port 4320) zusammen starten                              |
| `npm run start`      | nur die Demo starten                                                                   |
| `npm run backend`    | nur das Beispiel-Backend starten                                                       |
| `npm test`           | alle Tests: das Paket mit Vitest (`test:web`), das Backend mit pytest (`test:backend`) |
| `npm run build`      | das Paket bauen und als `dist/rhein-syncfusion-data2ui-0.1.0.tgz` packen               |
| `npm run build:demo` | das Paket bauen, dann die Demo gegen das gebaute Paket bauen (`dist/demo`)             |
| `npm run proto`      | den Vertrag prüfen und den Code für Paket und Backend neu erzeugen                     |
| `npm run docker`     | dasselbe wie `docker compose up --build`                                               |

## Was die Demo zeigt

| Seite                | Adresse          | Inhalt                                                                                                                                                                                                    |
| -------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| «So funktioniert es» | `/`              | Links die Daten vom Backend, rechts die Darstellung. Du änderst die Daten und siehst die Wirkung. Darunter steht der Weg der Daten. Braucht kein Backend.                                                 |
| «Beispiele»          | `/beispiele/…`   | Sechs Beispiele: «In ein div einbauen», «Grösse steuern», «Tempo und Menge begrenzen», «Abstürze abfangen», «Design anpassen», «Ohne gRPC-Web». Jedes läuft auf der Seite und zeigt darunter seinen Code. |
| «Datentypen»         | `/datentypen`    | Jeder Datentyp mit seinen Daten und seiner Darstellung. Braucht kein Backend.                                                                                                                             |
| «Anleitungen»        | `/anleitungen/…` | Die sechs Anleitungen aus `projects/data2ui/guides`.                                                                                                                                                      |

## Wo was liegt

| Pfad                                   | Inhalt                                                                                                                                                                                         |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `projects/data2ui/src`                 | Das Paket: Komponenten, Verbindung und Grenzen. Unter `sections/` liegen die Komponenten der Datentypen.                                                                                       |
| `projects/data2ui/guides`              | Die Anleitungen. Sie liegen auch im Paket und erscheinen in der Demo.                                                                                                                          |
| `src/app`                              | Die Demo. Unter `samples/` liegt der Code der Beispiele.                                                                                                                                       |
| `backend/src/data2ui_backend`          | Das Beispiel-Backend. `server.py`, `store.py` und `limit.py` erfüllen den Vertrag. `demo.py` und `samples/` erfinden die Daten. `web.py` und `container.py` liefern im Container die Demo aus. |
| `proto/rhein/data2ui/v1/data2ui.proto` | Der Vertrag. Seine Kommentare nennen Transport, Anmeldung, Fehler und Umfang.                                                                                                                  |
| `Dockerfile`, `compose.yaml`           | Die Demo in einem Container.                                                                                                                                                                   |

- `projects/data2ui/src/gen` und `backend/src/rhein` sind aus dem Vertrag erzeugt. Ändere sie nie von Hand. `npm run proto` erzeugt sie neu.
- `src/syncfusion.ts` und `src/syncfusion.css` stellen für die Demo Sprache und Theme von Syncfusion ein. Das Paket bringt beides nicht mit.

## Das Paket

`npm run build` baut das Paket nach `dist/data2ui` und packt es zu `dist/rhein-syncfusion-data2ui-0.1.0.tgz`. Diese Datei installierst du in der Web-App:

```bash
npm install ./rhein-syncfusion-data2ui-0.1.0.tgz
```

- Das Paket heisst `@rhein/syncfusion-data2ui` und hat die Version 0.1.0.
- Der Build legt auch den Vertrag (`proto/`) und die Anleitungen (`guides/`) in das Paket.
- Das Paket bringt kein Syncfusion-Theme, keine Spracheinstellung und keinen Lizenzschlüssel mit. Es gelten die der Web-App.
- `npm run build:demo` verlinkt `dist/data2ui` nach `node_modules/@rhein/syncfusion-data2ui`. Die Demo entsteht dann aus dem gebauten Paket, nicht aus dem Quellcode.

Die Übersicht für die Web-App steht in [projects/data2ui/README.md](projects/data2ui/README.md). Diese Datei liegt auch im Paket. Die Anleitungen:

| Anleitung                                                  | Inhalt                                                           |
| ---------------------------------------------------------- | ---------------------------------------------------------------- |
| [Einbauen](projects/data2ui/guides/einbauen.md)            | vom Tarball zum laufenden Panel                                  |
| [Grösse steuern](projects/data2ui/guides/groesse.md)       | wer die Grösse des Panels ändern darf                            |
| [Grenzen und Abstürze](projects/data2ui/guides/grenzen.md) | Grenzen für Tempo und Menge, und was bei einem Absturz geschieht |
| [Design anpassen](projects/data2ui/guides/design.md)       | Theme, CSS, Titel, Reihenfolge und eigene Komponenten            |
| [Backend bauen](projects/data2ui/guides/backend.md)        | was ein Backend nach dem Vertrag erfüllen muss                   |
| [Datentyp ergänzen](projects/data2ui/guides/datentyp.md)   | eine neue Art von Daten in Vertrag, Paket und Backend            |

## Versionen und Lizenzschlüssel

| Teil                                   | Version in diesem Repository                                                                                                                                              |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js                                | 24, mindestens 24.15. Das verlangt die Angular CLI 22.3.1 (`package-lock.json`).                                                                                          |
| Angular                                | 22.3. Das Paket verlangt ab 22.3.0 und unter 22.4.0. Es fängt Abstürze mit `@boundary` ab. Angular kennzeichnet den zugehörigen Typ `ErrorDetails` als Developer Preview. |
| Syncfusion EJ2                         | 35.2. Das Paket verlangt `^35.2.12`.                                                                                                                                      |
| TypeScript                             | 6.0                                                                                                                                                                       |
| Python                                 | ab 3.12. Der Container nutzt 3.13.                                                                                                                                        |
| `connectrpc`, `protobuf-py`, `uvicorn` | 0.13, 0.7, 0.56                                                                                                                                                           |

Ohne Lizenzschlüssel zeigt Syncfusion ein Testbanner. Für Docker gilt der Abschnitt «Docker». So aktivierst du den Schlüssel lokal:

1. Lege den Schlüssel in die Datei `syncfusion-license.txt` im Projektordner, oder setze die Umgebungsvariable `SYNCFUSION_LICENSE`. Die Datei steht in `.gitignore`.
2. Führe `npx syncfusion-license activate` aus.
3. Lösche den Ordner `.angular/cache` und starte `npm run dev` neu. Sonst liefert der Entwicklungsserver weiter die alte Kopie ohne Schlüssel.

## Was das Beispiel-Backend nicht leistet

Das Beispiel zeigt, wie ein Backend den Vertrag erfüllt. Für den Betrieb fehlt:

- **Anmeldung:** Es prüft kein Token. `current_person` in `server.py` gibt immer denselben Namen zurück.
- **Berechtigung:** `may_see` erlaubt jeder Person jeden Case.
- **Auswertungen:** `demo.py` und `samples/` erfinden sie. Im echten Backend ruft der Empfänger der Auswertungen `store.save()` auf.
- **Speicher:** Alles liegt im Arbeitsspeicher eines Prozesses. Eingaben der Operatoren gehen bei einem Neustart verloren.
- **Transport:** Der Server spricht HTTP/1.1 ohne TLS. Darüber hält ein Browser höchstens sechs Verbindungen je Host offen. Jedes sichtbare Panel belegt eine, und jede Eingabe braucht kurz eine weitere: Mehr als fünf sichtbare Panels gehen so nicht.

Was ein echtes Backend erfüllen muss, steht in [Backend bauen](projects/data2ui/guides/backend.md).
