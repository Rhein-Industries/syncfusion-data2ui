import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

const STEPS = [
  {
    title: 'The assistant assesses the case',
    text: 'It can suggest content such as a briefing or a list of upcoming tasks.',
  },
  {
    title: 'The backend holds the state',
    text: 'It sends the current data and can request a control by name, such as a Switch.',
  },
  {
    title: 'The web UI listens',
    text: 'When an operator opens the case, their browser gets the whole state, and the new one after every change.',
  },
  {
    title: 'The package draws',
    text: 'The app chooses the allowed controls, can substitute a compatible one and supplies the theme.',
  },
  {
    title: 'The operator answers',
    text: 'The new value goes to the backend, which verifies it before saving.',
  },
  { title: 'Everyone sees the same state', text: 'The backend sends the new state to everyone who has the case open.' },
];

/** Diagram of the paths between assistant, backend and browser. One step can be highlighted. */
@Component({
  selector: 'app-data-path',
  imports: [RouterLink],
  template: `
    <div class="path">
      <svg viewBox="0 0 1000 230" role="img" aria-label="Assistant, backend and web UI with the paths of the data">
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
        <text x="308" y="22">not part of the contract</text>
        <text x="692" y="22">gRPC-Web, data2ui.proto</text>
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
      This package does not define who runs the backend. The backend only has to fulfill the contract. The example
      backend of this demo and the guide <a routerLink="/guides/backend">Building the backend</a> show how.
    </p>
  `,
})
export class DataPath {
  protected readonly steps = STEPS;
  protected readonly step = signal(1);
  protected readonly boxes = [
    { x: 2, name: 'Assistant', role: 'assesses cases', steps: [1] },
    { x: 385, name: 'Backend', role: 'fulfills the contract', steps: [2] },
    { x: 768, name: 'Web UI', role: 'web app with this package', steps: [4] },
  ];
  protected readonly arrows = [
    { steps: [1], path: 'M232 130H383', x: 308, y: 122, label: 'Assessment' },
    { steps: [3, 6], path: 'M615 130H766', x: 692, y: 122, label: 'WatchCase' },
    { steps: [5], path: 'M768 180H617', x: 692, y: 172, label: 'SubmitInput' },
  ];
}
