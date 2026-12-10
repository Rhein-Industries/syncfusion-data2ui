# Grenzen und Abstürze

Data2UI zeigt Daten, die ein Backend und ein Assistent liefern. Zu viele, zu grosse oder fehlerhafte Daten dürfen die Web-App nicht bremsen und nicht zum Absturz bringen. Diese Anleitung nennt die Grenzen und zeigt, wie du sie einstellst. Sie sagt, was bei einem Absturz geschieht und was nicht abgeschirmt ist. Die Demo zeigt beides unter «Beispiele»: «Tempo und Menge begrenzen» und «Abstürze abfangen».

## Grenzen

Jedes Panel zählt für sich. Die Grenzen gelten für `<data2ui-case-panel>` und für `<data2ui-case-view>`. Nur `bytesPerMessage` wirkt allein in `<data2ui-case-panel>`, weil nur dieses eine Verbindung hat.

| Grenze                 | Standard               | Was darüber geschieht                                                                                                                                                                                                     |
| ---------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `redrawsPerSecond`     | 2                      | Das Panel zeichnet höchstens so oft neu. Zwischenstände fallen weg. Der neueste Stand erscheint immer.                                                                                                                    |
| `inputsPerMinute`      | 30                     | Weitere Eingaben sendet das Panel nicht. Es zählen die letzten 60 Sekunden.                                                                                                                                               |
| `sizeChangesPerMinute` | 6                      | Den ersten Grössenwunsch des Assistenten erfüllt das Panel sofort, danach höchstens einen alle 10 Sekunden (60 geteilt durch den Wert). Dazwischen merkt es sich den neuesten Wunsch. Siehe [Grösse steuern](groesse.md). |
| `sections`             | 20                     | Weitere Abschnitte erscheinen nicht. Es zählen nur Abschnitte, die das Design zeigt.                                                                                                                                      |
| `entries`              | 200                    | Längere Listen werden gekürzt. Bei Messwerten und im Verlauf bleiben die neuesten Einträge, überall sonst die ersten.                                                                                                     |
| `characters`           | 5000                   | Längere Texte enden nach so vielen Zeichen mit «…». Kennungen bleiben ganz.                                                                                                                                               |
| `bytesPerMessage`      | 4 MiB, Angabe in Bytes | Der Stream endet, bevor der Browser die Nachricht liest. Das Panel verbindet sich neu.                                                                                                                                    |

In `<data2ui-case-panel>` fallen Zwischenstände weg, bevor Angular davon erfährt. Angular prüft die Seite darum nicht bei jedem Stand. In `<data2ui-case-view>` bremst erst die Anzeige: Jeder Stand, den du an `[view]` gibst, erreicht Angular. Eigene Komponenten bekommen die schon gekürzten Daten.

## Grenzen einstellen

Du setzt Grenzen mit `provideData2ui`, im selben Aufruf wie Adresse und Anmeldung (siehe [Einbauen](einbauen.md)). In `app.config.ts` gelten sie für die ganze App:

```ts
import type { ApplicationConfig } from '@angular/core';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';

export const appConfig: ApplicationConfig = {
  providers: [provideData2ui({ baseUrl: 'https://data2ui.example.com', limits: { characters: 2000 } })],
};
```

In den `providers` einer Komponente gelten sie nur für diese Komponente und alles darin:

```ts
import { Component, input } from '@angular/core';
import { Data2uiCasePanel } from '@rhein/syncfusion-data2ui';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';

@Component({
  selector: 'app-case-summary',
  imports: [Data2uiCasePanel],
  // Gilt nur für diese Komponente. Adresse und Anmeldung kommen weiter aus app.config.ts.
  providers: [provideData2ui({ limits: { redrawsPerSecond: 1, entries: 5, inputsPerMinute: 3 } })],
  template: `<data2ui-case-panel [caseId]="caseId()" />`,
  // Das Element der Komponente bestimmt den Platz des Panels.
  host: { style: 'display: block; height: 400px' },
})
export class CaseSummary {
  readonly caseId = input.required<string>();
}
```

- Eine Stelle übernimmt jede Grenze, die sie nicht selbst setzt, von weiter aussen. In `CaseSummary` gelten damit die drei eigenen Werte, `characters: 2000` aus der App und sonst die Standardwerte.
- Verwende je Stelle genau einen Aufruf von `provideData2ui`. Zwei Aufrufe im selben `providers` werden nicht zusammengeführt: Es gilt nur der letzte.
- Jeder Wert muss grösser als 0 sein. `Infinity` hebt eine Grenze auf.
- Einen ungültigen Wert meldet das Paket in der Konsole. Dann gilt der Standardwert, nicht der Wert von weiter aussen.

## Was der Operator sieht

Über einer Grenze liest der Operator einen festen deutschen Text des Pakets oder nichts. Die Texte lassen sich nicht ändern.

| Grenze                              | Anzeige                                                                                                                                                                     |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `redrawsPerSecond`                  | Keine Meldung. Die Anzeige wechselt seltener und endet beim neuesten Stand.                                                                                                 |
| `inputsPerMinute`                   | «Zu viele Eingaben. Bitte kurz warten.» Bei Next Steps springt der Haken zurück. Beim Feedback bleibt die Eingabe stehen, und der Operator kann sie später nochmals senden. |
| `sizeChangesPerMinute`              | Keine Meldung. Das Panel wechselt die Grösse seltener.                                                                                                                      |
| `sections`, `entries`, `characters` | Unter den Abschnitten steht «Sehr lange Inhalte sind gekürzt.»                                                                                                              |
| `bytesPerMessage`                   | «Der Assistent hat mehr Daten geschickt als erlaubt. Neuer Versuch läuft.» Der letzte Stand bleibt stehen.                                                                  |

## Was abgeschirmt ist

Ein Absturz in der Anzeige bleibt im Panel. Die Seite der Web-App läuft weiter.

| Schutz                            | Wirkung                                                                                                                                                                                                                                                                                   |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fehlergrenze je Abschnitt         | Jeder Abschnitt steht in einer Fehlergrenze von Angular (`@boundary`). Stürzt er beim Zeichnen ab, steht an seiner Stelle «Dieser Teil lässt sich nicht anzeigen.» mit der Schaltfläche «Nochmals versuchen». Sein Titel und die anderen Abschnitte bleiben stehen.                       |
| Fehlergrenze um den ganzen Inhalt | Scheitert die Anzeige ausserhalb eines Abschnitts, etwa weil die Daten als Ganzes unbrauchbar sind, steht im Rahmen «Der Assistent lässt sich gerade nicht anzeigen.» mit derselben Schaltfläche. Die Seite um das Panel läuft weiter. Die Verbindung bleibt offen.                       |
| Neuer Versuch von selbst          | Ändern sich die Daten eines abgestürzten Teils, versucht er es von selbst nochmals. Das geschieht höchstens dreimal je Minute und Panel. Ausnahme: Stürzt in `<data2ui-case-panel>` der Teil ab, der die Verbindung hält, gibt es keinen Versuch von selbst. Die Schaltfläche geht immer. |
| Abgrenzung im Layout              | Der Rahmen hat `contain: strict`. Sein Inhalt bestimmt nie seine Grösse. Er verschiebt und überdeckt nichts ausserhalb. Was nicht hineinpasst, scrollt im Rahmen. Wer `contain` überschreibt, gibt diesen Schutz auf. Mehr in [Grösse steuern](groesse.md).                               |
| CSS des Pakets                    | Jede Regel des Pakets hängt an einer Klasse, die mit `d2-` beginnt. Sie trifft nichts ausserhalb des Panels. Fast alle Regeln haben das kleinste Gewicht (`:where`): Eine Regel der Web-App, die eine Klasse nennt, geht vor. Die drei Ausnahmen nennt [Design anpassen](design.md).      |
| Geprüfte Daten                    | Die eingebauten Abschnitte prüfen ihre Daten, bevor Syncfusion sie bekommt. Ein Messpunkt ohne Zeit oder ohne gültige Zahl fällt weg.                                                                                                                                                     |

## Was nicht abgeschirmt ist

Die Fehlergrenzen fangen nur Fehler beim Zeichnen, etwa im Konstruktor oder im Template einer Komponente. Der Rahmen trennt nur das Layout. Er ist kein iframe: Data2UI läuft im selben Thread und im selben Dokument wie die Web-App.

- Fehler in Event-Handlern, etwa bei `(click)` in einer eigenen Komponente.
- Fehler in Promises und Timern.
- Fehler in Callbacks von Syncfusion. Syncfusion zeichnet in eigenen Timern. Gib Syncfusion in eigenen Komponenten darum nur geprüfte Daten.
- Rechenzeit. Eine Endlosschleife oder eine teure Berechnung in einer eigenen Komponente blockiert den ganzen Tab.
- CSS von aussen. Die Regeln der Web-App gelten auch im Panel. Das ist gewollt, denn so wirkt das Theme der Web-App.

Bei den ersten drei Punkten läuft die Seite weiter, aber im Panel erscheint keine Meldung. Fehler in Event-Handlern meldet Angular dem `ErrorHandler`. Fehler in Promises und Timern erreichen ihn nur, wenn die Web-App das eingerichtet hat: mit Zone.js oder mit `provideBrowserGlobalErrorListeners()`.

## Abstürze melden

Jeden abgefangenen Absturz meldet Angular dem `ErrorHandler` der Web-App. Du erfährst so von dem Absturz, obwohl die Seite weiterläuft.

- Hat der `ErrorHandler` die Methode `onViewError`, ruft Angular `onViewError(error, details)` auf. `handleError` ruft es dann für diesen Absturz nicht auf.
- Sonst ruft Angular `handleError(error)` auf.
- Ein dauerhaft defekter Teil meldet seinen Fehler nicht bei jedem Stand. Er meldet ihn beim Absturz und nach jedem neuen Versuch, der wieder scheitert. Von selbst geschieht das höchstens dreimal je Minute und Panel.

| Wert                                                     | Inhalt                                                                                                 |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `error`                                                  | Der Fehler. War der geworfene Wert kein `Error`, steckt er in `error.cause`.                           |
| `details.declarationType`, `details.declarationInstance` | Komponente, in der der Fehler auftrat, und ihre Instanz. Das kann eine interne Klasse des Pakets sein. |
| `details.boundary.type`                                  | Komponente, in deren Template die Fehlergrenze steht. Bei Data2UI ist das eine Klasse des Pakets.      |
| `details.boundary.reset`                                 | Funktion, die den abgefangenen Teil neu zeichnet, wie «Nochmals versuchen».                            |

Willst du diese Abstürze getrennt protokollieren, ergänze `onViewError` in deinem `ErrorHandler`:

```ts
import { type ErrorDetails, ErrorHandler, Injectable } from '@angular/core';

@Injectable()
export class AppErrorHandler implements ErrorHandler {
  handleError(error: unknown): void {
    console.error(error);
  }

  // Abstürze, die eine Fehlergrenze abgefangen hat. handleError ruft Angular dafür nicht auf.
  onViewError(error: Error, details: ErrorDetails): void {
    console.error('Anzeige abgestürzt, die Seite läuft weiter', details.boundary?.type.name, error);
  }
}
```

Angular kennzeichnet den Typ `ErrorDetails` als Developer Preview. `onViewError` kann sich darum mit einer neuen Angular-Version ändern. Das Paket verlangt Angular ab 22.3.0 und unter 22.4.0, siehe [Einbauen](einbauen.md).

## Verbindung

`<data2ui-case-panel>` hält je Case einen Stream offen. Fällt er aus, zeigt das Panel eine Meldung und verbindet sich neu.

| Zustand              | Auslöser                                                                         | Der Operator liest                                                         | Neuer Versuch                                     |
| -------------------- | -------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------- |
| Aufbau               | Noch kein Stand da                                                               | Platzhalter statt Text                                                     | –                                                 |
| Keine Verbindung     | Jeder andere Fehler, etwa Netz weg oder `UNAVAILABLE`, und ein Stream, der endet | «Keine Verbindung zum Assistenten. Neuer Versuch läuft.»                   | Nach 1 s, dann je doppelt so lang, höchstens 15 s |
| Überlastet           | `RESOURCE_EXHAUSTED`                                                             | «Der Assistent ist gerade überlastet. Neuer Versuch läuft.»                | Nach 15 s                                         |
| Nachricht zu gross   | Mehr als `bytesPerMessage`                                                       | «Der Assistent hat mehr Daten geschickt als erlaubt. Neuer Versuch läuft.» | Nach 15 s                                         |
| Anmeldung abgelaufen | `UNAUTHENTICATED`                                                                | «Die Anmeldung ist abgelaufen. Bitte neu anmelden.»                        | Nach 15 s. Jeder Versuch fragt `accessToken` neu. |
| Keine Berechtigung   | `PERMISSION_DENIED`                                                              | «Für diesen Case fehlt dir die Berechtigung.»                              | Keiner                                            |
| Ungültige Anfrage    | `INVALID_ARGUMENT`, `NOT_FOUND`, `UNIMPLEMENTED`                                 | «Zu diesem Case kann der Assistent nichts anzeigen.»                       | Keiner                                            |

- Jede Wartezeit schwankt zufällig um bis zu 25 Prozent. So fragen nicht alle Panels im selben Augenblick an.
- Endet ein Stream, der schon einen Stand geliefert hat, ist der erste neue Versuch still. Das gilt für «Keine Verbindung» und «Anmeldung abgelaufen». Die Meldung erscheint, wenn auch dieser Versuch scheitert.
- Hat ein solcher Stream mindestens 10 s gehalten, beginnt die Wartezeit wieder bei 1 s. Ein Lebenszeichen allein zählt nicht als Stand.
- Der letzte Stand bleibt unter der Meldung sichtbar. Die Meldung verschwindet mit dem nächsten Stand.
- Bei «Keine Berechtigung» und «Ungültige Anfrage» verschwindet der letzte Stand. Ein neuer Versuch folgt erst mit einer anderen Case-ID oder wenn das Panel neu entsteht.
- Verbindungsfehler stehen als Warnung in der Konsole (`Data2UI: Verbindung unterbrochen`). Der `ErrorHandler` bekommt sie nicht.

## Tabs im Hintergrund und HTTP/1.1

- Liegt ein Tab länger als 30 s im Hintergrund, schliesst das Panel seinen Stream. Der letzte Stand bleibt stehen. Sobald der Tab wieder sichtbar ist, verbindet sich das Panel neu. Auch ein neues Panel wartet mit dem Verbinden, bis sein Tab sichtbar ist.
- Bleibt das Backend 75 s still, baut das Panel den Stream neu auf. Der Vertrag verlangt vom Backend mindestens alle 30 s ein Lebenszeichen.
- Über HTTP/1.1 hält ein Browser höchstens sechs Verbindungen je Host offen. Jeder sichtbare Case belegt eine davon, und jede Eingabe braucht kurz eine weitere. Nutze darum HTTP/2 bis zum Browser. Ein eigener Hostname für das Backend hebt die Grenze nicht auf, hält aber die übrigen Anfragen der Web-App frei. Mehr in [Einbauen](einbauen.md).

## Das Backend schützt sich selbst

Alle Grenzen dieser Anleitung schützen den Browser. Das Backend schützen sie nicht: Wer es direkt aufruft, umgeht sie. Das Backend muss sich selbst schützen. Das Python-Beispiel zeigt, wo:

| Datei                                   | Schutz                                                                                                                                                                                                                                                                                 |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `backend/src/data2ui_backend/limit.py`  | `PerMinute` zählt die Aufrufe je Person. `take` erlaubt höchstens `limit` Aufrufe in jeder Zeitspanne von einer Minute.                                                                                                                                                                |
| `backend/src/data2ui_backend/server.py` | `_admit` bestimmt bei jedem Aufruf die Person und prüft Kennungen (höchstens 100 Zeichen) und Berechtigung. `submit_input` erlaubt je Person höchstens 60 Eingaben je Minute (`INPUTS_PER_MINUTE`). `watch_case` erlaubt je Person höchstens 20 offene Streams (`STREAMS_PER_PERSON`). |

Bei zu vielen Eingaben oder zu vielen Streams antwortet das Beispiel mit `RESOURCE_EXHAUSTED`. Bei `WatchCase` zeigt das Panel dann den Zustand «Überlastet». Bei `SubmitInput` liest der Operator «Zu viele Eingaben. Bitte kurz warten.» Anmeldung und Berechtigung sind im Beispiel nur Platzhalter. Mehr in [Backend bauen](backend.md).
