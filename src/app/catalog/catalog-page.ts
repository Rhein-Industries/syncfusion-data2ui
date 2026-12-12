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
import { demoRenderers } from '../shared/renderers';

interface Entry {
  kind: Kind;
  view: CaseView;
  json: unknown;
}

/** Overview for developers: every data type with its data. Runs without a backend. */
@Component({
  selector: 'app-catalog-page',
  imports: [Data2uiCaseView, JsonPipe],
  providers: [demoRenderers],
  template: `
    <h1>Data types</h1>
    <p>
      On the left, the data from the backend. On the right, how the web app shows it.
      <label><input type="checkbox" [checked]="failing()" (change)="failing.set(!failing())" /> Make saving fail</label>
    </p>
    @for (entry of entries; track entry.kind) {
      <h2>{{ entry.kind }}</h2>
      <div class="entry">
        <pre>{{ entry.json | json }}</pre>
        <data2ui-case-view [view]="entry.view" [send]="send" />
      </div>
    }
    @if (last(); as last) {
      <h2>Last input</h2>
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
    if (this.failing()) throw new Error('Error triggered in the overview');
    this.last.set(input);
  };
}
