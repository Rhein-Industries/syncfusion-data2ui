import { TestBed } from '@angular/core/testing';
import { GRPC_CLIENT_FACTORY, GRPC_INTERCEPTORS, type GrpcInterceptor } from '@ngx-grpc/core';
import { GRPC_WEB_CLIENT_DEFAULT_SETTINGS, GrpcWebClient, type GrpcWebClientSettings } from '@ngx-grpc/grpc-web-client';
import { StatusCode } from 'grpc-web';
import { NEVER, finalize } from 'rxjs';
import { expect, test, vi } from 'vitest';
import { Data2uiCasePanel } from './case-panel';
import { provideData2ui } from './config';
import { Data2uiFrame } from './frame';
import { resolveGrpcEndpoint } from './grpc-endpoint';

test.each([
  [' rpc.example.com ', 'https://rpc.example.com'],
  ['RPC.example.com:8543/v1/', 'https://rpc.example.com:8543/v1'],
  ['localhost', 'http://localhost'],
  ['localhost:5090', 'http://localhost:5090'],
  ['127.0.0.1:5090/proxy/', 'http://127.0.0.1:5090/proxy'],
  ['[::1]:5090', 'http://[::1]:5090'],
  ['https://localhost:8443', 'https://localhost:8443'],
  ['http://host:80/api///', 'http://host/api'],
  ['/proxy/', '/proxy'],
  ['/', ''],
])('resolves %s to %s', (address, expected) => {
  expect(resolveGrpcEndpoint(address)).toBe(expected);
});

test.each([
  ' ',
  '//example.com',
  'https://',
  'ftp://example.com',
  'grpc://localhost:5090',
  'localhost:65536',
  'host:port',
  'https://user:password@example.com',
  'name@example.com',
  '/proxy?key=value',
  'example.com#hash',
  'bad host',
  'https://example.com\\other',
])('rejects an invalid endpoint (%s)', (address) => {
  expect(resolveGrpcEndpoint(address)).toBeNull();
});

function setup(baseUrl?: string) {
  const opened: string[] = [];
  const closed: string[] = [];
  const accessToken = vi.fn(() => 'app-token');
  const createClient = vi.fn((_service: string, settings: GrpcWebClientSettings) => new GrpcWebClient(settings));
  const interceptor: GrpcInterceptor = {
    intercept({ client }) {
      const { host } = client.getSettings();
      opened.push(host);
      return NEVER.pipe(finalize(() => closed.push(host)));
    },
  };
  TestBed.configureTestingModule({
    providers: [
      provideData2ui({ baseUrl, accessToken }),
      { provide: GRPC_WEB_CLIENT_DEFAULT_SETTINGS, useValue: { host: 'https://ngx.test/', withCredentials: true } },
      { provide: GRPC_CLIENT_FACTORY, useValue: { createClient } },
      { provide: GRPC_INTERCEPTORS, useValue: interceptor, multi: true },
    ],
  });

  const panel = (endpoint?: string) => {
    const fixture = TestBed.createComponent(Data2uiCasePanel);
    fixture.componentRef.setInput('caseId', 'A');
    fixture.componentRef.setInput('grpcEndpoint', endpoint);
    fixture.autoDetectChanges();
    return fixture;
  };
  return { panel, opened, closed, accessToken, createClient };
}

test('only the panel changing its endpoint reconnects, keeping ngx-grpc settings', async () => {
  const { panel, opened, closed, createClient } = setup('https://app.test/');
  const first = panel('localhost:5090');
  await vi.waitFor(() => expect(opened).toEqual(['http://localhost:5090']));
  expect(createClient).toHaveBeenCalledWith('rhein.data2ui.v1.Data2UiService', {
    host: 'http://localhost:5090',
    withCredentials: true,
    format: 'text',
  });
  panel();
  await vi.waitFor(() => expect(opened).toHaveLength(2));
  first.componentRef.setInput('grpcEndpoint', 'http://LOCALHOST:5090/');
  await first.whenStable();
  expect(closed).toEqual([]);
  first.componentRef.setInput('grpcEndpoint', 'rpc.example.com/api/');
  await vi.waitFor(() =>
    expect(opened).toEqual(['http://localhost:5090', 'https://app.test', 'https://rpc.example.com/api']),
  );
  expect(closed).toEqual(['http://localhost:5090']);
  first.componentRef.setInput('grpcEndpoint', ' ');
  await vi.waitFor(() => expect(opened.at(-1)).toBe('https://app.test'));
  expect(closed).toEqual(['http://localhost:5090', 'https://rpc.example.com/api']);
});

test('an explicit root overrides the ngx-grpc host and null restores it', async () => {
  const { panel, opened } = setup();
  const fixture = panel('/');
  await vi.waitFor(() => expect(opened).toEqual(['']));
  fixture.componentRef.setInput('grpcEndpoint', null);
  await vi.waitFor(() => expect(opened).toEqual(['', 'https://ngx.test']));
});

test('invalid input reports a terminal error without requesting credentials or falling back', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { panel, opened, accessToken, createClient } = setup('https://app.test');
  const fixture = panel('https://user:password@host');
  const error = vi.fn();
  fixture.debugElement.injector.get(Data2uiFrame).data2uiError.subscribe(error);
  await vi.waitFor(() =>
    expect(error).toHaveBeenCalledWith({
      caseId: 'A',
      operation: 'WatchCase',
      problem: 'rejected',
      statusCode: StatusCode.INVALID_ARGUMENT,
      willRetry: false,
    }),
  );
  expect(accessToken).not.toHaveBeenCalled();
  expect(createClient).not.toHaveBeenCalled();
  fixture.componentRef.setInput('grpcEndpoint', 'corrected.test');
  await vi.waitFor(() => expect(opened).toEqual(['https://corrected.test']));
  expect(accessToken).toHaveBeenCalledOnce();
});
