import { Component, computed, signal } from '@angular/core';
import { Data2uiCasePanel, resolveGrpcEndpoint } from '@rhein/syncfusion-data2ui';

@Component({
  selector: 'sample-endpoint',
  imports: [Data2uiCasePanel],
  template: `
    <form (submit)="connect($event)">
      <label>
        gRPC-Web endpoint
        <input
          #address
          type="text"
          autocomplete="off"
          spellcheck="false"
          autocapitalize="none"
          placeholder="grpc.example.com or localhost:5090"
          [value]="draft()"
          (input)="draft.set(address.value)"
          [attr.aria-invalid]="resolved() === null"
          aria-describedby="endpoint-preview"
        />
      </label>
      <button class="e-btn e-primary" type="submit" [disabled]="resolved() == null">Connect</button>
      <button class="e-btn" type="button" (click)="reset()">Use app default</button>
    </form>
    <p id="endpoint-preview" aria-live="polite">
      @if (resolved() === null) {
        <span class="invalid"
          >Enter a host, an HTTP(S) URL or a path starting with /. Omit credentials, queries and fragments.</span
        >
      } @else if (resolved() !== undefined && draft().trim() !== endpoint()) {
        Connect will use <code>{{ display(resolved()) }}</code>
      } @else {
        Use a trusted backend. This sample sends the example token <code>demo-token</code>.
      }
    </p>
    <div class="destination">
      <span>WatchCase and SubmitInput</span>
      <output aria-label="Active endpoint">{{ active() }}</output>
    </div>
    <div class="place">
      <!-- Keep the example token separate from any signed-in user's token. -->
      <data2ui-case-panel caseId="CONTROL-Switch" [grpcEndpoint]="endpoint()" accessToken="demo-token" />
    </div>
  `,
  styleUrl: './endpoint.css',
})
export class EndpointSample {
  protected readonly draft = signal('');
  protected readonly endpoint = signal<string | undefined>(undefined);
  protected readonly resolved = computed(() => {
    const address = this.draft().trim();
    return address ? resolveGrpcEndpoint(address) : undefined;
  });
  protected readonly active = computed(() => {
    const address = this.endpoint();
    return address ? this.display(resolveGrpcEndpoint(address)) : 'App default · ' + location.origin;
  });

  // The demo uses the page origin as its app-wide default.
  protected display(prefix: string | null | undefined): string {
    return new URL(prefix || '/', location.origin).href.replace(/\/$/, '');
  }

  protected connect(event: Event): void {
    event.preventDefault();
    if (this.resolved() != null) this.endpoint.set(this.draft().trim());
  }

  protected reset(): void {
    this.draft.set('');
    this.endpoint.set(undefined);
  }
}
