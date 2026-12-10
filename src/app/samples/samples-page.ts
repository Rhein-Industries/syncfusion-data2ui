import { NgComponentOutlet } from '@angular/common';
import { Component, type Type, computed, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Code, type CodeFile } from '../shared/code';
import { CrashSample } from './crash';
import { DesignSample } from './design';
import { LimitsSample } from './limits';
import { OwnDataSample } from './own-data';
import { PanelSample } from './panel';
import { SizeSample } from './size';

interface Sample {
  id: string;
  title: string;
  text: string;
  component: Type<unknown>;
  files: CodeFile[];
}

const frontend = (path: string): CodeFile => ({ path: `samples/${path}`, side: 'Frontend' });
const backend = (path: string): CodeFile => ({ path: `backend/${path}`, side: 'Backend' });

const SAMPLES: Sample[] = [
  {
    id: 'panel',
    title: 'In ein div einbauen',
    text: 'Das Panel verbindet sich mit dem Backend und bleibt aktuell. Öffne die Seite in zwei Fenstern und hake einen Schritt ab: Er erscheint in beiden.',
    component: PanelSample,
    files: [
      frontend('panel.ts'),
      backend('server.py'),
      backend('store.py'),
      backend('demo.py'),
      { path: 'data2ui.proto', side: 'Vertrag' },
    ],
  },
  {
    id: 'groesse',
    title: 'Grösse steuern',
    text: 'Der Assistent wünscht sich alle 12 Sekunden eine andere Grösse. Ob er sie bekommt, bestimmt die Web-App. Wählst du im Panel selbst eine Grösse oder ziehst an seiner Ecke, gilt deine Wahl. Die durchgezogene Linie ist das Panel, die gestrichelte das div.',
    component: SizeSample,
    files: [frontend('size.ts'), backend('samples/size.py')],
  },
  {
    id: 'grenzen',
    title: 'Tempo und Menge begrenzen',
    text: 'Links schickt das Backend 100 Stände je Sekunde mit je 2000 Angaben. Das Panel zeichnet einen je Sekunde und zeigt fünf. Rechts sind drei Eingaben je Minute erlaubt: Der vierte Haken springt zurück. Das Backend hat eigene Grenzen (server.py): INPUTS_PER_MINUTE und STREAMS_PER_PERSON.',
    component: LimitsSample,
    files: [frontend('limits.ts'), backend('server.py'), backend('limit.py'), backend('samples/flood.py')],
  },
  {
    id: 'absturz',
    title: 'Abstürze abfangen',
    text: 'Ein fehlerhafter Abschnitt stürzt ab. Der andere Abschnitt und die Seite laufen weiter, und mit den nächsten gültigen Daten ist er wieder da. Von selbst geschieht das höchstens dreimal je Minute, danach hilft «Nochmals versuchen».',
    component: CrashSample,
    files: [frontend('crash.ts'), frontend('fragile-facts.ts')],
  },
  {
    id: 'design',
    title: 'Design anpassen',
    text: 'Eigene Titel, eine eigene Reihenfolge und eine eigene Komponente für Next Steps. Am Backend ändert sich dafür nichts.',
    component: DesignSample,
    files: [
      frontend('design.ts'),
      frontend('own-next-steps.ts'),
      frontend('design.css'),
      backend('demo.py'),
      backend('server.py'),
    ],
  },
  {
    id: 'eigene-daten',
    title: 'Ohne gRPC-Web',
    text: 'Für Tests, oder wenn die Web-App die Daten schon auf einem anderen Weg hat: dieselbe Anzeige ohne Verbindung.',
    component: OwnDataSample,
    files: [frontend('own-data.ts')],
  },
];

@Component({
  selector: 'app-samples-page',
  imports: [Code, NgComponentOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="with-menu">
      <nav class="menu" aria-label="Beispiele">
        @for (sample of samples; track sample.id) {
          <a [routerLink]="['/beispiele', sample.id]" routerLinkActive="active" ariaCurrentWhenActive="page">{{
            sample.title
          }}</a>
        }
      </nav>
      <article>
        <h1>{{ sample().title }}</h1>
        <p class="lead">{{ sample().text }}</p>
        <h2>Beispiel</h2>
        <section class="stage">
          <ng-container *ngComponentOutlet="sample().component" />
        </section>
        <h2>Code</h2>
        <app-code [files]="sample().files" />
      </article>
    </div>
  `,
})
export class SamplesPage {
  readonly id = input<string>();
  protected readonly samples = SAMPLES;
  protected readonly sample = computed(() => SAMPLES.find(({ id }) => id === this.id()) ?? SAMPLES[0]);
}
