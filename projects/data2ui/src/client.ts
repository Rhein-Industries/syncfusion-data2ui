import { Injectable, inject } from '@angular/core';
import {
  type DescMessage,
  type DescMethod,
  type MessageInitShape,
  type MessageShape,
  create,
} from '@bufbuild/protobuf';
import { GrpcCallType, type GrpcClient, type GrpcClientFactory, GrpcDataEvent, GrpcMetadata } from '@ngx-grpc/common';
import { GRPC_CLIENT_FACTORY, GRPC_INTERCEPTORS, GrpcHandler, type GrpcInterceptor } from '@ngx-grpc/core';
import { GRPC_WEB_CLIENT_DEFAULT_SETTINGS, GrpcWebClient, type GrpcWebClientSettings } from '@ngx-grpc/grpc-web-client';
import { RpcError, StatusCode } from 'grpc-web';
import {
  EMPTY,
  type Observable,
  type Subscription,
  defer,
  firstValueFrom,
  fromEvent,
  mergeMap,
  of,
  takeUntil,
  timeout,
} from 'rxjs';
import { DATA2UI_CONFIG } from '@rhein/syncfusion-data2ui/config';
import type { Data2uiContext } from './context';
import { type CaseView, Data2UiService } from './gen/rhein/data2ui/v1/data2ui_pb';
import { grpcMessage } from './grpc-message';
import { injectLimits } from './limits';
import { MessageTooLargeError } from './rpc-errors';
import { type OperatorInput, TooManyInputsError } from './section';

const INPUT_DEADLINE_MS = 10_000;
type WatchEvent = { view: CaseView | null } | { error: unknown };

/** gRPC-Web connection to the backend. Belongs to one panel, so that the panel's settings apply. */
@Injectable()
export class Data2uiClient {
  private readonly config = inject(DATA2UI_CONFIG);
  private readonly limits = injectLimits();
  private readonly handler = new GrpcHandler([
    ...[inject(GRPC_INTERCEPTORS, { optional: true }) as GrpcInterceptor | GrpcInterceptor[] | null]
      .flat()
      .filter((item) => item !== null),
    ...(this.config.interceptors ?? []),
  ]);
  private readonly defaults = inject(GRPC_WEB_CLIENT_DEFAULT_SETTINGS, {
    optional: true,
  }) as GrpcWebClientSettings | null;
  private readonly factory = inject(GRPC_CLIENT_FACTORY, {
    optional: true,
  }) as GrpcClientFactory<GrpcWebClientSettings> | null;
  private transport?: GrpcClient<GrpcWebClientSettings>;
  /** Set once before the first call. Undefined inherits settings, null indicates an invalid address. */
  grpcEndpoint?: string | null;
  /** The token given to the panel itself. `undefined` means: use the one from the configuration. */
  accessToken: () => string | null | undefined = () => undefined;

  /**
   * The current state, then every new one. `null` is a heartbeat without a new state. Ends with an
   * error if the connection breaks.
   */
  async *watch(caseId: string, signal: AbortSignal, context?: Data2uiContext): AsyncGenerator<CaseView | null> {
    if (signal.aborted) return;
    let subscription: Subscription | undefined;
    const reader = new ReadableStream<WatchEvent>({
      start: (controller) => {
        subscription = this.call(Data2UiService.method.watchCase, { caseId, context })
          .pipe(takeUntil(fromEvent(signal, 'abort')))
          .subscribe({
            next: ({ view }) => controller.enqueue({ view: view ?? null }),
            error: (error) => {
              controller.enqueue({ error });
              controller.close();
            },
            complete: () => controller.close(),
          });
      },
    }).getReader();
    try {
      while (!signal.aborted) {
        const event = await reader.read();
        if (event.done || signal.aborted) return;
        if ('error' in event.value) throw event.value.error;
        yield event.value.view;
      }
    } finally {
      subscription?.unsubscribe();
      reader.releaseLock();
    }
  }

  async submit(caseId: string, sectionId: string, input: OperatorInput, context?: Data2uiContext): Promise<void> {
    try {
      await firstValueFrom(
        this.call(Data2UiService.method.submitInput, { caseId, sectionId, input, context }, INPUT_DEADLINE_MS).pipe(
          timeout({ first: INPUT_DEADLINE_MS }),
        ),
      );
    } catch (error) {
      throw error instanceof RpcError && error.code === StatusCode.RESOURCE_EXHAUSTED
        ? new TooManyInputsError('Input rate limit exceeded', { cause: error })
        : error;
    }
  }

  private createTransport() {
    const { defaults, factory, grpcEndpoint } = this;
    if (grpcEndpoint === null) throw new RpcError(StatusCode.INVALID_ARGUMENT, 'Invalid gRPC-Web endpoint', {});
    const settings: GrpcWebClientSettings = {
      ...defaults,
      host: grpcEndpoint ?? (this.config.baseUrl ?? defaults?.host ?? '').replace(/\/+$/, ''),
      withCredentials: this.config.withCredentials ?? defaults?.withCredentials,
      // grpc-web uses XHR. Only text mode can deliver messages while the response is open.
      format: 'text',
    };
    return factory?.createClient(Data2UiService.typeName, settings) ?? new GrpcWebClient(settings);
  }

  private call<I extends DescMessage, O extends DescMessage>(
    method: DescMethod & { input: I; output: O },
    input: MessageInitShape<I>,
    deadlineMs?: number,
  ): Observable<MessageShape<O>> {
    return defer(async () => {
      const client = (this.transport ??= this.createTransport());
      const metadata = new GrpcMetadata();
      const own = this.accessToken();
      const token = own === undefined ? await this.config.accessToken?.() : own;
      if (token) metadata.set('authorization', `Bearer ${token.replace(/^Bearer\s+/i, '')}`);
      if (deadlineMs !== undefined) metadata.set('deadline', String(Date.now() + deadlineMs));
      return { client, requestMetadata: metadata };
    }).pipe(
      mergeMap(({ client, requestMetadata }) => {
        const requestClass = grpcMessage(method.input, { registry: this.config.contextRegistry });
        let tooLarge: MessageTooLargeError | undefined;
        const responseClass = grpcMessage(method.output, {
          validateSize: (bytes) => {
            if (bytes <= this.limits.bytesPerMessage) return;
            tooLarge = new MessageTooLargeError(`${bytes} bytes received, ${this.limits.bytesPerMessage} allowed`);
            throw tooLarge;
          },
        });
        return this.handler
          .handle({
            path: `/${method.parent.typeName}/${method.name}`,
            client,
            type: method.methodKind === 'unary' ? GrpcCallType.unary : GrpcCallType.serverStream,
            requestData: new requestClass(create(method.input, input)),
            requestMetadata,
            requestClass,
            responseClass,
          })
          .pipe(
            mergeMap((event) => {
              if (event instanceof GrpcDataEvent) return of(event.data.value);
              if (event.statusCode === StatusCode.OK) return EMPTY;
              throw tooLarge ?? new RpcError(event.statusCode, event.statusMessage, event.metadata.toObject());
            }),
          );
      }),
    );
  }
}
