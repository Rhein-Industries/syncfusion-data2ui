# Datentyp ergänzen

Du gibst dem Assistenten eine neue Art von Daten. Danach kennen Vertrag, Paket, Beispiel-Backend und Demo den neuen Typ.

Diese Anleitung gilt für die Arbeit in diesem Repository. Mit dem installierten Paket allein geht es nicht, denn der Typ gehört in den Vertrag. Willst du nur einen vorhandenen Typ anders darstellen, reicht eine eigene Komponente in der Web-App: [Design anpassen](design.md).

## Vorhandene Typen

Jeder Typ ist eine Message im Proto und ein Feld im `oneof content` von `Section`. Im Frontend heisst er `Kind`. Sein Name ist der Feldname in camelCase.

| `Kind`         | Feld in `Section.content` | Titel                | Darstellung                                           | Datei in `sections/`                       |
| -------------- | ------------------------- | -------------------- | ----------------------------------------------------- | ------------------------------------------ |
| `briefing`     | `briefing = 2`            | «Briefing»           | Text in Absätzen                                      | `briefing.ts`                              |
| `nextSteps`    | `next_steps = 3`          | «Next Steps»         | Checkliste mit Syncfusion CheckBox, nimmt Eingaben an | `next-steps.ts`                            |
| `measurements` | `measurements = 5`        | «Messwerte»          | Syncfusion Chart mit Linie für den Grenzwert          | `measurements.ts`, `measurements-chart.ts` |
| `facts`        | `facts = 4`               | «Angaben»            | Liste aus Bezeichnung und Wert                        | `facts.ts`                                 |
| `history`      | `history = 7`             | «Verlauf»            | Liste mit Zeitpunkt                                   | `history.ts`                               |
| `tickets`      | `tickets = 6`             | «Tickets»            | Syncfusion Grid                                       | `tickets.ts`                               |
| `feedback`     | `feedback = 8`            | «War das hilfreich?» | Syncfusion Rating und TextArea, nimmt Eingaben an     | `feedback.ts`                              |

Die Zeilen stehen in der Reihenfolge von `TITLES` in `kinds.ts`. So erscheinen die Abschnitte auch auf dem Bildschirm, solange die Web-App mit `design.sections` nichts anderes einstellt. `briefing` und `nextSteps` sind der Kern. Die anderen fünf sind Vorschläge.

## Schritte

Wo kein voller Pfad steht, liegt die Datei unter `projects/data2ui/src/`.

1. Schreibe die Message in `proto/rhein/data2ui/v1/data2ui.proto`. Nimm sie in `Section.content` auf, mit der nächsten freien Feldnummer. Die Tabelle oben zeigt die vergebenen Nummern. Frei ist 9.
2. Führe `npm run proto` aus. Der Befehl prüft das Proto mit `buf lint` und erzeugt den Code für beide Seiten neu: `gen/` für das Paket und `backend/src/rhein/` für das Backend. Er braucht uv. Ändere die erzeugten Dateien nie von Hand.
3. Trage den Titel in `TITLES` in `kinds.ts` ein. Die Stelle im Objekt ist die Stelle auf dem Bildschirm.
4. Schreibe die Komponente in `sections/`. Trage sie in `COMPONENTS` in `registry.ts` ein.
5. Trage ein Beispiel in `EXAMPLES` in `examples.ts` ein. Die Demo-Seite «Datentypen» zeigt es danach von selbst.
6. Sind die Einträge nach Zeit geordnet, nimm den Typ in `CHRONOLOGICAL` in `kinds.ts` auf.
7. Lass das Beispiel-Backend den Typ liefern, in `backend/src/data2ui_backend/demo.py`. DEMO-2001 zeigt alle Typen. In DEMO-2003 enthält jeder Text HTML, und es muss wörtlich erscheinen. Nimm den Typ in DEMO-2001 auf. Liefert das Backend Texte dazu, nimm ihn auch in DEMO-2003 auf.
8. Führe `npm test` aus. Sieh dir den Typ mit `npm run dev` an: auf der Seite «Datentypen» und im Beispiel «In ein div einbauen».
9. Trage den Typ in die Tabelle oben ein. Trage ihn auch bei `sections` und `titles` in [Design anpassen](design.md) ein.

Nach Schritt 2 kennt TypeScript den neuen `Kind`. Der Build schlägt fehl, bis die Schritte 3 bis 5 erledigt sind:

| Datei             | Was fehlt                                                                      | Wer es meldet                                         |
| ----------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------- |
| `kinds.ts`        | Eintrag in `TITLES`                                                            | TypeScript                                            |
| `registry.ts`     | Eintrag in `COMPONENTS`, oder die Komponente passt nicht zu den Daten des Typs | TypeScript                                            |
| `examples.ts`     | Eintrag in `EXAMPLES`, oder das Beispiel passt nicht zur Message               | TypeScript                                            |
| `data2ui.spec.ts` | Titel oder Beispiel zu einem Typ aus dem Proto                                 | Test «jeder Datentyp im Proto hat Titel und Beispiel» |

Die Schritte 6 und 7 prüft niemand. Fehlt der Typ in `CHRONOLOGICAL`, fallen beim Kürzen die neuesten Einträge weg statt der ältesten.

Zu den Tests: Der genannte Test deckt den neuen Typ von selbst ab. `test_demo_data_survives_the_wire` in `backend/tests/test_store.py` prüft die Demo-Daten aus Schritt 7. Hat deine Komponente eigene Logik, schreibe einen Test dazu. `exampleView('…')` aus `examples.ts` liefert die Daten, `isolation.spec.ts` zeigt den Aufbau.

## Beispiel: Kontakte

Der Typ `contacts` nennt die Personen, die der Operator zum Case kontaktieren kann. Die Message im Proto:

```proto
// Wen der Operator zum Case kontaktieren kann, die Hauptkontaktperson zuerst.
message Contacts {
  message Contact {
    string name = 1;
    // Rolle im Case, z. B. «Prüferin».
    string role = 2;
    string phone = 3;
  }
  repeated Contact contacts = 1;
}
```

In `Section.content` kommt die Zeile `Contacts contacts = 9;` dazu. Die Komponente steht in `sections/contacts.ts`:

```ts
import { Component } from '@angular/core';
import { SectionComponent } from '@rhein/syncfusion-data2ui/section';

/** Steht nur hier, damit das Beispiel für sich allein gültig ist. */
interface Contacts {
  contacts: { name: string; role: string; phone: string }[];
}

@Component({
  selector: 'd2-contacts',
  template: `<ol>
    @for (contact of data().contacts; track $index) {
      <li>{{ contact.name }}, {{ contact.role }}: {{ contact.phone }}</li>
    }
  </ol>`,
})
export class ContactsSection extends SectionComponent<Contacts> {}
```

Im Repository weichen zwei Dinge ab, wie in `sections/facts.ts`. `SectionComponent` kommt aus `'../section'`. Der Typ `Contacts` kommt aus `'../gen/rhein/data2ui/v1/data2ui_pb'`, und das `interface` entfällt.

Die Komponente bekommt `sectionId()` und `data()` fertig typisiert. Card und Titel zeichnet `case-content.ts`. Braucht sie eigenes CSS, kommt es in `data2ui.css`: mit einer Klasse, die mit `d2-` beginnt, und in `:where(…)` wie fast alle Regeln dort.

Die übrigen Einträge:

| Wo                                 | Eintrag                                                                                                             |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `kinds.ts`, in `TITLES`            | `contacts: 'Kontakte',`                                                                                             |
| `registry.ts`, in `COMPONENTS`     | `contacts: ContactsSection,`                                                                                        |
| `examples.ts`, in `EXAMPLES`       | `contacts: { contacts: [{ name: 'Demo-Kontakt', role: 'Prüferin', phone: '000 000 00 00' }] },`                      |
| `demo.py`, im Aufruf von `view(…)` | `contacts=Contacts(contacts=[Contacts.Contact(name="Demo-Kontakt", role="Prüferin", phone="000 000 00 00")]),`       |

`registry.ts` importiert dazu `ContactsSection` aus `'./sections/contacts'`. `demo.py` importiert `Contacts` aus `rhein.data2ui.v1.data2ui_pb`.

## Regeln für den Inhalt

Der Kopf der Proto-Datei nennt die Regeln des Vertrags. Für einen neuen Typ heisst das:

- **Der Name beschreibt den Inhalt.** Der Typ heisst nach seinem Inhalt, etwa `Contacts`, nie nach einem UI-Element. Er enthält keine Angaben zu Layout, Farben oder Komponenten.
- **Texte erscheinen nie als HTML.** Sie stammen teils aus einem LLM. Gib sie mit `{{ … }}` aus. Verwende nie `[innerHTML]`. Setzt eine Syncfusion-Eigenschaft ihren Text als HTML ein, gib ihr `asHtml(text)` aus `section.ts`.
- **Kennungen heissen `id` oder enden auf `_id`.** Das Paket erkennt sie am Feldnamen und kürzt sie nie. Die Web-UI zeigt sie nie an. Nenne darum kein Feld so, das der Operator lesen soll. Eine Kennung hat höchstens 100 Zeichen.
- **`Section.id` bleibt gleich, solange sich nur Werte ändern.** Ein unveränderter Abschnitt behält sein Objekt, und ein angefangener Kommentar bleibt stehen. Einträge, zu denen der Operator etwas eingibt, brauchen eine eigene `id`, wie `NextSteps.Step`.
- **Die Grenzen gelten von selbst.** `shorten` in `limits.ts` liest das Schema der Message. Es kürzt jeden Text auf `characters` Zeichen und jede Liste (`repeated`) auf `entries` Einträge, auch in verschachtelten Messages. Zahlen und Zeitpunkte bleiben. Ein Feld vom Typ `map` kürzt es nicht: Nimm `repeated`.
- **Zeitlich geordnete Listen stehen in `CHRONOLOGICAL`.** Im Proto stehen die ältesten Einträge zuerst. Beim Kürzen bleiben dann die neuesten, bei allen anderen Typen die ersten. Das gilt für jede Liste des Abschnitts. Ergänze auch den Satz zum Kürzen im Kopf der Proto-Datei.
- **Zeitpunkte sind `google.protobuf.Timestamp`.** Zeige sie mit der Pipe `d2Time` aus `time-pipe.ts`. Ein fehlender Zeitpunkt ergibt einen leeren Text.
- **Leere Daten sind gültig.** Die Komponente rechnet mit einer leeren Liste und mit fehlenden Feldern. Stürzt sie trotzdem ab, trifft es nur ihren Abschnitt: [Grenzen und Abstürze](grenzen.md).

Nimmt der Typ Eingaben an, kommt eine Message in `SubmitInputRequest.input` dazu. Die Komponente sendet mit `inject(SEND_INPUT)` und zeigt bei einem Fehler `failureText(error)`. Die Grenze `inputsPerMinute` gilt dabei von selbst. Im Backend braucht `submit_input` in `server.py` einen Zweig für die neue Eingabe und `CaseStore` in `store.py` eine Methode, die sie speichert. Dieselbe Eingabe zweimal muss wie einmal wirken. Das Muster ist `sections/next-steps.ts`.

## Stolpersteine mit Syncfusion

Die vorhandenen Typen umgehen diese Fälle. Wie, steht in der genannten Datei in `sections/`.

| Stolperstein                                                                                                  | Was du tust                                                                                | Muster                                |
| ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ------------------------------------- |
| Die CheckBox setzt `label` als HTML ein.                                                                      | Gib ihr `asHtml(text)`.                                                                    | `next-steps.ts`                       |
| Die Timeline behandelt jeden Text zuerst als CSS-Selektor. Ein Eintrag «body» würde die ganze Seite einfügen. | Verwende sie nicht. Der Verlauf ist eine gewöhnliche Liste.                                | `history.ts`                          |
| Ein Button mit `ejs-button` übernimmt `[disabled]` erst beim nächsten Ereignis.                               | Sperre ihn mit `[attr.disabled]`: `''` sperrt, `null` gibt frei.                           | `feedback.ts`                         |
| `(input)` und `(change)` liefern auch das gleichnamige Ereignis des Browsers, ohne Wert.                      | Prüfe den Wert auf `undefined` und übergehe das Ereignis.                                  | `feedback.ts`, `next-steps.ts`        |
| Syncfusion zeichnet in eigenen Timern. Einen Fehler dort fängt keine Fehlergrenze ab.                         | Gib nur geprüfte Daten weiter: gültige Zahlen, vorhandene Zeitpunkte, bekannte Enum-Werte. | `measurements-chart.ts`, `tickets.ts` |
| Rating und TextArea führen ihren Wert beim Bearbeiten selbst.                                                 | Binde nur den gespeicherten Wert an `[value]`. So bleibt der Cursor stehen.                | `feedback.ts`                         |
| Das Chart achtet nur auf die Grösse des Fensters, nicht auf die seines Elements.                              | Beobachte das Element mit einem `ResizeObserver` und rufe `refresh()` auf.                 | `measurements-chart.ts`               |
| Das Chart folgt dem CSS-Theme kaum.                                                                           | Lies Theme und Farbe aus `design.chart`.                                                   | `measurements-chart.ts`               |
| Das Chart-Paket ist gross.                                                                                    | Lade die Komponente erst, wenn ein Case sie braucht.                                       | `measurements.ts`                     |

Brauchst du ein Syncfusion-Paket, das noch fehlt, ändert sich die Lieferung. Das Paket kommt in `peerDependencies` in `projects/data2ui/package.json` und in `dependencies` in der `package.json` des Repositorys. Seine Styles kommen in `src/syncfusion.css` der Demo. Die Web-App muss Paket und Styles nachziehen: Nenne beides in [Einbauen](einbauen.md).

## Kompatibilität

Ein neuer Typ ist jederzeit möglich. Backend und Frontend müssen nicht gleichzeitig wechseln.

- Ein älteres Frontend überspringt einen Abschnitt, dessen Typ es nicht kennt. Die bekannten Abschnitte bleiben. Darunter steht der Hinweis «Weitere Inhalte sind erst nach einem Update sichtbar.» Dass `arrange` den unbekannten Abschnitt überspringt und zählt, prüft der Test «ein Datentyp aus einer neueren Version stört die bekannten nicht» in `data2ui.spec.ts`.
- Hat die Web-App `design.sections` gesetzt, erscheint der neue Typ erst, wenn er dort steht. Einen Hinweis gibt es in diesem Fall nicht.
- Neue Felder in einer bestehenden Message sind erlaubt. Ältere Frontends überspringen sie. Feldnummern und Typen bestehender Felder ändern sich nie.
- Ein neuer Wert in einem bestehenden Enum ist für ein älteres Frontend unbekannt. Die Komponente braucht dafür einen Ersatz, wie «Unbekannt» in `tickets.ts`.
- Reicht das nicht, entsteht ein Paket `v2`.

Die Web-App bekommt den neuen Typ mit dem nächsten Paket aus `npm run build`. Der Vertrag liegt darin unter `proto/`.
