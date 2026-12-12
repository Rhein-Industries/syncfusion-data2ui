import { JsonPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { Data2uiCasePanel } from '@rhein/syncfusion-data2ui';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';
import { ControlLog, groups } from './control-log';

@Component({
  selector: 'sample-controls',
  imports: [Data2uiCasePanel, JsonPipe],
  providers: [
    ControlLog,
    provideData2ui(() => {
      const log = inject(ControlLog);
      return { controls: log.registry, interceptors: [log.interceptor] };
    }),
  ],
  template: `
    <link rel="stylesheet" href="/control-theme.css" />
    <div class="selectors">
      <label>
        Backend request
        <select #choice [value]="log.selection()" (change)="log.select(choice.value)">
          @for (group of groups; track group.label) {
            <optgroup [label]="group.label">
              @for (name of group.names; track name) {
                <option [value]="name" [selected]="name === log.selection()">{{ name }}</option>
              }
            </optgroup>
          }
        </select>
      </label>
      <label>
        Angular app
        <select #policy [value]="log.mode()" (change)="log.changeMode(policy.value)">
          <option value="allow">Use requested component</option>
          @if (log.requested().autoSave) {
            <option value="manual">Require Send</option>
          }
          @for (option of log.alternatives(); track option.name) {
            <option [value]="option.name">Use {{ option.name }} instead</option>
          }
          <option value="block">Block this component</option>
        </select>
      </label>
    </div>
    <div class="preview">
      <section>
        <h3>Rendered by Angular</h3>
        <div class="place">
          <data2ui-case-panel [caseId]="log.caseId()" />
        </div>
      </section>
      <section class="wire">
        <h3>From the backend <code>WatchCase</code></h3>
        @if (log.received(); as field) {
          <pre aria-label="Control request">{{ field | json }}</pre>
        } @else {
          <p>Waiting for the backend…</p>
        }
        <h3>To the backend <code>SubmitInput</code></h3>
        @if (log.submitted(); as submitted) {
          <pre aria-label="Control input">{{ submitted | json }}</pre>
          @if (log.confirmed()) {
            <p class="confirmed" role="status">Confirmed by the backend</p>
          }
        } @else if (log.mode() === 'block') {
          <p>The app has declined this request. No value will be sent.</p>
        } @else if (log.registry()[log.selection()]?.autoSave) {
          <p>Change the value to see the request. This control saves automatically.</p>
        } @else if (log.registry()[log.selection()]?.editable) {
          <p>Change the value and choose Send to see the request.</p>
        } @else {
          <p>This example is read-only.</p>
        }
      </section>
    </div>
  `,
  styleUrl: './controls.css',
})
export class ControlsSample {
  protected readonly log = inject(ControlLog);
  protected readonly groups = groups;
}
