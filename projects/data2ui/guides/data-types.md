# Adding a data type

To display another Syncfusion widget, first check [Requesting controls](controls.md). Any number of component names can share a `ControlData` variant such as `date` or `selectedId`. You can register a local renderer for these shapes in your app. This guide covers adding an entirely new preset message to the contract.

The guide applies to work in this repository. The installed package alone is not enough, because the type belongs in the contract. If you only want to show an existing type differently, your own component in the web app is enough: [Changing the design](design.md).

## Existing types

Each type is a message in the proto file and a field in the `oneof content` of `Section`. In the frontend it is called `Kind`. Its name is the field name in camelCase.

| `Kind`         | Field in `Section.content` | Title               | Shown as                                           | File in `sections/` |
| -------------- | -------------------------- | ------------------- | -------------------------------------------------- | ------------------- |
| `briefing`     | `briefing = 2`             | "Briefing"          | Text in paragraphs                                 | `briefing.ts`       |
| `nextSteps`    | `next_steps = 3`           | "Next steps"        | Checklist with Syncfusion CheckBox, accepts inputs | `next-steps.ts`     |
| `measurements` | `measurements = 5`         | "Measurements"      | Table or optional Syncfusion Chart                 | `measurements.ts`   |
| `facts`        | `facts = 4`                | "Key facts"         | List of labels and values                          | `facts.ts`          |
| `history`      | `history = 7`              | "History"           | List with times                                    | `history.ts`        |
| `tickets`      | `tickets = 6`              | "Tickets"           | Table or optional Syncfusion Grid                  | `tickets.ts`        |
| `feedback`     | `feedback = 8`             | "Was this helpful?" | Syncfusion Rating and TextArea, accepts inputs     | `feedback.ts`       |
| `control`      | `control = 9`              | The supplied label  | Any registered control with compatible data        | `control.ts`        |

The optional preset renderers live in `projects/data2ui/charts` and `projects/data2ui/grids`. See [Optional chart and grid](getting-started.md#optional-chart-and-grid).

The rows are in the order of `ENGLISH.titles` in `texts.ts`. `KINDS` in `kinds.ts` takes its order from there. The sections appear in this order on screen too, unless the web app sets another one with `design.sections`. All seven presets are optional. A view can consist entirely of controls.

## Steps

Where no full path is given, the file is under `projects/data2ui/src/`.

1. Write the message in `proto/rhein/data2ui/v1/data2ui.proto`. Add it to `Section.content` with the next free field number. The table above shows the numbers in use. 10 is free.
2. Run `npm run proto`. The command checks the proto file with `buf lint` and regenerates the code for both sides: `gen/` for the package and `backend/src/rhein/` for the backend. It needs uv. Never change the generated files by hand.
3. Add the title in `texts.ts`, in `ENGLISH.titles` and in `GERMAN.titles`. The position in `ENGLISH.titles` is the position on screen.
4. Write the component in `sections/`. Add it to `COMPONENTS` in `registry.ts`.
5. Add an example to `EXAMPLES` in `examples.ts`. The demo page `/data-types` then shows it automatically.
6. If the entries are ordered by time, add the type to `CHRONOLOGICAL` in `kinds.ts`.
7. Let the example backend deliver the type, in `backend/src/data2ui_backend/demo.py`. DEMO-2001 shows all presets. The individual named requests live in `samples/controls.py`. In DEMO-2003, every text contains HTML, and it must appear literally. Add the type to DEMO-2001. If the backend delivers texts for it, add it to DEMO-2003 as well.
8. Run `npm test`. Look at the type with `npm run dev`: on the page `/data-types` and in the sample `/samples/panel`.
9. Add the type to the table above. Also add it to `sections` and `titles` in [Changing the design](design.md).

After step 2, TypeScript knows the new `Kind`. The build fails until steps 3 to 5 are done:

| File              | What is missing                                                           | Who reports it                                                                               |
| ----------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `texts.ts`        | Entry in `titles` of `ENGLISH` or `GERMAN`                                | TypeScript                                                                                   |
| `registry.ts`     | Entry in `COMPONENTS`, or the component does not fit the data of the type | TypeScript                                                                                   |
| `examples.ts`     | Entry in `EXAMPLES`, or the example does not fit the message              | TypeScript                                                                                   |
| `data2ui.spec.ts` | Position, title or example for a type from the proto file                 | Test "every data type in the proto has a position, a title in both languages and an example" |

Nothing reports it if you forget step 6 or 7. If the type is missing in `CHRONOLOGICAL`, shortening drops the newest entries instead of the oldest.

About the tests: the test named above covers the new type automatically. `test_demo_data_survives_the_wire` in `backend/tests/test_store.py` checks the demo data from step 7. If your component has logic of its own, write a test for it. `exampleView('…')` from `examples.ts` provides the data, and `isolation.spec.ts` shows the setup.

## Example: contacts

The type `contacts` lists the people whom the operator can contact about a case. The message in the proto file:

```proto
// Whom the operator can contact about a case, the main contact first.
message Contacts {
  message Contact {
    string name = 1;
    // Role in the case, for example "Reviewer".
    string role = 2;
    string phone = 3;
  }
  repeated Contact contacts = 1;
}
```

In `Section.content`, you add the line `Contacts contacts = 10;`. The component is in `sections/contacts.ts`:

```ts
import { Component } from '@angular/core';
import { SectionComponent } from '@rhein/syncfusion-data2ui/section';

/** Only here so that the example is valid on its own. */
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

In the repository, two things are different, as in `sections/facts.ts`. `SectionComponent` comes from `'../section'`. The type `Contacts` comes from `'../gen/rhein/data2ui/v1/data2ui_pb'`, and you leave out the `interface`.

The component gets `sectionId()` and `data()`, already typed. `case-content.ts` draws the Card and the title. If the component needs its own CSS, put it in `data2ui.css`: with a class that starts with `d2-`, and inside `:where(…)` like almost all rules there.

The other entries:

| Where                               | Entry                                                                                                          |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `texts.ts`, in `ENGLISH.titles`     | `contacts: 'Contacts',`                                                                                        |
| `texts.ts`, in `GERMAN.titles`      | `contacts: '…',` with the German title                                                                         |
| `registry.ts`, in `COMPONENTS`      | `contacts: ContactsSection,`                                                                                   |
| `examples.ts`, in `EXAMPLES`        | `contacts: { contacts: [{ name: 'Demo contact', role: 'Reviewer', phone: '000 000 00 00' }] },`                |
| `demo.py`, in the call to `view(…)` | `contacts=Contacts(contacts=[Contacts.Contact(name="Demo contact", role="Reviewer", phone="000 000 00 00")]),` |

For this, `registry.ts` imports `ContactsSection` from `'./sections/contacts'`. `demo.py` imports `Contacts` from `rhein.data2ui.v1.data2ui_pb`.

## Rules for the content

The header of the proto file states the rules of the contract. For a new type, this means:

- **Name a preset after its content.** For example, use `Contacts` for a list of contacts. Use `Section.control` when the backend wants to request a component by name.
- **Texts never appear as HTML.** Some of them come from an LLM. Output them with `{{ … }}`. Never use `[innerHTML]`. If a Syncfusion property inserts its text as HTML, give it `asHtml(text)` from `section.ts`.
- **The component's own texts are in `texts.ts`.** If the component shows words that do not come from the backend, add them to `Data2uiTexts`, `ENGLISH` and `GERMAN`. Read them with `injectTexts()` from `config.ts`, as `sections/tickets.ts` does. This way the web app can change them.
- **IDs are called `id` or end in `_id`.** The package recognizes them by the field name and never shortens them. The web UI never shows them. So never give such a name to a field that the operator should read. An ID has at most 100 characters.
- **`Section.id` stays the same as long as only values change.** An unchanged section keeps its object, and a comment the operator has started stays. Entries for which the operator makes an input need their own `id`, like `NextSteps.Step`.
- **The limits apply automatically.** `shorten` in `limits.ts` reads the schema of the message. It shortens every text to `characters` characters and every list (`repeated`) to `entries` entries, in nested messages too. Numbers and times stay as they are. It does not shorten a field of type `map`: use `repeated`.
- **Lists ordered by time are in `CHRONOLOGICAL`.** In the proto file, the oldest entries come first. Shortening then keeps the newest entries, and for all other types the first ones. This applies to every list in the section. Also extend the sentence about cutting off entries in the header of the proto file.
- **Times are `google.protobuf.Timestamp`.** Show them with the pipe `d2Time` from `time-pipe.ts`. It uses the configured `locale`. A missing time results in an empty text.
- **Empty data is valid.** The component expects an empty list and missing fields. If it crashes anyway, only its own section is affected: [Limits and crashes](limits.md).

If the type accepts inputs, add a message to `SubmitInputRequest.input`. The component sends with `inject(SEND_INPUT)` and shows `failureText(error)` if that fails. The limit `inputsPerMinute` applies automatically. In the backend, `submit_input` in `server.py` needs a branch for the new input, and `CaseStore` in `store.py` needs a method that saves it. The same input twice must act like once. The model to follow is `sections/next-steps.ts`.

## Pitfalls with Syncfusion

The existing types avoid these cases. The file named in `sections/` shows how.

| Pitfall                                                                                              | What you do                                                                    | Model                                         |
| ---------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------- |
| The CheckBox inserts `label` as HTML.                                                                | Give it `asHtml(text)`.                                                        | `next-steps.ts`                               |
| The Timeline first treats every text as a CSS selector. An entry "body" would insert the whole page. | Do not use it. The history is an ordinary list.                                | `history.ts`                                  |
| A button with `ejs-button` applies `[disabled]` only at the next event.                              | Disable it with `[attr.disabled]`: `''` disables it, `null` enables it.        | `feedback.ts`                                 |
| `(input)` and `(change)` also deliver the browser event of the same name, without a value.           | Check the value for `undefined` and ignore the event.                          | `feedback.ts`, `next-steps.ts`                |
| Syncfusion draws in its own timers. No error boundary catches an error there.                        | Pass on only checked data: valid numbers, times that exist, known enum values. | `measurements-chart.ts`, `tickets-grid.ts`    |
| Rating and TextArea manage their value themselves during editing.                                    | Bind only the saved value to `[value]`. This way the cursor stays in place.    | `feedback.ts`                                 |
| The Chart only watches the size of the window, not the size of its element.                          | Watch the element with a `ResizeObserver` and call `refresh()`.                | `measurements-chart.ts`                       |
| The Chart hardly follows the CSS theme.                                                              | Read theme and color from `design.chart`.                                      | `measurements-chart.ts`                       |
| The Chart and Grid packages are large.                                                               | Load each component on demand.                                                 | `charts/public-api.ts`, `grids/public-api.ts` |

If you need a Syncfusion package that is not there yet, the delivery changes. Add the package to `peerDependencies` in `projects/data2ui/package.json` and to `dependencies` in the `package.json` of the repository. Add its styles to `src/syncfusion.css` of the demo. The web app must add the package and the styles too: name both in [Getting started](getting-started.md).

## Compatibility

A new type is possible at any time. Backend and frontend do not have to change at the same time.

- An older frontend skips a section whose type it does not know. The known sections stay. Below them is the note "More content will be visible after an update." The test "a data type from a newer version does not disturb the known ones" in `data2ui.spec.ts` checks that `arrange` skips and counts the unknown section.
- If the web app has set `design.sections`, the new type appears only once it is listed there. There is no note in this case.
- If the web app passes its own complete `titles` in `texts`, its build fails until the new type has a title there.
- New fields in an existing message are allowed. Older frontends skip them. Field numbers and types of existing fields never change.
- A new value in an existing enum is unknown to an older frontend. The component needs a fallback for it, like "Unknown" in `tickets.ts`.
- If that is not enough, a package `v2` is created.

The web app gets the new type with the next package from `npm run build`. The contract is in it under `proto/`.
