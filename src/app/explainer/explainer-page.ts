import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { create, fromJsonString, toJsonString } from '@bufbuild/protobuf';
import { timestampNow } from '@bufbuild/protobuf/wkt';
import {
  type CaseView,
  CaseViewSchema,
  Data2uiCaseView,
  type SendInput,
  SubmitInputRequestSchema,
} from '@rhein/syncfusion-data2ui';
import { DataPath } from './data-path';
import { demoRenderers } from '../shared/renderers';

const START = `{
  "caseId": "EXAMPLE",
  "sections": [
    {
      "id": "a",
      "briefing": {
        "text": "The review queue has been above its limit for 9 minutes."
      }
    },
    {
      "id": "reminders",
      "control": {
        "component": "Switch",
        "label": "Send reminders",
        "data": { "checked": false },
        "editable": true
      }
    }
  ]
}`;

// As on the wire: this frontend skips what it does not know.
const parse = (json: string) => fromJsonString(CaseViewSchema, json, { ignoreUnknownFields: true });

@Component({
  selector: 'app-explainer-page',
  imports: [Data2uiCaseView, DataPath, RouterLink],
  providers: [demoRenderers],
  template: `
    <link rel="stylesheet" href="/control-theme.css" />
    <h1>The backend requests a control and sends its data</h1>
    <p class="lead">
      This page simulates the backend in your browser and allows every control in the demo catalog. Change
      <code>Switch</code> to <code>CheckBox</code> in the JSON or toggle the switch to see the updated value.
      <a routerLink="/samples/controls">Try the live backend and override a control</a>.
    </p>

    <div class="pair">
      <section>
        <h2><label for="data">What the backend sends</label></h2>
        <textarea id="data" class="data" spellcheck="false" [value]="json()" (input)="edit($event)"></textarea>
        <p role="status">{{ problem() ?? 'Valid data' }}</p>
      </section>
      <section>
        <h2>What the web app draws</h2>
        <div class="drawing"><data2ui-case-view [view]="view()" [send]="send" /></div>
      </section>
    </div>
    @if (request(); as request) {
      <h2>What went back to the backend</h2>
      <pre>{{ request }}</pre>
      <p>The simulated backend updated the data on the left.</p>
    }

    <h2>The path of the data</h2>
    <app-data-path />

    <h2>What the web app controls</h2>
    <dl class="control">
      <dt><a routerLink="/samples/controls">Controls</a></dt>
      <dd>Choose which requests to allow, replace or decline. You can use your own components too.</dd>
      <dt><a routerLink="/samples/sidebar">Sidebar</a></dt>
      <dd>Combine several live controls inside a scrollable sidebar that folds away.</dd>
      <dt><a routerLink="/samples/size">Size</a></dt>
      <dd>Data2UI stays in its div. You decide whether it may change its size in there.</dd>
      <dt><a routerLink="/samples/limits">Rate and volume</a></dt>
      <dd>If the backend sends too much, Data2UI still draws only as often and as much as you allow.</dd>
      <dt><a routerLink="/samples/crash">Crashes</a></dt>
      <dd>If a section crashes, the others and the whole page keep running.</dd>
      <dt><a routerLink="/samples/design">Design</a></dt>
      <dd>Your customized Syncfusion theme applies here too. You can change titles, order and components.</dd>
    </dl>
  `,
})
export class ExplainerPage {
  protected readonly json = signal(START);
  protected readonly view = signal<CaseView>(parse(START));
  protected readonly problem = signal<string | null>(null);
  protected readonly request = signal<string | null>(null);

  /** Stands in for the backend: it saves the input and answers with the new state. */
  protected readonly send: SendInput = async (sectionId, input) => {
    const { caseId } = this.view();
    this.request.set(
      toJsonString(SubmitInputRequestSchema, create(SubmitInputRequestSchema, { caseId, sectionId, input }), {
        prettySpaces: 2,
      }),
    );
    const next = parse(toJsonString(CaseViewSchema, this.view()));
    for (const { id, content } of next.sections) {
      if (id !== sectionId) continue;
      if (content.case === 'control' && input.case === 'control' && content.value.component === input.value.component) {
        content.value.data = input.value.data;
        continue;
      }
      if (content.case !== 'nextSteps' || input.case !== 'step') continue;
      const step = content.value.steps.find((step) => step.id === input.value.stepId);
      if (!step) continue;
      step.done = input.value.done;
      step.doneBy = step.done ? 'Demo operator' : '';
      step.doneAt = step.done ? timestampNow() : undefined;
    }
    this.view.set(next);
    this.json.set(toJsonString(CaseViewSchema, next, { prettySpaces: 2 }));
    this.problem.set(null);
  };

  protected edit(event: Event): void {
    const json = (event.target as HTMLTextAreaElement).value;
    this.json.set(json);
    this.request.set(null);
    try {
      this.view.set(parse(json));
      this.problem.set(null);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.problem.set(`Not valid yet. The right side shows the last valid state. ${reason}`);
    }
  }
}
