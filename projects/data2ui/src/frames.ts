/** The backend announced a message that is larger than allowed. */
export class MessageTooLargeError extends Error {}

/**
 * Lets gRPC-Web data through until a message announces more bytes than allowed. Every message starts
 * with five bytes: one for flags and four for its length. This way the stream ends before the browser
 * collects and reads a message that is too large.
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
          controller.error(new MessageTooLargeError(`${body} bytes announced, ${maxBytes} allowed`));
          return;
        }
      }
      controller.enqueue(chunk);
    },
  });
}

/** A `fetch` whose gRPC-Web responses pass through `frameGuard`. */
export function guardedFetch(maxBytes: number, onTooLarge: () => void, inner: typeof fetch = fetch): typeof fetch {
  return async (input, init) => {
    const response = await inner(input, init);
    const grpcWeb = response.headers.get('content-type')?.startsWith('application/grpc-web');
    if (!response.body || !grpcWeb || !Number.isFinite(maxBytes)) return response;
    const { status, statusText, headers } = response;
    return new Response(response.body.pipeThrough(frameGuard(maxBytes, onTooLarge)), { status, statusText, headers });
  };
}
