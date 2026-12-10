# Design anpassen

Du passt das Aussehen des Panels an deine Web-App an. Die Anleitung beginnt mit dem, was ohne Zutun gilt, und geht dann von der leichtesten zur tiefsten Anpassung. Alles gilt gleich für `data2ui-case-panel` und `data2ui-case-view`. Am Backend ändert sich nichts. Die Demo zeigt ein Beispiel unter «Beispiele», «Design anpassen».

## Was ohne Zutun gilt

Dein Syncfusion-Theme gilt im Panel, ohne dass du etwas tust. Das Paket bringt kein Theme mit und verwendet gewöhnliche Syncfusion-Komponenten: Card für jeden Abschnitt, dazu CheckBox, Grid, Badge, Rating, TextArea, Button, Message und Skeleton. Ihre Farben, Schriften und Radien kommen aus deinem Theme. Texte, die Syncfusion selbst erzeugt, folgen deiner Spracheinstellung. Welche Styles dein Theme enthalten muss, steht in [Einbauen](einbauen.md).

Briefing, Angaben und Verlauf sind HTML ohne Syncfusion. Sie erben Schrift und Farbe der Card. Die Ausnahme ist das Diagramm: Nur seine Beschriftung übernimmt Schrift und Textfarbe der Stelle, an der es steht. Alles andere stellst du im Abschnitt «Diagramm» ein.

## CSS-Variablen

Abstände, Titelgrösse und zwei Farben setzt du mit CSS-Variablen. Setze sie auf dem Panel oder auf einem Element darum herum.

| Variable                    | Standard                     | Wirkung                                                                                           |
| --------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------- |
| `--d2-gap`                  | `16px`                       | Abstand zwischen den Abschnitten                                                                  |
| `--d2-padding`              | `16px`                       | Innenabstand jedes Abschnitts                                                                     |
| `--d2-title-size`           | `15px`                       | Schriftgrösse der Titel                                                                           |
| `--d2-muted`                | Textfarbe mit 72 % Deckkraft | Farbe der Nebentexte: Hinweise, Zeiten im Verlauf, Bezeichnungen der Angaben                      |
| `--d2-error`                | `#b3261e`                    | Farbe der Fehlertexte und der Grenzwertlinie im Diagramm                                          |
| `--d2-height`, `--d2-width` | `480px`, `360px`             | Grösse des Rahmens, wenn das umgebende Element keine vorgibt. Siehe [Grösse steuern](groesse.md). |

```css
data2ui-case-panel {
  --d2-gap: 8px;
  --d2-padding: 12px 16px;
  --d2-title-size: 13px;
}
```

## Eigenes CSS

Alles Weitere gestaltest du mit gewöhnlichem CSS auf den Klassen des Pakets. Fast alle Regeln des Pakets stehen in `:where()` und haben darum fast kein Gewicht. Eine Regel von dir, die eine Klasse nennt, gewinnt. Die drei Ausnahmen stehen unter dem Beispiel.

| Klasse                                                   | Element                                                                                                         |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `.d2-frame`                                              | das Panel selbst                                                                                                |
| `.d2-view`                                               | Spalte mit allen Abschnitten                                                                                    |
| `.d2-section`                                            | ein Abschnitt. Trägt auch `.e-card` und im Attribut `data-kind` den Datentyp, etwa `briefing` oder `nextSteps`. |
| `.d2-title`                                              | Titel eines Abschnitts                                                                                          |
| `.d2-note`, `.d2-error`                                  | Nebentext, Fehlertext                                                                                           |
| `.d2-checklist`, `.d2-facts`, `.d2-history`, `.d2-chart` | Checkliste der Next Steps, Liste der Angaben, Liste im Verlauf, Diagramm der Messwerte                          |
| `.d2-actions`                                            | Zeile mit Schaltfläche und Rückmeldung im Feedback                                                              |
| `.d2-sizes`, `.d2-broken`                                | Schaltflächen für die Grösse, Ersatz für einen abgestürzten Teil                                                |

```css
/* Die Card: zwei Klassen, siehe unten. */
.d2-section.e-card {
  border: 0;
  border-left: 3px solid #006978;
  border-radius: 0;
}
/* data-kind nennt den Datentyp. */
.d2-section[data-kind='briefing'] {
  font-size: 16px;
}
```

- Das CSS gehört ins globale Stylesheet. Das CSS einer Komponente erreicht das Innere des Panels nicht, ausser sie hat `ViewEncapsulation.None`.
- Drei Regeln des Pakets haben Gewicht, weil sie Syncfusion überstimmen müssen. Die Regel für die Card wiegt eine Klasse und wird erst mit dem Panel geladen, meist also nach deinem Stylesheet. Für `gap`, `line-height`, `display` oder `padding` der Card nennst du darum zwei Klassen: `.d2-section.e-card`. Der Umbruch im Text der CheckBox wiegt drei Klassen (`.d2-checklist .e-checkbox-wrapper .e-label`). Die Mindestbreite von 440 px der Ticket-Tabelle wiegt zwei (`.e-grid .e-table`). Diese beiden überstimmst du, wenn du `.d2-section` davorstellst.
- Das Panel hat kein Shadow DOM. Allgemeine Regeln deiner Seite für Elemente wie `button` oder `li` wirken auch im Panel. Die Aussenabstände von `p`, `ol`, `dl` und `dd` in einem Abschnitt setzt das Paket aber selbst auf 0.

## Titel, Reihenfolge und Auswahl

Titel, Reihenfolge und Auswahl der Abschnitte legst du im Feld `design` von `provideData2ui` fest.

| Feld           | Ohne Angabe                                                                                         | Wirkung                                                                                      |
| -------------- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `sections`     | alle Datentypen: `briefing`, `nextSteps`, `measurements`, `facts`, `history`, `tickets`, `feedback` | Nur die genannten Datentypen erscheinen, in dieser Reihenfolge. Was fehlt, bleibt verborgen. |
| `titles`       | «Briefing», «Next Steps», «Messwerte», «Angaben», «Verlauf», «Tickets», «War das hilfreich?»        | Eigener Titel je Datentyp                                                                    |
| `headingLevel` | `3`                                                                                                 | Ebene der Titel in der Gliederung der Seite, `2` bis `6`                                     |

```ts
import type { Data2uiDesign } from '@rhein/syncfusion-data2ui/config';

export const design: Data2uiDesign = {
  sections: ['nextSteps', 'briefing', 'measurements', 'facts'],
  titles: { nextSteps: 'Jetzt zu tun', facts: 'Falldetails' },
  headingLevel: 4,
};
```

- Das Objekt gehört in denselben Aufruf wie `baseUrl` und `accessToken`: `provideData2ui({ baseUrl, accessToken, design })`. Den Aufruf beschreibt [Einbauen](einbauen.md).
- Mehrere Abschnitte desselben Datentyps bleiben in der Reihenfolge des Backends.
- Verborgene Abschnitte zählen nicht zur Grenze `limits.sections`. Siehe [Grenzen und Abstürze](grenzen.md).
- Der Titel ist ein `div` mit `role="heading"` und `aria-level`. `headingLevel` ändert die Gliederung für Screenreader, nicht das Aussehen. Das Aussehen bestimmen `--d2-title-size` und `.d2-title`.

## Diagramm

Syncfusion zeichnet Diagramme mit den Farben eines eigenen Chart-Themes. Dein CSS-Theme erreicht sie nicht. Zwei Dinge übernimmt das Paket trotzdem von der Stelle, an der das Diagramm steht: die Schrift und die Textfarbe (CSS `color`) der Achsenbeschriftung. Linie, Gitter und Tooltip setzt du in `design.chart`.

`chart.theme` nennt ein Chart-Theme von Syncfusion (Typ `ChartTheme`), etwa `'Material3Dark'`, `'Fluent2'`, `'Bootstrap5'` oder `'Tailwind3'`. Ohne Angabe gilt `'Material3'`. `chart.color` setzt die Farbe der Messwertlinie. Ohne Angabe kommt sie aus dem Chart-Theme.

Beispiel: `design: { chart: { theme: 'Fluent2', color: '#006978' } }`. Die Grenzwertlinie nimmt die Farbe von `--d2-error`.

## Eigene Komponente für einen Datentyp

Passt die Darstellung eines Datentyps nicht, ersetzt du seine Komponente. Card und Titel zeichnet weiterhin das Paket. Deine Komponente zeichnet den Inhalt.

1. Leite die Komponente von `SectionComponent<DataOf<'…'>>` ab. Sie bekommt `sectionId()` und die typisierten Daten in `data()`.
2. Sende Eingaben mit `inject(SEND_INPUT)`. Das Promise schlägt fehl, wenn die Eingabe nicht gespeichert wurde. `failureText` liefert dann den Text für den Operator.
3. Trage die Komponente ein: `design: { components: { nextSteps: OwnNextSteps } }`. Passt sie nicht zum Datentyp, schlägt der Build fehl.

```ts
import { Component, computed, inject, signal } from '@angular/core';
import { type DataOf, SEND_INPUT, SectionComponent, failureText } from '@rhein/syncfusion-data2ui/section';
import { ButtonModule } from '@syncfusion/ej2-angular-buttons';

/** Ersetzt die Checkliste: zeigt nur den nächsten offenen Schritt. */
@Component({
  selector: 'app-own-next-steps',
  imports: [ButtonModule],
  template: `
    @if (next(); as step) {
      <p>{{ step.text }}</p>
      <button ejs-button type="button" [attr.disabled]="sending() ? '' : null" (click)="finish(step.id)">
        Erledigt
      </button>
    } @else {
      <p>Alles erledigt.</p>
    }
    @if (failure(); as failure) {
      <p class="d2-error" role="alert">{{ failure }}</p>
    }
  `,
})
export class OwnNextSteps extends SectionComponent<DataOf<'nextSteps'>> {
  private readonly send = inject(SEND_INPUT);
  protected readonly sending = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly next = computed(() => this.data().steps.find((step) => !step.done));

  protected async finish(stepId: string): Promise<void> {
    this.sending.set(true);
    this.failure.set(null);
    try {
      await this.send(this.sectionId(), { case: 'step', value: { stepId, done: true } });
    } catch (error) {
      this.failure.set(failureText(error));
    } finally {
      this.sending.set(false);
    }
  }
}
```

- Es gibt zwei Eingaben: `{ case: 'step', value: { stepId, done } }` und `{ case: 'feedback', value: { stars, comment } }`.
- Auch für deine Komponente gilt die Grenze `inputsPerMinute`. Stürzt sie beim Zeichnen ab, zeigt das Panel an ihrer Stelle «Dieser Teil lässt sich nicht anzeigen.», und die anderen Abschnitte bleiben stehen. Siehe [Grenzen und Abstürze](grenzen.md).
- Sperre Syncfusion-Schaltflächen mit `[attr.disabled]`, nicht mit `[disabled]`: Syncfusion übernimmt die Eigenschaft erst beim nächsten Ereignis. Zeige Texte mit `{{ }}` an, nie als HTML. Weitere Fallen mit Syncfusion nennt [Datentyp ergänzen](datentyp.md).

## Design nur an einer Stelle

Soll ein Design nur an einer Stelle gelten, setzt du `provideData2ui` in die `providers` der Komponente, die das Panel enthält: `providers: [provideData2ui({ design })]`.

- Die Stelle übernimmt von weiter aussen alles, was sie nicht angibt: `baseUrl`, `accessToken`, `limits` und das übrige Design.
- `titles`, `components` und `chart` ergänzt sie Eintrag für Eintrag. `sections` und `headingLevel` ersetzt sie ganz.
- Verwende je Stelle genau ein `provideData2ui`.
- CSS-Variablen setzt du für eine Stelle auf ihrem umgebenden Element. Eigenes CSS schränkst du mit einer Klasse dieses Elements ein, etwa `.kurzansicht .d2-title`.

## Was sich nicht ändern lässt

- Die deutschen Texte des Pakets für den Operator: Meldungen, Schaltflächen, Spaltentitel und Status der Tickets. Einstellbar sind nur die Titel der Abschnitte. Andere Texte in einem Abschnitt bekommst du nur mit einer eigenen Komponente.
- Das Datumsformat. Zeitpunkte erscheinen im Format für de-CH, etwa «10.12., 12:40». Die Ticket-Tabelle zeigt das Datum als `dd.MM.yyyy`, die Zeitachse des Diagramms die Zeit als `HH:mm`.
- Die Höhe des Diagramms von 200 px.
- Titel, Komponente und Platz in der Reihenfolge gelten je Datentyp, nicht je Abschnitt. Zwei Abschnitte desselben Datentyps tragen denselben Titel.
- Das Design zur Laufzeit. Das Paket liest `design` einmal, wenn Angular die Stelle aufbaut. Spätere Änderungen wirken nicht. CSS und CSS-Variablen wirken dagegen sofort.
