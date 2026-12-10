import { Injectable, inject } from '@angular/core';
import {
  type DescMessage,
  type DescMethod,
  type MessageInitShape,
  type MessageShape,
  create,
  fromBinary,
  toBinary,
  toJson,
} from '@bufbuild/protobuf';
import { base64Decode } from '@bufbuild/protobuf/wire';
import {
  GrpcCallType,
  type GrpcClientFactory,
  GrpcDataEvent,
  type GrpcMessage,
  type GrpcMessageClass,
  GrpcMetadata,
} from '@ngx-grpc/common';
import { GRPC_CLIENT_FACTORY, GRPC_INTERCEPTORS, GrpcHandler, type GrpcInterceptor } from '@ngx-grpc/core';
import { GRPC_WEB_CLIENT_DEFAULT_SETTINGS, GrpcWebClient, type GrpcWebClientSettings } from '@ngx-grpc/grpc-web-client';
import type { BinaryReader, BinaryWriter, ByteSource } from 'google-protobuf';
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
import { DATA2UI_CONFIG } from './config';
import type { Data2uiContext } from './context';
import { type CaseView, Data2UiService } from './gen/rhein/data2ui/v1/data2ui_pb';
import { injectLimits } from './limits';
import { type OperatorInput, TooManyInputsError } from './section';

/** Why no data is coming at the moment. */
export type Problem = 'offline' | 'busy' | 'too-large' | 'signed-out' | 'denied' | 'rejected';

class MessageTooLargeError extends Error {}

export function problemOf(error: unknown): Problem {
  if (error instanceof MessageTooLargeError) return 'too-large';
  switch (error instanceof RpcError ? error.code : undefined) {
    case StatusCode.RESOURCE_EXHAUSTED:
      return 'busy';
    case StatusCode.UNAUTHENTICATED:
      return 'signed-out';
    case StatusCode.PERMISSION_DENIED:
      return 'denied';
    case StatusCode.INVALID_ARGUMENT:
    case StatusCode.NOT_FOUND:
    case StatusCode.UNIMPLEMENTED:
      return 'rejected';
    default:
      return 'offline';
  }
}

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
  private readonly transport = this.createTransport();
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
        ? new TooManyInputsError()
        : error;
    }
  }

  private createTransport() {
    const defaults = inject(GRPC_WEB_CLIENT_DEFAULT_SETTINGS, { optional: true }) as GrpcWebClientSettings | null;
    const factory = inject(GRPC_CLIENT_FACTORY, { optional: true }) as GrpcClientFactory<GrpcWebClientSettings> | null;
    const settings: GrpcWebClientSettings = {
      ...defaults,
      host: (this.config.baseUrl ?? defaults?.host ?? '').replace(/\/+$/, ''),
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
      const metadata = new GrpcMetadata();
      const own = this.accessToken();
      const token = own === undefined ? await this.config.accessToken?.() : own;
      if (token) metadata.set('authorization', `Bearer ${token.replace(/^Bearer\s+/i, '')}`);
      if (deadlineMs !== undefined) metadata.set('deadline', String(Date.now() + deadlineMs));
      return metadata;
    }).pipe(
      mergeMap((requestMetadata) => {
        const requestClass = grpcMessage(method.input);
        let tooLarge: MessageTooLargeError | undefined;
        const responseClass = grpcMessage(method.output, (bytes) => {
          if (bytes <= this.limits.bytesPerMessage) return;
          tooLarge = new MessageTooLargeError(`${bytes} bytes received, ${this.limits.bytesPerMessage} allowed`);
          throw tooLarge;
        });
        return this.handler
          .handle({
            path: `/${method.parent.typeName}/${method.name}`,
            client: this.transport,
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

/** Gives ngx-grpc its message-class interface while keeping the library's Buf message types. */
function grpcMessage<S extends DescMessage>(schema: S, validateSize: (bytes: number) => void = () => {}) {
  class Payload implements GrpcMessage {
    static readonly id = schema.typeName;

    constructor(public value: MessageShape<S> = create(schema)) {}

    static deserializeBinary(data: ByteSource): Payload {
      const bytes =
        typeof data === 'string' ? base64Decode(data) : data instanceof Uint8Array ? data : new Uint8Array(data);
      validateSize(bytes.length);
      return new Payload(fromBinary(schema, bytes));
    }

    static deserializeBinaryFromReader(message: Payload, reader: BinaryReader): void {
      const start = reader.getCursor();
      while (reader.nextField() && !reader.isEndGroup()) reader.skipField();
      message.value = Payload.deserializeBinary(reader.getBuffer().subarray(start, reader.getCursor())).value;
    }

    static serializeBinaryToWriter(message: Payload, writer: BinaryWriter): void {
      const bytes = message.serializeBinary();
      writer.writeSerializedMessage(bytes, 0, bytes.length);
    }

    serializeBinary(): Uint8Array {
      return toBinary(schema, this.value);
    }

    toObject(): MessageShape<S> {
      return this.value;
    }

    toJSON() {
      return toJson(schema, this.value);
    }

    toProtobufJSON() {
      return this.toJSON();
    }
  }
  return Payload satisfies GrpcMessageClass<Payload>;
}
