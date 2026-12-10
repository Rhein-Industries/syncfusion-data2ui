# Einbauen

`@rhein/syncfusion-data2ui` ist ein Angular-Paket für Web-Apps mit Angular und Syncfusion. Es zeigt die Auswertung des Assistenten zu einem Case mit Syncfusion-Komponenten und hält sie per gRPC-Web aktuell. Diese Anleitung führt dich vom Tarball zum laufenden Panel.

## Voraussetzungen

Die Web-App braucht diese Pakete. Das Paket nennt sie als Peer-Abhängigkeiten.

| Paket                                                                               | Version                 |
| ----------------------------------------------------------------------------------- | ----------------------- |
| `@angular/core`, `@angular/common`                                                  | ab 22.3.0, unter 22.4.0 |
| `@syncfusion/ej2-angular-buttons`, `-charts`, `-grids`, `-inputs`, `-notifications` | ^35.2.12                |
| `@bufbuild/protobuf`                                                                | ^2.17.0                 |
| `@connectrpc/connect`, `@connectrpc/connect-web`                                    | ^2.3.2                  |

Der Bereich für Angular ist eng. Das Paket fängt Abstürze mit `@boundary` ab. Angular kennzeichnet den zugehörigen Typ `ErrorDetails` als Developer Preview. Für Angular 22.4 braucht es eine neue Version des Pakets.

## Installieren

Das Paket ist die Datei `rhein-syncfusion-data2ui-0.1.0.tgz`. Im Repository erzeugt `npm run build` sie im Ordner `dist`.

```bash
npm install ./rhein-syncfusion-data2ui-0.1.0.tgz
```

- Fehlt in der Web-App ein Paket aus der Tabelle oben, installiere es mit.
- Das CSS des Pakets steckt in den Komponenten. Du bindest keine CSS-Datei ein.
- Im installierten Paket liegen auch der Vertrag (`proto/rhein/data2ui/v1/data2ui.proto`) und diese Anleitungen (`guides`).

## Einmal einstellen

Du stellst Adresse und Anmeldung einmal in `app.config.ts` ein. Importiere dort nur aus `@rhein/syncfusion-data2ui/config`: Dieser Einstieg enthält keinen Syncfusion-Code. `provideData2ui` nimmt ein Objekt oder eine Funktion. In der Funktion kannst du `inject` verwenden.

```ts
import { type ApplicationConfig, Injectable, inject, signal } from '@angular/core';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';

/** Steht hier für den Anmeldedienst der Web-App. */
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

| Angabe         | Bedeutung                                                                                                                                                      | Ohne Angabe              |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| `baseUrl`      | Adresse des gRPC-Web-Endpunkts                                                                                                                                 | der Host der Web-App     |
| `accessToken`  | Funktion, die das Token der angemeldeten Person liefert, auch als Promise. Das Paket ruft sie vor jedem Aufruf auf und sendet `Authorization: Bearer <Token>`. | kein Token               |
| `interceptors` | weitere Schritte vor jedem Aufruf, etwa für eigene Header                                                                                                      | keine                    |
| `fetch`        | eigenes `fetch`, etwa mit `credentials: 'include'` für Cookies auf einem anderen Host                                                                          | das `fetch` des Browsers |
| `limits`       | Grenzen für Tempo und Menge, siehe [Grenzen und Abstürze](grenzen.md)                                                                                          | die Standardwerte        |
| `design`       | Reihenfolge, Titel und eigene Komponenten, siehe [Design anpassen](design.md)                                                                                  | das Aussehen des Pakets  |

Du kannst `provideData2ui` auch in die `providers` einer Komponente setzen. Dann gilt es nur für diese Stelle. Was die Stelle nicht angibt, übernimmt sie von weiter aussen. Setze je Stelle ein einziges `provideData2ui`.

## Panel einsetzen

Du setzt `<data2ui-case-panel>` in ein `div` und gibst ihm die Case-ID des Incidents.

```ts
import { Component, input } from '@angular/core';
import { Data2uiCasePanel } from '@rhein/syncfusion-data2ui';

@Component({
  selector: 'app-case-page',
  imports: [Data2uiCasePanel],
  template: `
    <div class="assistant">
      <data2ui-case-panel [caseId]="caseId()" />
    </div>
  `,
  // Das div bestimmt den Platz. Was nicht hineinpasst, scrollt im Panel.
  styles: `
    .assistant {
      width: 520px;
      height: 560px;
    }
  `,
})
export class CasePage {
  /** Die Case-ID des Incidents. Hier kommt sie aus der Route. */
  readonly caseId = input.required<string>();
}
```

- Das Panel verbindet sich, bleibt aktuell und verbindet sich nach einem Unterbruch neu.
- Ändert sich `caseId`, baut das Panel alles für den neuen Case neu auf.
- Das Panel füllt das `div` aus. Sein Inhalt ändert seine Grösse nie. Gib dem `div` darum eine Höhe. Mehr dazu und zu den Eingaben `[sizes]`, `locked` und `[(size)]` steht in [Grösse steuern](groesse.md).

Lade die Seite mit dem Panel erst, wenn jemand sie öffnet:

1. Speichere die Komponente in einer eigenen Datei, etwa `case-page.ts`.
2. Trage sie mit `loadComponent` in die Routen ein: `{ path: 'case/:caseId', loadComponent: () => import('./case-page').then((m) => m.CasePage) }`.
3. Kommt die Case-ID wie hier aus der Route, richte den Router mit `withComponentInputBinding()` ein. Dann füllt er `caseId`.
4. Importiere in Dateien der Startseite nie aus `@rhein/syncfusion-data2ui`. `app.config.ts` importiert nur aus `@rhein/syncfusion-data2ui/config`.

Der Grund: `@rhein/syncfusion-data2ui` enthält Syncfusion-Code für Button, CheckBox, Grid, Rating, TextArea, Message und Skeleton. Importiert die Startseite daraus, lädt der Browser diesen Code schon beim Start. Mit `loadComponent` lädt er ihn erst mit der Seite des Panels. Das Diagramm lädt das Paket selbst erst, wenn ein Case Messwerte hat.

## Was die Web-App schon hat

Das Paket bringt kein Syncfusion-Theme, keine Spracheinstellung und keinen Lizenzschlüssel mit. Es gilt, was die Web-App dafür schon eingerichtet hat.

| Thema   | Was das Paket nutzt                                                                                  | Was du tust                                   |
| ------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| Theme   | die Styles von Button, CheckBox, TextArea, Rating, Card, Badge, Message, Skeleton und Grid           | nichts, wenn die Web-App das ganze Theme lädt |
| Sprache | die Kultur und die Texte, die in der Web-App für Syncfusion gesetzt sind (`setCulture`, `L10n.load`) | nichts                                        |
| Lizenz  | den Schlüssel, den die Web-App registriert hat. Ohne Schlüssel zeigt Syncfusion ein Testbanner.      | nichts                                        |

Lädt die Web-App die Styles einzeln, kommen die Grundlagen dieser Komponenten dazu: base, input, tooltip, popup, spinner und pager. Die ganze Liste steht im Repository in `src/syncfusion.css`. Für das Diagramm lädt die Demo kein CSS. Seine Farben stellst du über `design.chart` ein, siehe [Design anpassen](design.md). Die Texte des Pakets für den Operator sind deutsch und fest.

## Transport

Jedes sichtbare Panel hält eine Verbindung zum Backend offen. Über HTTP/1.1 hält ein Browser höchstens sechs Verbindungen je Host offen, und jede Eingabe braucht kurz eine weitere. Sorge darum für eines von beiden:

- Der Weg vom Backend bis zum Browser läuft über HTTP/2.
- Das Backend bekommt einen eigenen Hostnamen, und `baseUrl` nennt ihn. Die Grenze von fünf sichtbaren Panels bleibt damit bestehen; die Streams halten dann aber die übrigen Anfragen der Web-App nicht auf. Für den Browser ist das ein anderer Ursprung: Das Backend muss der Web-App den Zugriff mit CORS erlauben, siehe [Backend bauen](backend.md).

Leitet ein Proxy die Aufrufe weiter, führt er den Pfad `/rhein.data2ui.v1.Data2UiService` zum Backend. Ein Tab im Hintergrund gibt seine Verbindung nach 30 Sekunden frei. Er verbindet sich neu, sobald er wieder sichtbar ist.

## Die vier Einstiege

Das Paket hat vier Einstiege. Jede Stelle importiert nur aus dem, den sie braucht.

| Import aus                           | Enthält                                                                                                                                                                                                                                                                                                            | Wofür                                                 |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| `@rhein/syncfusion-data2ui`          | `Data2uiCasePanel`, `Data2uiCaseView`, `Data2uiFrame`; die Typen `Data2uiSize`, `Data2uiSizes`, `Dimensions`, `Kind`, `OperatorInput`, `SendInput`; aus dem Vertrag `CaseView`, `CaseViewSchema`, `Section`, `SectionSchema`, `SubmitInputRequest`, `SubmitInputRequestSchema`, `Data2UiService`, `Tickets_Status` | die Seite mit dem Panel                               |
| `@rhein/syncfusion-data2ui/config`   | `provideData2ui`, `DATA2UI_CONFIG`, `DEFAULT_LIMITS`, `resolveLimits`; die Typen `Data2uiConfig`, `Data2uiLimits`, `Data2uiDesign`                                                                                                                                                                                 | Einstellungen, auch auf der Startseite                |
| `@rhein/syncfusion-data2ui/section`  | `SectionComponent`, `SEND_INPUT`, `TimePipe`, `asHtml`, `failureText`, `TooManyInputsError`; die Typen `SectionInput`, `OperatorInput`, `SendInput`, `DataOf`, `Kind`                                                                                                                                              | eigene Abschnitte, siehe [Design anpassen](design.md) |
| `@rhein/syncfusion-data2ui/examples` | `EXAMPLES`, `exampleView`                                                                                                                                                                                                                                                                                          | Beispieldaten je Datentyp, für Tests                  |

## Ohne gRPC-Web

`Data2uiCaseView` zeigt Daten, die du auf einem anderen Weg bekommst. Du gibst ihr die Ansicht in `[view]` und in `[send]` eine Funktion, die eine Eingabe speichert. Grösse, Grenzen und Design gelten wie beim Panel.

```ts
import { JsonPipe } from '@angular/common';
import { Component, signal } from '@angular/core';
import { clone, create } from '@bufbuild/protobuf';
import { CaseViewSchema, Data2uiCaseView, type OperatorInput, type SendInput } from '@rhein/syncfusion-data2ui';

/** Woher die Daten kommen, ist Data2UI egal. Hier stehen sie im Code. */
const START = create(CaseViewSchema, {
  caseId: 'BEISPIEL',
  sections: [
    { id: 'a', content: { case: 'briefing', value: { text: 'Dieser Eintrag ist bereit zur Prüfung.' } } },
    {
      id: 'b',
      content: {
        case: 'nextSteps',
        value: {
          steps: [
            { id: '1', text: 'Details prüfen' },
            { id: '2', text: 'Case schliessen' },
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
    <p>Letzte Eingabe: {{ last() | json }}</p>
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
   * Speichert die Eingabe und gibt den neuen Stand über `view` zurück: Erst er zeigt, was gilt.
   * Schlägt das Promise fehl, springt der Haken zurück und der Operator sieht eine Meldung.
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

Den neuen Stand gibst du über `view` zurück: Erst er zeigt, was gilt. Schlägt das Promise von `send` fehl, nimmt der Abschnitt die Eingabe zurück und der Operator liest eine Meldung.

## Funktioniert es?

Öffne die Seite mit dem Panel und prüfe diese Punkte der Reihe nach.

1. **Ohne Backend.** Antwortet unter der Adresse niemand, zeigt das Panel zwei Platzhalter und dann «Keine Verbindung zum Assistenten. Neuer Versuch läuft.» Der Rest der Seite bleibt bedienbar. Das Panel versucht es weiter: zuerst nach rund 1 Sekunde, dann mit doppeltem Abstand bis 15 Sekunden.
2. **Mit Backend.** Die Meldung verschwindet beim nächsten Versuch, und die Abschnitte erscheinen. Hat das Backend zur Case-ID nichts, liest du «Zu diesem Case gibt es noch keine Auswertung.» Auch dann steht die Verbindung.
3. **Aufruf.** Im Netzwerk-Tab des Browsers bleibt ein Aufruf an `/rhein.data2ui.v1.Data2UiService/WatchCase` offen. Er trägt den Header `Authorization`, wenn `accessToken` ein Token liefert.
4. **Live.** Öffne denselben Case in zwei Fenstern und hake unter «Next Steps» einen Schritt ab. Der Haken erscheint in beiden.
5. **Aussehen.** Jeder Abschnitt ist eine Card im Theme der Web-App. Es erscheint kein Testbanner von Syncfusion.

Liest du eine andere Meldung, hilft diese Tabelle. Alle Meldungen stehen in [Grenzen und Abstürze](grenzen.md).

| Meldung im Panel                                     | Ursache                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| «Zu diesem Case kann der Assistent nichts anzeigen.» | Das Backend meldet `INVALID_ARGUMENT`, `NOT_FOUND` oder `UNIMPLEMENTED`, oder unter der Adresse antwortet ein anderer Server mit HTTP 404. Antwortet ein Proxy mit HTTP 403, lautet die Meldung «Für diesen Case fehlt dir die Berechtigung.» Das Panel versucht es nicht erneut. Ohne `baseUrl` ruft das Panel den Host der Web-App auf. Prüfe `baseUrl` und den Proxy. |
| «Die Anmeldung ist abgelaufen. Bitte neu anmelden.»  | Das Backend meldet `UNAUTHENTICATED`. Prüfe, was `accessToken` liefert.                                                                                                                                                                                                                                                                                                  |
| «Für diesen Case fehlt dir die Berechtigung.»        | Das Backend meldet `PERMISSION_DENIED`. Das Panel versucht es nicht erneut.                                                                                                                                                                                                                                                                                              |

Für Punkt 2 genügt das Python-Beispiel. Im Repository startet `npm run backend` es auf Port 5090. Dazu brauchst du uv. Das Beispiel liefert Auswertungen zu `DEMO-2001` bis `DEMO-2003`. Eine Case-ID, die es nicht kennt, bekommt eine leere Ansicht. Lass dafür `baseUrl` weg und leite im Entwicklungsserver der Web-App den Pfad `/rhein.data2ui.v1.Data2UiService` an `http://localhost:5090` weiter.

## Weiter

- [Grösse steuern](groesse.md): Platz festlegen; was Assistent und Operator ändern dürfen.
- [Grenzen und Abstürze](grenzen.md): Tempo und Menge begrenzen; was bei einem Absturz geschieht.
- [Design anpassen](design.md): Theme, CSS-Variablen, Titel, Reihenfolge, eigene Komponenten.
- [Backend bauen](backend.md): der Vertrag und das Python-Beispiel.
- [Datentyp ergänzen](datentyp.md): ein neuer Datentyp vom Proto bis zur Komponente.
