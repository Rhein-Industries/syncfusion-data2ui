# Changing the design

This guide shows how to adapt the look of the panel to your web app. It starts with what applies by default, and then goes from the lightest change to the deepest. Everything applies equally to `data2ui-case-panel` and `data2ui-case-view`. Nothing changes in the backend. The demo shows a sample at `/samples/design`.

## What applies by default

Your Syncfusion theme applies inside the panel without any work on your side. The package brings no theme of its own and uses ordinary Syncfusion components: a Card for each section, plus CheckBox, Badge, Rating, TextArea, Button, Message and Skeleton. Their colors, fonts and radii come from your theme. Texts that Syncfusion creates itself follow your language setting for Syncfusion. [Getting started](getting-started.md) lists the styles that your theme must contain.

Briefing, facts and history are HTML. Measurements and tickets use HTML tables unless you enable the [optional chart or grid](getting-started.md#optional-chart-and-grid). They inherit the font and color of the Card. The exception is the chart: only its labels take the font and text color of the place where it stands. You set everything else as described under "Chart".

For a [control request](controls.md), the `controls` registration selects the component. Map `DatePicker` to `calendarControls.Calendar` to show an inline calendar for the same backend request. The label on the field supplies the title unless you set `design.titles.control`. The `design.components` setting applies to the seven presets.

## CSS variables

You set spacing, title size and two colors with CSS variables. Set them on the panel or on an element around it.

| Variable                    | Default                   | Effect                                                                                              |
| --------------------------- | ------------------------- | --------------------------------------------------------------------------------------------------- |
| `--d2-gap`                  | `16px`                    | Space between the sections                                                                          |
| `--d2-padding`              | `16px`                    | Padding inside each section                                                                         |
| `--d2-title-size`           | `15px`                    | Font size of the titles                                                                             |
| `--d2-muted`                | text color at 72% opacity | Color of secondary texts: notes, times in the history, labels of the facts                          |
| `--d2-error`                | `#b3261e`                 | Color of error texts and of the limit line in the chart                                             |
| `--d2-height`, `--d2-width` | `480px`, `360px`          | Size of the frame if the surrounding element does not set one. See [Controlling the size](size.md). |

```css
data2ui-case-panel {
  --d2-gap: 8px;
  --d2-padding: 12px 16px;
  --d2-title-size: 13px;
}
```

## Your own CSS

You style everything else with ordinary CSS on the classes of the package. Almost all rules of the package are inside `:where()` and therefore have almost no specificity. A rule of yours that names a class wins. The three exceptions are listed below the example.

| Class                                                    | Element                                                                                                                             |
| -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `.d2-frame`                                              | the panel itself                                                                                                                    |
| `.d2-view`                                               | column with all sections                                                                                                            |
| `.d2-section`                                            | one section. It also has the class `.e-card`, and its attribute `data-kind` holds the data type, such as `briefing` or `nextSteps`. |
| `.d2-title`                                              | title of a section                                                                                                                  |
| `.d2-note`, `.d2-error`                                  | secondary text, error text                                                                                                          |
| `.d2-checklist`, `.d2-facts`, `.d2-history`, `.d2-chart` | checklist of the next steps, list of facts, list in the history, chart of the measurements                                          |
| `.d2-actions`                                            | save status, optional Send button and retry action for editable controls and feedback                                               |
| `.d2-sizes`, `.d2-broken`                                | buttons for the size, replacement for a crashed part                                                                                |

```css
/* The Card: two classes, see below. */
.d2-section.e-card {
  border: 0;
  border-left: 3px solid #006978;
  border-radius: 0;
}
/* data-kind holds the data type. */
.d2-section[data-kind='briefing'] {
  font-size: 16px;
}
```

- This CSS belongs in the global stylesheet. The CSS of a component does not reach the inside of the panel, unless the component has `ViewEncapsulation.None`.
- Three rules of the package have a higher specificity because they must override Syncfusion. The rule for the Card counts as one class and loads together with the panel, so usually after your stylesheet. To change `gap`, `line-height`, `display` or `padding` of the Card, name two classes: `.d2-section.e-card`. The rule for line wrapping in the CheckBox text counts as three classes (`.d2-checklist .e-checkbox-wrapper .e-label`). The rule for the minimum width of the ticket table, 440 px, counts as two (`.e-grid .e-table`). You override these two by putting `.d2-section` in front.
- The panel has no shadow DOM. General rules of your page for elements such as `button` or `li` also apply inside the panel. The package does set the margins of `p`, `ol`, `dl` and `dd` in a section to 0 itself.

## Titles, order and selection

You set the titles, the order and the selection of the sections in the field `design` of `provideData2ui`.

| Field          | Default                                                                                                             | Effect                                                                          |
| -------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `sections`     | all data types: `briefing`, `nextSteps`, `measurements`, `facts`, `history`, `tickets`, `feedback`, `control`       | Only the data types listed appear, in this order. What is missing stays hidden. |
| `titles`       | "Briefing", "Next steps", "Measurements", "Key facts", "History", "Tickets", "Was this helpful?", the control label | Your own title per data type. It takes precedence over the titles in `texts`.   |
| `headingLevel` | `3`                                                                                                                 | Level of the titles in the outline of the page, `2` to `6`                      |

```ts
import type { Data2uiDesign } from '@rhein/syncfusion-data2ui/config';

export const design: Data2uiDesign = {
  sections: ['nextSteps', 'briefing', 'measurements', 'facts'],
  titles: { nextSteps: 'To do now', facts: 'Case details' },
  headingLevel: 4,
};
```

- The object belongs in the same call as `baseUrl` and `accessToken`: `provideData2ui({ baseUrl, accessToken, design })`. [Getting started](getting-started.md) describes the call.
- Several sections of the same data type stay in the order of the backend.
- Hidden sections do not count toward the limit `limits.sections`. See [Limits and crashes](limits.md).
- The title is a `div` with `role="heading"` and `aria-level`. `headingLevel` changes the outline for screen readers, not the look. `--d2-title-size` and `.d2-title` determine the look.

## Texts and language

The package shows its own texts to the operator: titles, messages, buttons, column headers and ticket statuses. They are English by default. You change them with `texts`, and the language of dates and times with `locale`. Both are fields of `provideData2ui`, next to `design`. [Getting started](getting-started.md) shows the call.

| Field    | Default             | Effect                                                                                                                     |
| -------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `texts`  | `ENGLISH`           | The texts of the package. `GERMAN` is a complete set. You can also name single texts. The ones you leave out stay English. |
| `locale` | the browser decides | Language tag for dates and times, such as `de-CH`                                                                          |

```ts
import { type Data2uiConfig, GERMAN } from '@rhein/syncfusion-data2ui/config';

/** The German texts, with dates and times as written in Switzerland. */
export const german: Data2uiConfig = { texts: GERMAN, locale: 'de-CH' };

/** English, with two texts of your own. Some texts are functions, because they contain a value. */
export const ownWords: Data2uiConfig = {
  texts: { send: 'Submit', assessedAt: (time) => `Last assessment: ${time}` },
};
```

- The type `Data2uiTexts` lists all texts. It comes from `@rhein/syncfusion-data2ui/config`, like `ENGLISH` and `GERMAN`.
- In `texts`, `titles` and `ticketStatuses` are always complete. To change a single title, use `design.titles`.
- `locale` applies to the time of the assessment, the times in the history and the times of completed steps. The date in the ticket table follows the culture that your web app sets in Syncfusion.

## Chart

With `MeasurementsChartSection` enabled, Syncfusion draws charts with the colors of a separate chart theme. Your CSS theme does not reach them. The package still takes two things from the place where the chart stands: the font and the text color (CSS `color`) of the axis labels. You set the line, the grid and the tooltip in `design.chart`.

`chart.theme` names a Syncfusion chart theme (type `ChartTheme`), such as `'Material3Dark'`, `'Fluent2'`, `'Bootstrap5'` or `'Tailwind3'`. The default is `'Material3'`. `chart.color` sets the color of the measurement line. By default it comes from the chart theme.

Example: `design: { chart: { theme: 'Fluent2', color: '#006978' } }`. The limit line uses the color of `--d2-error`.

## Your own component for a data type

To change how a preset appears, replace its component. The package still draws the Card and the title. Your component draws the content.

1. Let the component extend `SectionComponent<DataOf<'…'>>`. It gets `sectionId()` and the typed data in `data()`.
2. Send inputs with `inject(SEND_INPUT)`. The promise rejects with an `InputFailedError` if the input was not saved. `failureText` then returns the text for the operator, in the configured language.
3. Register the component: `design: { components: { nextSteps: OwnNextSteps } }`. If it does not fit the data type, the build fails.

```ts
import { Component, computed, inject, signal } from '@angular/core';
import { type DataOf, SEND_INPUT, SectionComponent, failureText } from '@rhein/syncfusion-data2ui/section';
import { ButtonModule } from '@syncfusion/ej2-angular-buttons';

/** Replaces the checklist: shows only the next open step. */
@Component({
  selector: 'app-own-next-steps',
  imports: [ButtonModule],
  template: `
    @if (next(); as step) {
      <p>{{ step.text }}</p>
      <button ejs-button type="button" [attr.disabled]="sending() ? '' : null" (click)="finish(step.id)">Done</button>
    } @else {
      <p>All done.</p>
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

- Presets send `{ case: 'step', value: { stepId, done } }` or `{ case: 'feedback', value: { stars, comment } }`. A [control renderer](controls.md#add-a-local-renderer) reports edits through `edit()`. The panel builds the `control` input.
- The limit `inputsPerMinute` applies to your component too. After too many inputs, the `cause` of the `InputFailedError` is a `TooManyInputsError`. Both classes come from `@rhein/syncfusion-data2ui/section`.
- If your component crashes while drawing, the panel shows "This part cannot be shown." in its place, and the other sections stay. See [Limits and crashes](limits.md).
- Texts that you write into your component, such as "Done" above, do not change with `texts`. `injectTexts()` from `@rhein/syncfusion-data2ui/config` returns the configured texts of the package.
- Disable Syncfusion buttons with `[attr.disabled]`, not with `[disabled]`: Syncfusion applies the property only at the next event. Show texts with `{{ }}`, never as HTML. [Adding a data type](data-types.md) lists more pitfalls with Syncfusion.

## A design for one place only

If a design should apply to one place only, put `provideData2ui` in the `providers` of the component that contains the panel: `providers: [provideData2ui({ design })]`.

- The place inherits everything it does not set itself from further out: `baseUrl`, `accessToken`, `limits`, `texts`, `locale` and the rest of the design.
- `texts` and, in `design`, the fields `titles`, `components` and `chart` are merged entry by entry. `sections` and `headingLevel` are replaced as a whole.
- Use exactly one `provideData2ui` per place.
- To set CSS variables for one place, set them on its surrounding element. To limit your own CSS to one place, use a class of this element, such as `.compact-view .d2-title`.

## What you cannot change

- Which parts of a date appear. Times always show day, month, hour and minute. `locale` determines how they are written, for example "10/12, 12:40" with `en-GB`. The optional ticket grid shows the date in the format `yMd` of your Syncfusion culture. The time axis of the chart shows the time as `HH:mm`.
- The chart height of 200 px.
- Title, component and position in the order apply per data type, not per section. Two sections of the same data type have the same title.
- The design at runtime. The package reads `design`, `texts` and `locale` once, when Angular creates the place. Later changes have no effect. CSS and CSS variables, on the other hand, take effect at once.
