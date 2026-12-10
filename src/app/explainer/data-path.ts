import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

const STEPS = [
  {
    title: 'Der Assistent wertet aus',
    text: 'Er liefert Inhalte: ein Briefing, nächste Schritte, Messwerte. Kein Layout.',
  },
  {
    title: 'Das Backend hält den Stand',
    text: 'Es merkt sich zu jedem Case die neueste Auswertung. In dieser Demo erfindet es sie selbst.',
  },
  {
    title: 'Die Web-UI hört zu',
    text: 'Öffnet ein Operator den Case, bekommt sein Browser den ganzen Stand, und bei jeder Änderung den neuen.',
  },
  { title: 'Das Paket zeichnet', text: 'Zu jedem Datentyp gehört eine Komponente. Das Theme kommt von der Web-App.' },
  {
    title: 'Der Operator antwortet',
    text: 'Ein Haken geht an das Backend. Erst wenn es ihn gespeichert hat, gilt er.',
  },
  { title: 'Alle sehen dasselbe', text: 'Das Backend schickt den neuen Stand an alle, die den Case offen haben.' },
];

/** Schema der Wege zwischen Assistent, Backend und Browser. Ein Schritt lässt sich hervorheben. */
@Component({
  selector: 'app-data-path',
  imports: [RouterLink],
  template: `
    <div class="path">
      <svg viewBox="0 0 1000 230" role="img" aria-label="Assistent, Backend und Web-UI mit den Wegen der Daten">
        <defs>
          <marker id="tip" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0 0L10 5L0 10z" fill="context-stroke" />
          </marker>
        </defs>
        @for (box of boxes; track box.name) {
          <g [class.active]="box.steps.includes(step())">
            <rect [attr.x]="box.x" y="30" width="230" height="180" rx="8" />
            <text class="name" [attr.x]="box.x + 115" y="66">{{ box.name }}</text>
            <text [attr.x]="box.x + 115" y="90">{{ box.role }}</text>
          </g>
        }
        <text x="308" y="22">nicht Teil des Vertrags</text>
        <text x="692" y="22">gRPC-Web nach data2ui.proto</text>
        @for (arrow of arrows; track arrow.label) {
          <g class="arrow" [class.active]="arrow.steps.includes(step())">
            <path [attr.d]="arrow.path" marker-end="url(#tip)" />
            <text [attr.x]="arrow.x" [attr.y]="arrow.y">{{ arrow.label }}</text>
          </g>
        }
      </svg>
    </div>
    <ol class="steps">
      @for (item of steps; track $index) {
        <li>
          <button type="button" [attr.aria-pressed]="step() === $index + 1" (click)="step.set($index + 1)">
            <strong>{{ $index + 1 }}. {{ item.title }}</strong>
            <span>{{ item.text }}</span>
          </button>
        </li>
      }
    </ol>
    <p>
      Wer das Backend betreibt, legt dieses Paket nicht fest. Es muss nur den Vertrag erfüllen. Wie das geht, zeigen das
      Beispiel-Backend dieser Demo und die Anleitung <a routerLink="/anleitungen/backend">Backend bauen</a>.
    </p>
  `,
})
export class DataPath {
  protected readonly steps = STEPS;
  protected readonly step = signal(1);
  protected readonly boxes = [
    { x: 2, name: 'Assistent', role: 'wertet Cases aus', steps: [1] },
    { x: 385, name: 'Backend', role: 'erfüllt den Vertrag', steps: [2] },
    { x: 768, name: 'Web-UI', role: 'Web-App mit diesem Paket', steps: [4] },
  ];
  protected readonly arrows = [
    { steps: [1], path: 'M232 130H383', x: 308, y: 122, label: 'Auswertung' },
    { steps: [3, 6], path: 'M615 130H766', x: 692, y: 122, label: 'WatchCase' },
    { steps: [5], path: 'M768 180H617', x: 692, y: 172, label: 'SubmitInput' },
  ];
}
