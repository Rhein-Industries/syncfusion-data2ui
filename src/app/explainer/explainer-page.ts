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

const START = `{
  "caseId": "BEISPIEL",
  "sections": [
    {
      "id": "a",
      "briefing": {
        "text": "Die Warteschlange liegt seit 9 Minuten über dem Grenzwert."
      }
    },
    {
      "id": "b",
      "nextSteps": {
        "steps": [
          { "id": "1", "text": "Warteschlange prüfen" },
          { "id": "2", "text": "Nächsten Schritt festlegen" }
        ]
      }
    }
  ]
}`;

// Wie auf der Leitung: Was dieses Frontend nicht kennt, überspringt es.
const parse = (json: string) => fromJsonString(CaseViewSchema, json, { ignoreUnknownFields: true });

@Component({
  selector: 'app-explainer-page',
  imports: [Data2uiCaseView, DataPath, RouterLink],
  template: `
    <h1>Der Assistent liefert Daten, die Web-App zeichnet sie</h1>
    <p class="lead">
      Der Assistent schickt keine fertige Oberfläche, sondern nur Inhalte. Wie sie aussehen, bestimmt die Web-App mit
      ihren eigenen Syncfusion-Komponenten. Probiere es aus: Ändere links einen Text, oder hake rechts einen Schritt ab.
    </p>

    <div class="pair">
      <section>
        <h2><label for="data">Das schickt das Backend</label></h2>
        <textarea id="data" class="data" spellcheck="false" [value]="json()" (input)="edit($event)"></textarea>
        <p role="status">{{ problem() ?? 'Gültige Daten' }}</p>
      </section>
      <section>
        <h2>Das zeichnet die Web-App</h2>
        <div class="drawing"><data2ui-case-view [view]="view()" [send]="send" /></div>
      </section>
    </div>
    @if (request(); as request) {
      <h2>Das ging zurück an das Backend</h2>
      <pre>{{ request }}</pre>
      <p>Das Backend hat den Schritt gespeichert und den neuen Stand geschickt: Er steht jetzt oben links.</p>
    }

    <h2>Der Weg der Daten</h2>
    <app-data-path />

    <h2>Was die Web-App in der Hand behält</h2>
    <dl class="control">
      <dt><a routerLink="/beispiele/groesse">Grösse</a></dt>
      <dd>Data2UI bleibt in seinem div. Ob es darin seine Grösse ändern darf, legst du fest.</dd>
      <dt><a routerLink="/beispiele/grenzen">Tempo und Menge</a></dt>
      <dd>Schickt das Backend zu viel, zeichnet Data2UI trotzdem nur so oft und so viel, wie du erlaubst.</dd>
      <dt><a routerLink="/beispiele/absturz">Abstürze</a></dt>
      <dd>Stürzt ein Abschnitt ab, laufen die anderen und die ganze Seite weiter.</dd>
      <dt><a routerLink="/beispiele/design">Design</a></dt>
      <dd>
        Euer angepasstes Syncfusion-Theme gilt auch hier. Titel, Reihenfolge und Komponenten lassen sich ersetzen.
      </dd>
    </dl>
  `,
})
export class ExplainerPage {
  protected readonly json = signal(START);
  protected readonly view = signal<CaseView>(parse(START));
  protected readonly problem = signal<string | null>(null);
  protected readonly request = signal<string | null>(null);

  /** Steht für das Backend: Es speichert die Eingabe und antwortet mit dem neuen Stand. */
  protected readonly send: SendInput = async (sectionId, input) => {
    const { caseId } = this.view();
    this.request.set(
      toJsonString(SubmitInputRequestSchema, create(SubmitInputRequestSchema, { caseId, sectionId, input }), {
        prettySpaces: 2,
      }),
    );
    const next = parse(toJsonString(CaseViewSchema, this.view()));
    for (const { id, content } of next.sections) {
      if (id !== sectionId || content.case !== 'nextSteps' || input.case !== 'step') continue;
      const step = content.value.steps.find((step) => step.id === input.value.stepId);
      if (!step) continue;
      step.done = input.value.done;
      step.doneBy = step.done ? 'Demo-Operator' : '';
      step.doneAt = step.done ? timestampNow() : undefined;
    }
    this.view.set(next);
    this.json.set(toJsonString(CaseViewSchema, next, { prettySpaces: 2 }));
    this.problem.set(null);
  };

  protected edit(event: Event): void {
    const json = (event.target as HTMLTextAreaElement).value;
    this.json.set(json);
    try {
      this.view.set(parse(json));
      this.problem.set(null);
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      this.problem.set(`Noch nicht gültig, rechts steht der letzte gültige Stand. ${reason}`);
    }
  }
}
