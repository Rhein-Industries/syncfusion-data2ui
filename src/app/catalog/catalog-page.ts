import { JsonPipe } from '@angular/common';
import { Component, signal } from '@angular/core';
import { toJson } from '@bufbuild/protobuf';
import {
  type CaseView,
  Data2uiCaseView,
  type Kind,
  type OperatorInput,
  SectionSchema,
  type SendInput,
} from '@rhein/syncfusion-data2ui';
import { EXAMPLES, exampleView } from '@rhein/syncfusion-data2ui/examples';

interface Entry {
  kind: Kind;
  view: CaseView;
  json: unknown;
}

/** Übersicht für Entwickler: jeder Datentyp mit seinen Daten. Läuft ohne Backend. */
@Component({
  selector: 'app-catalog-page',
  imports: [Data2uiCaseView, JsonPipe],
  template: `
    <h1>Datentypen</h1>
    <p>
      Links die Daten vom Backend, rechts die Darstellung in der Web-App.
      <label
        ><input type="checkbox" [checked]="failing()" (change)="failing.set(!failing())" /> Speichern scheitern
        lassen</label
      >
    </p>
    @for (entry of entries; track entry.kind) {
      <h2>{{ entry.kind }}</h2>
      <div class="entry">
        <pre>{{ entry.json | json }}</pre>
        <data2ui-case-view [view]="entry.view" [send]="send" />
      </div>
    }
    @if (last(); as last) {
      <h2>Letzte Eingabe</h2>
      <pre class="last">{{ last | json }}</pre>
    }
  `,
})
export class CatalogPage {
  protected readonly failing = signal(false);
  protected readonly last = signal<OperatorInput | null>(null);
  protected readonly entries: Entry[] = (Object.keys(EXAMPLES) as Kind[]).map((kind) => {
    const view = exampleView(kind);
    return { kind, view, json: toJson(SectionSchema, view.sections[0]) };
  });

  protected readonly send: SendInput = async (_sectionId, input) => {
    await new Promise((resolve) => setTimeout(resolve, 300));
    if (this.failing()) throw new Error('In der Übersicht ausgelöster Fehler');
    this.last.set(input);
  };
}
