import { RpcError, StatusCode } from 'grpc-web';

/** Why no data is coming at the moment. */
export type Problem = 'offline' | 'busy' | 'too-large' | 'signed-out' | 'denied' | 'rejected';

export class MessageTooLargeError extends Error {}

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
