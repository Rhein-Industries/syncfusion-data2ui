import { TestBed } from '@angular/core/testing';
import { create, createRegistry, fromBinary, toBinary } from '@bufbuild/protobuf';
import { StringValueSchema, anyUnpack } from '@bufbuild/protobuf/wkt';
import {
  GrpcCallType,
  GrpcDataEvent,
  GrpcMetadata,
  type GrpcMessage,
  type GrpcRequest,
  GrpcStatusEvent,
} from '@ngx-grpc/common';
import { GRPC_INTERCEPTORS, type GrpcInterceptor } from '@ngx-grpc/core';
import { StatusCode } from 'grpc-web';
import { NEVER, concat, finalize, isObservable, of } from 'rxjs';
import { expect, test, vi } from 'vitest';
import { Data2uiClient } from './client';
import { problemOf } from './rpc-errors';
import { type Data2uiConfig, provideData2ui } from './config';
import { type Data2uiContext, createData2uiContext } from './context';
import {
  SubmitInputRequestSchema,
  WatchCaseRequestSchema,
  WatchCaseResponseSchema,
} from './gen/rhein/data2ui/v1/data2ui_pb';
import { TooManyInputsError } from './section';

function clientWith(backend: GrpcInterceptor, config: Data2uiConfig = {}): Data2uiClient {
  TestBed.configureTestingModule({
    providers: [
      Data2uiClient,
      { provide: GRPC_INTERCEPTORS, useValue: backend, multi: true },
      provideData2ui({ baseUrl: 'https://backend.test', ...config }),
    ],
  });
  return TestBed.inject(Data2uiClient);
}

const input = { case: 'step', value: { $typeName: 'rhein.data2ui.v1.StepInput', stepId: 's', done: true } } as const;

test.each([
  ['the token of the panel goes with every call', 'panel', 'Bearer panel'],
  ['a leading "Bearer " in the token is not doubled', 'Bearer panel', 'Bearer panel'],
  ['without a token on the panel, the one of the app applies', undefined, 'Bearer app'],
  ['null on the panel sends none, even if the app has one', null, null],
])('%s', async (_, token, expected) => {
  const sent: (string | null)[] = [];
  const client = clientWith(
    {
      intercept(request) {
        sent.push(request.requestMetadata.get('authorization') ?? null);
        return of(new GrpcStatusEvent(StatusCode.UNAVAILABLE, 'offline', new GrpcMetadata()));
      },
    },
    { accessToken: async () => 'app' },
  );
  client.accessToken = () => token;
  await expect(client.watch('A', new AbortController().signal).next()).rejects.toThrow();
  await expect(client.submit('A', 'section', input)).rejects.toThrow();
  expect(sent).toEqual([expected, expected]);
});

test('watch and submit share the panel transport including the proxy prefix', async () => {
  const transports: unknown[] = [];
  const client = clientWith({
    intercept(request) {
      transports.push(request.client);
      expect(request.client.getSettings().host).toBe('https://panel.test/rpc');
      return of(new GrpcStatusEvent(StatusCode.UNAVAILABLE, 'offline', new GrpcMetadata()));
    },
  });
  client.grpcEndpoint = 'https://panel.test/rpc';
  await expect(client.watch('A', new AbortController().signal).next()).rejects.toThrow('offline');
  await expect(client.submit('A', 'section', input)).rejects.toThrow('offline');
  expect(transports).toHaveLength(2);
  expect(transports[0]).toBe(transports[1]);
});

test.each([true, false])('watch and submit encode optional application context (present: %s)', async (present) => {
  const context = present ? createData2uiContext(StringValueSchema, { value: 'example' }) : undefined;
  const sent: (Data2uiContext | undefined)[] = [];
  const client = clientWith({
    intercept(request) {
      if (isObservable(request.requestData)) throw new Error('Expected one request message');
      const bytes = request.requestData.serializeBinary();
      const schema = request.type === GrpcCallType.serverStream ? WatchCaseRequestSchema : SubmitInputRequestSchema;
      sent.push(fromBinary(schema, bytes).context);
      return of(new GrpcStatusEvent(StatusCode.UNAVAILABLE, 'offline', new GrpcMetadata()));
    },
  });
  await expect(client.watch('A', new AbortController().signal, context).next()).rejects.toThrow();
  await expect(client.submit('A', 'section', input, context)).rejects.toThrow();
  expect(sent).toEqual([context, context]);
  if (present) {
    expect(sent[0]?.typeUrl).toBe('type.googleapis.com/google.protobuf.StringValue');
    expect(anyUnpack(sent[0]!, StringValueSchema)?.value).toBe('example');
  }
});

test('watch maps protobuf messages and heartbeats, and abort unsubscribes the stream', async () => {
  const stopped = vi.fn();
  const client = clientWith({
    intercept<Q extends GrpcMessage, S extends GrpcMessage>({ responseClass }: GrpcRequest<Q, S>) {
      const payload = toBinary(WatchCaseResponseSchema, create(WatchCaseResponseSchema, { view: { caseId: 'A' } }));
      const view = new GrpcDataEvent(responseClass.deserializeBinary(payload));
      const heartbeat = new GrpcDataEvent(responseClass.deserializeBinary(new Uint8Array()));
      return concat(of(view, heartbeat), NEVER).pipe(finalize(stopped));
    },
  });
  const abort = new AbortController();
  const stream = client.watch('A', abort.signal);
  expect((await stream.next()).value).toMatchObject({ caseId: 'A' });
  expect(await stream.next()).toEqual({ value: null, done: false });
  abort.abort();
  expect(stopped).toHaveBeenCalledOnce();
  expect((await stream.next()).done).toBe(true);
});

test('watch delivers a state received in the same chunk as a non-OK status', async () => {
  const client = clientWith({
    intercept<Q extends GrpcMessage, S extends GrpcMessage>({ responseClass }: GrpcRequest<Q, S>) {
      const response = create(WatchCaseResponseSchema, { view: { caseId: 'A' } });
      return of(
        new GrpcDataEvent(responseClass.deserializeBinary(toBinary(WatchCaseResponseSchema, response))),
        new GrpcStatusEvent(StatusCode.UNAVAILABLE, 'offline', new GrpcMetadata()),
      );
    },
  });
  const stream = client.watch('A', new AbortController().signal);
  expect((await stream.next()).value).toMatchObject({ caseId: 'A' });
  await expect(stream.next()).rejects.toThrow('offline');
});

test('an oversized message is classified before protobuf decoding', async () => {
  const client = clientWith(
    {
      intercept<Q extends GrpcMessage, S extends GrpcMessage>({ responseClass }: GrpcRequest<Q, S>) {
        // The bytes are invalid protobuf as well. The size check has to run first.
        responseClass.deserializeBinary(new Uint8Array([255, 255, 255]));
        return NEVER;
      },
    },
    { limits: { bytesPerMessage: 2 } },
  );
  const problem = await client.watch('A', new AbortController().signal).next().catch(problemOf);
  expect(problem).toBe('too-large');
});

test('submit sends a deadline and translates a rate limit into an input error', async () => {
  const client = clientWith({
    intercept(request) {
      const remaining = Number(request.requestMetadata.get('deadline')) - Date.now();
      expect(remaining).toBeGreaterThan(0);
      expect(remaining).toBeLessThanOrEqual(10_000);
      return of(new GrpcStatusEvent(StatusCode.RESOURCE_EXHAUSTED, 'busy', new GrpcMetadata()));
    },
  });
  await expect(client.submit('A', 'section', input)).rejects.toBeInstanceOf(TooManyInputsError);
});

test.each([true, false])('interceptors can serialize both context requests (registered: %s)', async (registered) => {
  const context = createData2uiContext(StringValueSchema, { value: 'part-a' });
  const logged: unknown[] = [];
  const client = clientWith(
    {
      intercept(request) {
        if (isObservable(request.requestData)) throw new Error('Expected one request');
        const bytes = request.requestData.serializeBinary();
        logged.push(JSON.parse(JSON.stringify(request.requestData)));
        expect(request.requestData.toProtobufJSON()).toEqual(logged.at(-1));
        expect(request.requestData.serializeBinary()).toEqual(bytes);
        return of(new GrpcStatusEvent(StatusCode.UNAVAILABLE, 'test endpoint', new GrpcMetadata()));
      },
    },
    { contextRegistry: registered ? createRegistry(StringValueSchema) : undefined },
  );

  const watch = client.watch('A', new AbortController().signal, context);
  await expect(watch.next()).rejects.toThrow('test endpoint');
  await expect(client.submit('A', 'section', input, context)).rejects.toThrow('test endpoint');
  const expected = registered
    ? { '@type': context.typeUrl, value: 'part-a' }
    : { typeUrl: context.typeUrl, byteLength: context.value.length };
  expect(logged).toEqual([
    { caseId: 'A', context: expected },
    { caseId: 'A', sectionId: 'section', step: { stepId: 's', done: true }, context: expected },
  ]);
});

test('an unreadable registered context has a safe logging fallback', async () => {
  const context = createData2uiContext(StringValueSchema, {});
  context.value = new Uint8Array([255]);
  const client = clientWith(
    {
      intercept(request) {
        expect(JSON.parse(JSON.stringify(request.requestData)).context).toEqual({
          typeUrl: context.typeUrl,
          byteLength: 1,
        });
        return of(new GrpcStatusEvent(StatusCode.INVALID_ARGUMENT, 'server rejected', new GrpcMetadata()));
      },
    },
    { contextRegistry: createRegistry(StringValueSchema) },
  );
  await expect(client.watch('A', new AbortController().signal, context).next()).rejects.toThrow('server rejected');
});
