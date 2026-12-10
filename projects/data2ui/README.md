# @rhein/syncfusion-data2ui

`@rhein/syncfusion-data2ui` ist ein Angular-Paket für Web-Apps mit Angular und Syncfusion. Es zeigt die Auswertung des Assistenten zu einem Case: Briefing, Next Steps und weitere Daten. Der Assistent liefert Daten. Das Paket stellt sie mit Syncfusion-Komponenten dar und hält sie per gRPC-Web aktuell.

## Installieren

Das Paket kommt als Datei `rhein-syncfusion-data2ui-0.1.0.tgz`.

```bash
npm install ./rhein-syncfusion-data2ui-0.1.0.tgz
```

- Fehlt in der Web-App ein Paket aus «Voraussetzungen», installiere es mit.
- Du bindest keine CSS-Datei ein. Das CSS des Pakets steckt in den Komponenten.

## Kürzester Einbau

Stelle in `app.config.ts` die Adresse des Backends ein. Importiere dort nur aus `@rhein/syncfusion-data2ui/config`.

```ts
import type { ApplicationConfig } from '@angular/core';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';

export const appConfig: ApplicationConfig = {
  providers: [provideData2ui({ baseUrl: 'https://data2ui.example.com' })],
};
```

Setze dann das Panel in ein `div` und gib ihm die Case-ID.

```ts
import { Component, input } from '@angular/core';
import { Data2uiCasePanel } from '@rhein/syncfusion-data2ui';

@Component({
  selector: 'app-case-page',
  imports: [Data2uiCasePanel],
  // Das div bestimmt den Platz. Was nicht hineinpasst, scrollt im Panel.
  template: `
    <div style="width: 520px; height: 560px">
      <data2ui-case-panel [caseId]="caseId()" />
    </div>
  `,
})
export class CasePage {
  /** Die Case-ID des Incidents. */
  readonly caseId = input.required<string>();
}
```

- Das Panel verbindet sich, bleibt aktuell und verbindet sich nach einem Unterbruch neu.
- Ohne `baseUrl` ruft das Paket den Host der Web-App auf.
- Ohne `accessToken` sendet es kein Token. `accessToken` ist eine Funktion, die das Token der angemeldeten Person liefert.
- Trage die Seite mit dem Panel über `loadComponent` in die Routen ein. Importiert die Startseite aus `@rhein/syncfusion-data2ui`, lädt der Browser den Syncfusion-Code des Pakets schon beim Start.
- Die Schritte im Einzelnen, die Anmeldung mit `inject` und eine Prüfliste stehen in [Einbauen](guides/einbauen.md).

## Was die Web-App steuert

| Thema    | Was gilt                                                                                                                                                                                                      | Anleitung                                 |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| Grösse   | Das Panel füllt sein `div` aus. Sein Inhalt ändert seine Grösse nie. Mit `[sizes]` und `locked` legst du fest, was Assistent und Operator ändern dürfen. Mit `[(size)]` liest und setzt du die Grösse selbst. | [Grösse steuern](guides/groesse.md)       |
| Grenzen  | `limits` begrenzt Tempo und Menge je Panel: Neuzeichnen, Eingaben, Grössenwechsel, Abschnitte, Einträge, Zeichen und Bytes je Nachricht.                                                                      | [Grenzen und Abstürze](guides/grenzen.md) |
| Abstürze | Stürzt ein Abschnitt beim Zeichnen ab, steht an seiner Stelle eine Meldung. Die anderen Abschnitte und die Seite laufen weiter. Dein `ErrorHandler` erfährt davon.                                            | [Grenzen und Abstürze](guides/grenzen.md) |
| Design   | Dein Syncfusion-Theme gilt im Panel, ausser im Diagramm. Mit CSS-Variablen (`--d2-…`), eigenem CSS und `design` änderst du Abstände, Titel, Reihenfolge und Komponenten, mit `design.chart` das Diagramm.     | [Design anpassen](guides/design.md)       |

`limits` und `design` gibst du in `provideData2ui` an. In `app.config.ts` gelten sie für die ganze App, in den `providers` einer Komponente nur für diese Stelle.

## Was im Paket liegt

Nach der Installation liegt das Paket unter `node_modules/@rhein/syncfusion-data2ui`. Die Demo und das Python-Beispiel für das Backend liegen im Repository, nicht im Paket.

| Pfad darin                             | Inhalt                                                                                                                                                                                                                                              |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `README.md`                            | diese Übersicht                                                                                                                                                                                                                                     |
| `guides/`                              | sechs Anleitungen: [Einbauen](guides/einbauen.md), [Grösse steuern](guides/groesse.md), [Grenzen und Abstürze](guides/grenzen.md), [Design anpassen](guides/design.md), [Backend bauen](guides/backend.md), [Datentyp ergänzen](guides/datentyp.md) |
| `proto/rhein/data2ui/v1/data2ui.proto` | der Vertrag zwischen der Web-UI und dem Backend. Wer das Backend baut, erzeugt seinen Code aus dieser Datei.                                                                                                                                        |
| `fesm2022/`, `types/`                  | Code und Typen der vier Einstiege                                                                                                                                                                                                                   |

Du importierst aus vier Einstiegen. Jede Stelle importiert nur aus dem, den sie braucht. Alle Exporte nennt [Einbauen](guides/einbauen.md).

| Import aus                           | Enthält                                                                                                                                                              | Wofür                                  |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| `@rhein/syncfusion-data2ui`          | `Data2uiCasePanel` holt die Daten selbst per gRPC-Web. `Data2uiCaseView` zeigt Daten, die du auf einem anderen Weg bekommst. Dazu Typen und Schemas aus dem Vertrag. | die Seite mit dem Panel                |
| `@rhein/syncfusion-data2ui/config`   | `provideData2ui`, `DEFAULT_LIMITS` und die Typen der Einstellungen. Enthält keinen Syncfusion-Code.                                                                  | Einstellungen, auch auf der Startseite |
| `@rhein/syncfusion-data2ui/section`  | `SectionComponent`, `SEND_INPUT` und Hilfen                                                                                                                          | eigene Komponenten für einen Datentyp  |
| `@rhein/syncfusion-data2ui/examples` | `EXAMPLES`, `exampleView`                                                                                                                                            | Beispieldaten je Datentyp, für Tests   |

## Voraussetzungen

Die Web-App braucht diese Pakete. Das Paket nennt sie als Peer-Abhängigkeiten.

| Paket                                                                               | Version                 |
| ----------------------------------------------------------------------------------- | ----------------------- |
| `@angular/core`, `@angular/common`                                                  | ab 22.3.0, unter 22.4.0 |
| `@syncfusion/ej2-angular-buttons`, `-charts`, `-grids`, `-inputs`, `-notifications` | ^35.2.12                |
| `@bufbuild/protobuf`                                                                | ^2.17.0                 |
| `@connectrpc/connect`, `@connectrpc/connect-web`                                    | ^2.3.2                  |

- Der Bereich für Angular ist eng. Das Paket fängt Abstürze mit `@boundary` ab. Angular kennzeichnet den zugehörigen Typ `ErrorDetails` als Developer Preview. Er kann sich mit einer neuen Angular-Version ändern. Für Angular 22.4 braucht es eine neue Version des Pakets.
- Das Paket bringt kein Syncfusion-Theme, keine Spracheinstellung und keinen Lizenzschlüssel mit. Es gilt, was die Web-App dafür eingerichtet hat. Welche Styles das Theme enthalten muss, steht in [Einbauen](guides/einbauen.md).

## Transport

Das Panel spricht gRPC-Web. Jedes sichtbare Panel hält eine Verbindung zum Backend offen. Über HTTP/1.1 hält ein Browser höchstens sechs Verbindungen je Host offen, und jede Eingabe braucht kurz eine weitere. Sorge darum für eines von beiden:

- Der Weg vom Backend bis zum Browser läuft über HTTP/2.
- Das Backend bekommt einen eigenen Hostnamen, und `baseUrl` nennt ihn. Die Grenze von fünf sichtbaren Panels bleibt damit bestehen; die Streams halten dann aber die übrigen Anfragen der Web-App nicht auf.

Ein Tab im Hintergrund gibt seine Verbindung nach 30 Sekunden frei. Er verbindet sich neu, sobald er wieder sichtbar ist. Proxy und CORS beschreiben [Einbauen](guides/einbauen.md) und [Backend bauen](guides/backend.md).
