/** Das Backend hat eine Nachricht angekündigt, die grösser ist als erlaubt. */
export class MessageTooLargeError extends Error {}

/**
 * Lässt gRPC-Web-Daten durch, bis eine Nachricht mehr Bytes ankündigt als erlaubt. Jede Nachricht
 * beginnt mit fünf Bytes: einer Kennung und ihrer Länge. So endet der Stream, bevor der Browser eine
 * zu grosse Nachricht sammelt und liest.
 */
export function frameGuard(maxBytes: number, onTooLarge: () => void): TransformStream<Uint8Array, Uint8Array> {
  const header: number[] = [];
  let body = 0;
  return new TransformStream({
    transform(chunk, controller) {
      let at = 0;
      while (at < chunk.length) {
        if (body > 0) {
          const part = Math.min(body, chunk.length - at);
          body -= part;
          at += part;
          continue;
        }
        header.push(chunk[at++]);
        if (header.length < 5) continue;
        body = ((header[1] << 24) | (header[2] << 16) | (header[3] << 8) | header[4]) >>> 0;
        header.length = 0;
        if (body > maxBytes) {
          onTooLarge();
          controller.error(new MessageTooLargeError(`${body} Bytes angekündigt, ${maxBytes} erlaubt`));
          return;
        }
      }
      controller.enqueue(chunk);
    },
  });
}

/** `fetch`, dessen gRPC-Web-Antworten durch `frameGuard` laufen. */
export function guardedFetch(maxBytes: number, onTooLarge: () => void, inner: typeof fetch = fetch): typeof fetch {
  return async (input, init) => {
    const response = await inner(input, init);
    const grpcWeb = response.headers.get('content-type')?.startsWith('application/grpc-web');
    if (!response.body || !grpcWeb || !Number.isFinite(maxBytes)) return response;
    const { status, statusText, headers } = response;
    return new Response(response.body.pipeThrough(frameGuard(maxBytes, onTooLarge)), { status, statusText, headers });
  };
}
