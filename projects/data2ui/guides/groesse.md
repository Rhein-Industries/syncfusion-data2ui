# Grösse steuern

Das Panel `data2ui-case-panel` zeigt die Auswertung des Assistenten zu einem Case. Hier liest du, wie du seine Grösse festlegst und wem du erlaubst, sie zu ändern. Alles gilt gleich für `data2ui-case-view`. Wie du das Panel einbaust, steht in [Einbauen](einbauen.md).

## Die Regel des Rahmens

Der Rahmen um das Panel verhält sich wie ein iframe.

- Er füllt das umgebende Element aus. Breite und Höhe sind 100 %.
- Sein Inhalt bestimmt nie seine Grösse (CSS `contain: strict`). Neue Daten verschieben nichts auf deiner Seite.
- Inhalt, der nicht hineinpasst, scrollt im Rahmen.
- Hat das umgebende Element eine eigene Breite und Höhe, wird der Rahmen nicht grösser als dieses Element. Das gilt für jede Grösse, egal wer sie setzt. Die einzige Ausnahme: Unter `'free'` ist er mindestens 200 × 200 Pixel gross.
- Hat das umgebende Element keine eigene Höhe, ist der Rahmen `480px` hoch. Richtet sich die Breite des Elements nach seinem Inhalt, zum Beispiel als `inline-block`, ist der Rahmen `360px` breit. Ein div ohne eigene Breite ist so breit wie sein Platz, und der Rahmen füllt es aus. Du änderst die zwei Werte mit den CSS-Variablen `--d2-height` und `--d2-width`.

Gib dem umgebenden Element eine Höhe. Dann bestimmst du den Platz und nicht der Standardwert.

## Wer die Grösse ändern darf

Drei Beteiligte können die Grösse ändern: die Web-App (dein Code, über `size`), der Operator (im Panel) und der Assistent (mit einem Wunsch vom Backend). Mit `[sizes]` und `locked` legst du fest, was Operator und Assistent dürfen.

| Einstellung                     | Assistent             | Operator                              | Web-App über `size` |
| ------------------------------- | --------------------- | ------------------------------------- | ------------------- |
| `[sizes]` fehlt (Standard)      | nichts                | nichts                                | jede Grösse         |
| `[sizes]` mit benannten Grössen | nur diese Grössen     | nur diese Grössen, über Schaltflächen | jede Grösse         |
| `[sizes]="'free'"`              | jede Grösse in Pixeln | jede Grösse, mit der Maus an der Ecke | jede Grösse         |
| `locked` dazu                   | nichts                | nichts                                | jede Grösse         |

`[(size)]` ist die aktuelle Grösse. Du kannst sie immer lesen und setzen, auch mit `locked`.

| Wert von `size`           | Wirkung                                                                                |
| ------------------------- | -------------------------------------------------------------------------------------- |
| `null`                    | Der Rahmen füllt das umgebende Element aus.                                            |
| ein Name, z. B. `'klein'` | Es gilt die Grösse mit diesem Namen aus `[sizes]`.                                     |
| `{ width, height }`       | Pixel, 200 bis 4000 je Seite. Eine Seite, die fehlt oder 0 ist, füllt das Element aus. |

## Fester Platz

Ohne `[sizes]` ändern weder der Assistent noch der Operator die Grösse. Das div bestimmt den Platz.

```ts
import { Component, input } from '@angular/core';
import { Data2uiCasePanel } from '@rhein/syncfusion-data2ui';

@Component({
  selector: 'app-case-assistant',
  imports: [Data2uiCasePanel],
  template: `
    <div class="place">
      <data2ui-case-panel [caseId]="caseId()" />
    </div>
  `,
  styles: `
    .place {
      width: 520px;
      max-width: 100%;
      height: 560px;
    }
  `,
})
export class CaseAssistant {
  readonly caseId = input.required<string>();
}
```

## Feste Grössen, setzen und lesen

Du gibst die erlaubten Grössen mit Namen an. Ab zwei Grössen zeigt das Panel dem Operator je eine Schaltfläche. Der Name steht auf der Schaltfläche. Der Assistent wünscht dieselben Namen. Vereinbare sie darum mit dem Backend.

```ts
import { JsonPipe } from '@angular/common';
import { Component, input, signal } from '@angular/core';
import { Data2uiCasePanel, type Data2uiSize, type Data2uiSizes } from '@rhein/syncfusion-data2ui';

/** Nur diese Grössen sind erlaubt. Die Namen kennt auch das Backend. */
const SIZES: Data2uiSizes = {
  klein: { width: 320, height: 240 },
  gross: { width: 560, height: 420 },
};

@Component({
  selector: 'app-sized-assistant',
  imports: [Data2uiCasePanel, JsonPipe],
  template: `
    <button type="button" class="e-btn" (click)="size.set({ width: 420, height: 300 })">Auf 420 × 300 setzen</button>
    <button type="button" class="e-btn" (click)="size.set(null)">div ausfüllen</button>
    <span>Aktuell: {{ size() | json }}</span>
    <div class="place">
      <data2ui-case-panel [caseId]="caseId()" [sizes]="sizes" [(size)]="size" />
    </div>
  `,
  styles: `
    .place {
      height: 440px;
    }
  `,
})
export class SizedAssistant {
  readonly caseId = input.required<string>();
  protected readonly sizes = SIZES;
  protected readonly size = signal<Data2uiSize | null>('klein');
}
```

`size.set(…)` setzt die Grösse. `size()` liefert den aktuellen Wert, auch nach einer Wahl des Operators oder einem Wunsch des Assistenten. Willst du nur Änderungen erfahren, nimm `(sizeChange)`. Eine Grösse in Pixeln kannst du unter jeder Einstellung setzen. Ein Name wirkt nur, wenn er in `[sizes]` steht.

## Freie Grösse

Mit `'free'` ist jede Grösse innerhalb des umgebenden Elements erlaubt. Der Operator zieht mit der Maus an der Ecke des Panels. Lässt er los, enthält `size` die neue Grösse als `{ width, height }`. Die Felder `caseId` und `size` stammen aus der Komponente oben. Ein Name gilt unter `'free'` nicht. Der Startwert von `size` ist hier darum `null` oder eine Grösse in Pixeln, nicht `'klein'`.

```html
<data2ui-case-panel [caseId]="caseId()" [sizes]="'free'" [(size)]="size" />
```

## Sperren

`locked` sperrt die Grösse für Assistent und Operator, auch wenn `[sizes]` gesetzt ist. Die Schaltflächen und die Ecke zum Ziehen verschwinden. Die Grösse bleibt, wie sie ist. Du selbst setzt `size` weiterhin.

```html
<data2ui-case-panel [caseId]="caseId()" [sizes]="sizes" locked [(size)]="size" />
```

Das blosse Attribut genügt. Mit `[locked]` und einem Wahrheitswert sperrst du nach Bedarf. Das Feld `sizes` stammt ebenfalls aus der Komponente oben.

## Wünsche des Assistenten

Das Backend sendet den Wunsch im Feld `size` der `CaseView`, mit `name`, `width` und `height`. Es weiss nicht, was die Web-App erlaubt. Darum sendet es immer Name und Pixel zusammen. Den Vertrag dazu beschreibt [Backend bauen](backend.md).

| Du erlaubst           | Vom Wunsch zählt                                                                                    |
| --------------------- | --------------------------------------------------------------------------------------------------- |
| benannte Grössen      | `name`. Ein Name, der nicht in `[sizes]` steht, bewirkt nichts.                                     |
| `'free'`              | `width` und `height`. 0 füllt in dieser Richtung das Element aus. Sind beide 0, ändert sich nichts. |
| nichts, oder `locked` | nichts                                                                                              |

- Ein Wunsch wirkt, wenn er sich ändert. Derselbe Wunsch in jedem Stand ändert nichts. Fehlt der Wunsch später, bleibt die Grösse.
- Den ersten Wunsch wendet das Panel sofort an. Danach wendet es höchstens `sizeChangesPerMinute` Wünsche je Minute an. Der Standard ist 6, also ein Wunsch alle 10 Sekunden. In der Wartezeit behält es nur den neuesten Wunsch. Wie du den Wert änderst, steht in [Grenzen und Abstürze](grenzen.md).

Bei einem Konflikt gilt diese Rangfolge:

1. Web-App. Setzt du `size`, gilt dein Wert sofort. Ein Wunsch, der noch wartet, verfällt. Der nächste geänderte Wunsch des Assistenten wirkt wieder. Willst du das verhindern, setze `locked`.
2. Operator. Seine Wahl gilt sofort und ohne Wartezeit. Danach bewirken Wünsche des Assistenten nichts, bis ein anderer Case erscheint oder du `size` setzt. Ein anderer Case ändert die Grösse nicht von selbst. Sein erster Wunsch zählt aber wieder.
3. Assistent. Sein Wunsch gilt, solange weder du noch der Operator etwas anderes bestimmt.

## Sonderfälle

| Fall                                                             | Was passiert                                                                                                                                                                               |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Du setzt einen Namen, der nicht in `[sizes]` steht               | Der Rahmen füllt das Element aus. Im Entwicklungsmodus steht eine Warnung in der Konsole.                                                                                                  |
| Der gewählte Name steht nicht mehr in `[sizes]`                  | Ist `[sizes]` jetzt `'free'`, wird `size` zur Pixelgrösse, die der Name hatte. Sonst wird `size` zu `null`. `sizeChange` meldet dir den neuen Wert.                                        |
| `[sizes]` enthält nur eine Grösse                                | Das Panel zeigt keine Schaltflächen. Der Assistent kann diese Grösse weiterhin wünschen.                                                                                                   |
| Ein Wert ist kleiner als 200 (und nicht 0) oder grösser als 4000 | Das Panel zeichnet mindestens 200 und höchstens 4000 Pixel je Seite. Das gilt für Wünsche, für Werte in `[sizes]` und für `size`. `size()` liefert trotzdem den Wert, den du gesetzt hast. |
| Der Operator zieht unter `'free'` an der Ecke                    | Kleiner als 200 × 200 Pixel wird der Rahmen nicht, auch nicht in einem kleineren Element. Grösser als ein umgebendes Element mit eigener Breite und Höhe wird er sonst nicht.              |
| Tastatur und Touch unter `'free'`                                | Die Ecke lässt sich nur mit der Maus ziehen. Biete benannte Grössen an oder eigene Bedienelemente, die `size` setzen, wie die zwei Schaltflächen im Beispiel oben.                         |

## Höhe nach Inhalt

An manchen Stellen soll der Inhalt die Höhe bestimmen, zum Beispiel in einer Übersicht. Dort hebst du die Trennung bewusst auf:

```css
data2ui-case-view {
  contain: layout paint style;
  height: auto;
}
```

Die Regel steht in den `styles` der Komponente, die das Panel enthält, oder in deinem globalen CSS. Für `data2ui-case-panel` schreibst du dieselbe Regel mit diesem Namen. Die Regel des Pakets für den Rahmen hat das kleinste mögliche Gewicht (`:where`). Darum braucht deine Regel kein `!important`. Die Folgen:

- Der Inhalt bestimmt die Höhe. Neue Daten können verschieben, was auf der Seite darunter steht.
- Eine Höhe aus `size` oder `[sizes]` geht dieser Regel vor. Setze an dieser Stelle also keine Höhe.

Die Seite «Datentypen» der Demo zeigt jeden Datentyp auf diese Art.
