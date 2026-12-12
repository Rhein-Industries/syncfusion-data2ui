import { fromBinary } from '@bufbuild/protobuf';
import { GrpcDataEvent, type GrpcEvent, type GrpcMessage, type GrpcRequest } from '@ngx-grpc/common';
import type { GrpcHandler, GrpcInterceptor } from '@ngx-grpc/core';
import { type CaseView, Data2UiService, type SubmitInputRequest } from '@rhein/syncfusion-data2ui';
import { isObservable, tap } from 'rxjs';

const { watchCase, submitInput } = Data2UiService.method;
const service = '/' + Data2UiService.typeName + '/';

/** Observe the panel's own stream. The demo never opens a second connection for its preview. */
export function observeCase(
  onView: (view: CaseView) => void,
  onInput?: (input: SubmitInputRequest) => void,
): GrpcInterceptor {
  return {
    intercept<Q extends GrpcMessage, S extends GrpcMessage>(request: GrpcRequest<Q, S>, next: GrpcHandler) {
      if (isObservable(request.requestData)) return next.handle(request);
      if (onInput && request.path === service + submitInput.name) {
        onInput(fromBinary(submitInput.input, request.requestData.serializeBinary()));
      }
      if (request.path !== service + watchCase.name) return next.handle(request);
      return next.handle(request).pipe(
        tap((event: GrpcEvent<S>) => {
          if (!(event instanceof GrpcDataEvent)) return;
          const view = fromBinary(watchCase.output, event.data.serializeBinary()).view;
          if (view) onView(view);
        }),
      );
    },
  };
}
