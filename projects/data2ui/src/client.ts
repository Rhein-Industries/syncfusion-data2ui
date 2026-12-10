import { Injectable, inject } from '@angular/core';
import { Code, ConnectError, type Interceptor, createClient } from '@connectrpc/connect';
import { createGrpcWebTransport } from '@connectrpc/connect-web';
import { DATA2UI_CONFIG } from './config';
import { MessageTooLargeError, guardedFetch } from './frames';
import { type CaseView, Data2UiService } from './gen/rhein/data2ui/v1/data2ui_pb';
import { injectLimits } from './limits';
import { type OperatorInput, TooManyInputsError } from './section';

/** Warum gerade keine Daten kommen. */
export type Problem = 'offline' | 'busy' | 'too-large' | 'signed-out' | 'denied' | 'rejected';

export function problemOf(error: unknown): Problem {
  if (error instanceof MessageTooLargeError) return 'too-large';
  switch (ConnectError.from(error).code) {
    case Code.ResourceExhausted:
      return 'busy';
    case Code.Unauthenticated:
      return 'signed-out';
    case Code.PermissionDenied:
      return 'denied';
    case Code.InvalidArgument:
    case Code.NotFound:
    case Code.Unimplemented:
      return 'rejected';
    default:
      return 'offline';
  }
}

/** gRPC-Web-Verbindung zum Backend. Gehört zu einem Panel, damit dessen Einstellungen gelten. */
@Injectable()
export class Data2uiClient {
  private readonly config = inject(DATA2UI_CONFIG);
  private tooLarge = false;
  private readonly authenticate: Interceptor = (next) => async (request) => {
    const token = await this.config.accessToken?.();
    if (token) request.header.set('Authorization', `Bearer ${token}`);
    return next(request);
  };
  private readonly client = createClient(
    Data2UiService,
    createGrpcWebTransport({
      baseUrl: this.config.baseUrl ?? '/',
      interceptors: [this.authenticate, ...(this.config.interceptors ?? [])],
      fetch: guardedFetch(injectLimits().bytesPerMessage, () => (this.tooLarge = true), this.config.fetch),
    }),
  );

  /**
   * Aktueller Stand, dann jeder neue. `null` ist ein Lebenszeichen ohne neuen Stand. Endet mit einem
   * Fehler, wenn die Verbindung abbricht.
   */
  async *watch(caseId: string, signal: AbortSignal): AsyncGenerator<CaseView | null> {
    this.tooLarge = false;
    try {
      for await (const { view } of this.client.watchCase({ caseId }, { signal })) {
        yield view ?? null;
      }
    } catch (error) {
      throw this.tooLarge ? new MessageTooLargeError() : error;
    }
  }

  async submit(caseId: string, sectionId: string, input: OperatorInput): Promise<void> {
    try {
      await this.client.submitInput({ caseId, sectionId, input }, { timeoutMs: 10_000 });
    } catch (error) {
      throw ConnectError.from(error).code === Code.ResourceExhausted ? new TooManyInputsError() : error;
    }
  }
}
