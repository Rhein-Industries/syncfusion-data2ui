import { Injectable, signal } from '@angular/core';
import { fromBinary } from '@bufbuild/protobuf';
import { anyUnpack } from '@bufbuild/protobuf/wkt';
import { base64Decode, base64Encode } from '@bufbuild/protobuf/wire';
import { GrpcDataEvent, type GrpcEvent, type GrpcMessage, type GrpcRequest } from '@ngx-grpc/common';
import type { GrpcHandler, GrpcInterceptor } from '@ngx-grpc/core';
import { Data2UiService } from '@rhein/syncfusion-data2ui';
import { StatusCode } from 'grpc-web';
import { isObservable, tap } from 'rxjs';
import { ReviewContextSchema } from './gen/example/review/v1/review_context_pb';

const { watchCase, submitInput } = Data2UiService.method;
const REQUESTS = { WatchCase: watchCase.input, SubmitInput: submitInput.input };
export type Call = keyof typeof REQUESTS;
export const CALLS = Object.keys(REQUESTS) as Call[];

interface Selection {
  selectedItemId: string;
  route: string;
}

interface Observation {
  sent: Selection;
  typeUrl: string;
  payload: string;
  received?: Selection;
  error?: string;
}

// These receipts are specific to the demo backend. No change to the library's wire contract.
function receipt(call: Call, event: GrpcEvent<GrpcMessage>): Selection | undefined {
  if (event instanceof GrpcDataEvent) {
    if (call !== 'WatchCase') return;
    const { view } = fromBinary(watchCase.output, event.data.serializeBinary());
    const data = view?.sections.find(({ id }) => id === 'review-context')?.content;
    if (data?.case !== 'facts') return;
    const values = new Map(data.value.facts.map(({ label, value }) => [label, value]));
    return { selectedItemId: values.get('Part') ?? '', route: values.get('Route') ?? '' };
  }
  if (call === 'SubmitInput' && event.metadata.has('demo-review-context')) {
    const bytes = base64Decode(event.metadata.get('demo-review-context'));
    return fromBinary(ReviewContextSchema, bytes);
  }
  return;
}

/** Inspect the actual outgoing bytes and the server's reply, scoped to this sample. */
@Injectable()
export class ContextCallLog implements GrpcInterceptor {
  private readonly observed = signal<Partial<Record<Call, Observation>>>({});
  readonly calls = this.observed.asReadonly();

  intercept<Q extends GrpcMessage, S extends GrpcMessage>(request: GrpcRequest<Q, S>, next: GrpcHandler) {
    const call = CALLS.find((name) => request.path === `/${Data2UiService.typeName}/${name}`);
    if (!call || isObservable(request.requestData)) return next.handle(request);

    const { context } = fromBinary(REQUESTS[call], request.requestData.serializeBinary());
    const sent = context && anyUnpack(context, ReviewContextSchema);
    if (!context || !sent) return next.handle(request);

    const entry: Observation = { sent, typeUrl: context.typeUrl, payload: base64Encode(context.value) };
    this.observed.update((current) =>
      call === 'WatchCase' ? { WatchCase: entry } : { ...current, SubmitInput: entry },
    );

    return next.handle(request).pipe(
      tap((event) => {
        // Ignore late saves after switching parts, repeated stream updates and heartbeats.
        if (this.observed()[call] !== entry) return;
        let result: Observation;
        if (!(event instanceof GrpcDataEvent) && event.statusCode !== StatusCode.OK) {
          const error =
            event.statusCode === StatusCode.INVALID_ARGUMENT
              ? 'Context rejected. Use part-a or part-b and a local path without a query or fragment.'
              : `Call failed (gRPC ${event.statusCode}).`;
          result = { ...entry, error };
        } else {
          try {
            const received = receipt(call, event);
            if (!received) return;
            result = { ...entry, received };
          } catch {
            // A diagnostic must never turn a successful save into a failed one.
            result = { ...entry, error: 'The backend receipt could not be read.' };
          }
        }
        this.observed.update((current) => ({ ...current, [call]: result }));
      }),
    );
  }
}
