import { TestBed } from '@angular/core/testing';
import { expect, test } from 'vitest';
import { Data2uiClient } from './client';
import { provideData2ui } from './config';

/** Makes both calls against a backend that refuses everything, and returns the header each one sent. */
async function authorizationOfBothCalls(token: string | null | undefined): Promise<(string | null)[]> {
  const sent: (string | null)[] = [];
  const fetch: typeof globalThis.fetch = async (_url, init) => {
    sent.push(new Headers(init?.headers).get('authorization'));
    return new Response(null, { status: 503 });
  };
  TestBed.configureTestingModule({
    providers: [Data2uiClient, provideData2ui({ baseUrl: 'https://backend.test', accessToken: () => 'app', fetch })],
  });
  const client = TestBed.inject(Data2uiClient);
  client.accessToken = () => token;
  await expect(client.watch('A', new AbortController().signal).next()).rejects.toThrow();
  const input = { case: 'step', value: { stepId: 's', done: true } } as never;
  await expect(client.submit('A', 'section', input)).rejects.toThrow();
  return sent;
}

test.each([
  ['the token of the panel goes with every call', 'panel', 'Bearer panel'],
  ['a leading "Bearer " in the token is not doubled', 'Bearer panel', 'Bearer panel'],
  ['without a token on the panel, the one of the app applies', undefined, 'Bearer app'],
  ['null on the panel sends none, even if the app has one', null, null],
])('%s', async (_, token, expected) => {
  expect(await authorizationOfBothCalls(token)).toEqual([expected, expected]);
});
