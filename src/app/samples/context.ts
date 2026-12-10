import { Component, Injectable, computed, inject, signal } from '@angular/core';
import { fromBinary } from '@bufbuild/protobuf';
import { anyUnpack } from '@bufbuild/protobuf/wkt';
import { base64Encode } from '@bufbuild/protobuf/wire';
import type { GrpcMessage, GrpcRequest } from '@ngx-grpc/common';
import type { GrpcHandler, GrpcInterceptor } from '@ngx-grpc/core';
import { createData2uiContext, Data2UiService, Data2uiCasePanel } from '@rhein/syncfusion-data2ui';
import { provideData2ui } from '@rhein/syncfusion-data2ui/config';
import { isObservable } from 'rxjs';
import { ReviewContextSchema } from './gen/example/review/v1/review_context_pb';

const PARTS = [
  { id: 'part-a', label: 'Part A' },
  { id: 'part-b', label: 'Part B' },
];
const INITIAL_ROUTE = '/review/queue';

const REQUESTS = {
  WatchCase: Data2UiService.method.watchCase.input,
  SubmitInput: Data2UiService.method.submitInput.input,
};
type Call = keyof typeof REQUESTS;
const CALLS = Object.keys(REQUESTS) as Call[];

interface ObservedContext {
  selectedItemId: string;
  route: string;
  typeUrl: string;
  payload: string;
}

/** Reads the actual serialized requests for this sample before forwarding them unchanged. */
@Injectable()
class ContextCallLog implements GrpcInterceptor {
  private readonly observed = signal<Partial<Record<Call, ObservedContext>>>({});
  readonly calls = this.observed.asReadonly();

  intercept<Q extends GrpcMessage, S extends GrpcMessage>(request: GrpcRequest<Q, S>, next: GrpcHandler) {
    const call = CALLS.find((name) => request.path === `/${Data2UiService.typeName}/${name}`);
    if (call && !isObservable(request.requestData)) {
      const { context } = fromBinary(REQUESTS[call], request.requestData.serializeBinary());
      const decoded = context && anyUnpack(context, ReviewContextSchema);
      if (context && decoded) {
        this.observed.update((current) => ({
          ...current,
          [call]: {
            selectedItemId: decoded.selectedItemId,
            route: decoded.route,
            typeUrl: context.typeUrl,
            payload: base64Encode(context.value),
          },
        }));
      }
    }
    return next.handle(request);
  }
}

@Component({
  selector: 'sample-context',
  imports: [Data2uiCasePanel],
  providers: [ContextCallLog, provideData2ui(() => ({ interceptors: [inject(ContextCallLog)] }))],
  template: `
    <form class="selection" (submit)="apply($event, part.value, route.value)">
      <div class="field">
        <label for="sample-context-part">Selected part</label>
        <select #part id="sample-context-part">
          @for (option of parts; track option.id) {
            <option [value]="option.id">{{ option.label }}</option>
          }
        </select>
      </div>
      <div class="field">
        <label for="sample-context-route">Route</label>
        <input
          #route
          id="sample-context-route"
          type="text"
          [value]="initialRoute"
          aria-describedby="sample-context-route-note"
        />
      </div>
      <button type="submit" class="e-btn e-primary">Apply context</button>
    </form>
    <p id="sample-context-route-note">The route goes in the request context. The demo stays on this page.</p>
    <div class="example">
      <div class="place">
        <data2ui-case-panel caseId="DEMO-2001" [context]="context()" />
      </div>
      <section class="observed" aria-labelledby="sample-context-outgoing">
        <h3 id="sample-context-outgoing">Latest outgoing calls</h3>
        @for (call of callNames; track call) {
          <h4>{{ call }}</h4>
          @if (observed()[call]; as entry) {
            <dl>
              <dt>Selected part</dt>
              <dd>
                <code>{{ entry.selectedItemId }}</code>
              </dd>
              <dt>Route</dt>
              <dd>
                <code>{{ entry.route || '(empty)' }}</code>
              </dd>
              <dt>Type URL</dt>
              <dd>
                <code>{{ entry.typeUrl }}</code>
              </dd>
              <dt>Payload (base64)</dt>
              <dd>
                <code>{{ entry.payload }}</code>
              </dd>
            </dl>
          } @else {
            <p>Waiting for a call.</p>
          }
        }
      </section>
    </div>
  `,
  styles: `
    .selection {
      display: flex;
      flex-wrap: wrap;
      align-items: end;
      gap: 12px;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .selection :is(input, select) {
      font: inherit;
      padding: 4px 8px;
    }
    .example {
      display: flex;
      flex-wrap: wrap;
      gap: 24px;
    }
    .place {
      flex: 1 1 360px;
      min-width: 0;
      max-width: 520px;
      height: 460px;
    }
    .observed {
      flex: 1 1 280px;
      min-width: 0;
    }
    .observed dl {
      display: grid;
      grid-template-columns: max-content minmax(0, 1fr);
      gap: 4px 12px;
    }
    .observed dd {
      margin: 0;
      overflow-wrap: anywhere;
    }
  `,
})
export class ContextSample {
  protected readonly parts = PARTS;
  protected readonly initialRoute = INITIAL_ROUTE;
  protected readonly callNames = CALLS;
  protected readonly observed = inject(ContextCallLog).calls;
  private readonly selection = signal({ selectedItemId: PARTS[0].id, route: INITIAL_ROUTE });
  protected readonly context = computed(() => createData2uiContext(ReviewContextSchema, this.selection()));

  protected apply(event: Event, selectedItemId: string, route: string): void {
    event.preventDefault();
    this.selection.set({ selectedItemId, route });
  }
}
