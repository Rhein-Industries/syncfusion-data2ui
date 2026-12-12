import { JsonPipe } from '@angular/common';
import { Component, linkedSignal, signal } from '@angular/core';
import { Data2uiCasePanel, type Data2uiErrorEvent } from '@rhein/syncfusion-data2ui';

/** Invented tokens. In your web app, the token comes from the service that signs people in. */
const PEOPLE = [
  { name: 'Ana', token: 'demo-token-ana' },
  { name: 'Ben', token: 'demo-token-ben' },
  { name: 'Guest without permission', token: 'demo-token-guest' },
  { name: 'Expired token', token: 'expired' },
];

@Component({
  selector: 'sample-token',
  imports: [Data2uiCasePanel, JsonPipe],
  template: `
    <p>
      @for (person of people; track person.name) {
        <button
          type="button"
          class="e-btn"
          [attr.aria-pressed]="token() === person.token"
          (click)="token.set(person.token)"
        >
          {{ person.name }}
        </button>
      }
    </p>
    <p>
      Header of every call: <code>Authorization: Bearer {{ token() }}</code>
    </p>
    @if (failure(); as event) {
      <p>Last <code>data2uiError</code> event for this token</p>
      <pre aria-label="Error event">{{ event | json }}</pre>
    }
    <div class="place">
      <!-- When the token changes, the panel reconnects with the new one at once. -->
      <data2ui-case-panel caseId="DEMO-2002" [accessToken]="token()" (data2uiError)="failure.set($event)" />
    </div>
  `,
  styles: `
    .place {
      width: 520px;
      max-width: 100%;
      height: 460px;
    }
  `,
})
export class TokenSample {
  protected readonly people = PEOPLE;
  protected readonly token = signal(PEOPLE[0].token);
  protected readonly failure = linkedSignal<string, Data2uiErrorEvent | null>({
    source: this.token,
    computation: () => null,
  });
}
