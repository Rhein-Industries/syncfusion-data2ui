import { NgComponentOutlet } from '@angular/common';
import { Component, type Type, computed, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Code, type CodeFile } from '../shared/code';
import { ContextSample } from './context';
import { ControlsSample } from './controls';
import { CrashSample } from './crash';
import { DesignSample } from './design';
import { EndpointSample } from './endpoint';
import { LimitsSample } from './limits';
import { OwnDataSample } from './own-data';
import { PanelSample } from './panel';
import { SidebarSample } from './sidebar';
import { SizeSample } from './size';
import { TokenSample } from './token';
import { demoRenderers } from '../shared/renderers';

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
    title: 'Put it into a div',
    text: 'The panel connects to the backend and stays up to date. Open the page in two windows and tick a step: the tick appears in both.',
    component: PanelSample,
    files: [
      frontend('panel.ts'),
      backend('server.py'),
      backend('store.py'),
      backend('demo.py'),
      { path: 'data2ui.proto', side: 'Contract' },
    ],
  },
  {
    id: 'controls',
    title: 'Request a Syncfusion control',
    text: 'Pick a live backend example. The app can show the requested control, substitute one that accepts the same data, or block it. Compare the incoming data with the value sent back.',
    component: ControlsSample,
    files: [
      frontend('controls.ts'),
      frontend('control-catalog.ts'),
      frontend('control-log.ts'),
      frontend('observe-case.ts'),
      backend('samples/controls.py'),
      backend('control_validation.py'),
      { path: 'data2ui.proto', side: 'Contract' },
    ],
  },
  {
    id: 'sidebar',
    title: 'Collapsible sidebar',
    text: 'Pick a star or change the stage to save it immediately. The project name and notes wait for Send. Fold the sidebar and reopen Details to return to your draft.',
    component: SidebarSample,
    files: [
      frontend('sidebar.ts'),
      frontend('sidebar.css'),
      backend('samples/sidebar.py'),
      frontend('observe-case.ts'),
      frontend('control-catalog.ts'),
      { path: 'data2ui.proto', side: 'Contract' },
    ],
  },
  {
    id: 'endpoint',
    title: 'Choose a gRPC-Web endpoint',
    text: 'Enter a host or URL, check the destination and choose Connect. With npm run dev, try localhost:5090 to reach the example backend directly. Toggle the switch to send a value to the same backend.',
    component: EndpointSample,
    files: [frontend('endpoint.ts'), frontend('endpoint.css'), backend('development.py')],
  },
  {
    id: 'token',
    title: 'Pass the bearer token',
    text: 'The panel sends the token with every call. Switch between Ana and Ben and tick a step: the backend knows from the token who it was. Try the expired token and the guest account to compare the error events and retry behavior. As soon as you choose Ana or Ben again, the panel reconnects.',
    component: TokenSample,
    files: [frontend('token.ts'), backend('auth.py'), backend('server.py')],
  },
  {
    id: 'context',
    title: 'Send part and route context',
    text: 'Choose a part and apply the context to load its checklist. Tick a step to compare the outgoing Protobuf with what the backend received. Enable the current route to try navigation.',
    component: ContextSample,
    files: [
      frontend('context.ts'),
      frontend('context-log.ts'),
      frontend('context.css'),
      backend('samples/context.py'),
      backend('server.py'),
      { path: 'review_context.proto', side: 'Contract' },
      { path: 'data2ui.proto', side: 'Contract' },
    ],
  },
  {
    id: 'size',
    title: 'Control the size',
    text: 'The assistant requests a different size every 12 seconds. The web app decides whether to grant it. If you choose a size in the panel yourself or drag its corner, your choice applies. The solid line is the panel, the dashed line is the div.',
    component: SizeSample,
    files: [frontend('size.ts'), backend('samples/size.py')],
  },
  {
    id: 'limits',
    title: 'Limit rate and volume',
    text: 'On the left, the backend sends 100 states per second with 2000 facts each. The panel draws one state per second and shows five facts. On the right, three inputs per minute are allowed: the fourth is not sent, and the tick jumps back. The backend has its own limits (server.py): INPUTS_PER_MINUTE and STREAMS_PER_PERSON.',
    component: LimitsSample,
    files: [frontend('limits.ts'), backend('server.py'), backend('limit.py'), backend('samples/flood.py')],
  },
  {
    id: 'crash',
    title: 'Contain crashes',
    text: 'A section with a bug crashes. The other section and the page keep running, and the crashed section is back with the next valid data. It restarts by itself at most three times per minute. After that, "Try again" brings it back.',
    component: CrashSample,
    files: [frontend('crash.ts'), frontend('fragile-facts.ts')],
  },
  {
    id: 'design',
    title: 'Change the design',
    text: 'Custom titles, a custom order and a custom component for the next steps. Nothing changes in the backend.',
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
    id: 'own-data',
    title: 'Without gRPC-Web',
    text: 'For tests, or if the web app already gets the data in another way: the same display without a connection.',
    component: OwnDataSample,
    files: [frontend('own-data.ts')],
  },
];

@Component({
  selector: 'app-samples-page',
  imports: [Code, NgComponentOutlet, RouterLink, RouterLinkActive],
  providers: [demoRenderers],
  template: `
    <div class="with-menu">
      <nav class="menu" aria-label="Samples">
        @for (sample of samples; track sample.id) {
          <a [routerLink]="['/samples', sample.id]" routerLinkActive="active" ariaCurrentWhenActive="page">{{
            sample.title
          }}</a>
        }
      </nav>
      <article>
        <h1>{{ sample().title }}</h1>
        <p class="lead">{{ sample().text }}</p>
        <h2>Sample</h2>
        <section class="stage" [class.sidebar-stage]="sample().id === 'sidebar'">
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
