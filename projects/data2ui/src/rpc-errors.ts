import { RpcError, StatusCode } from 'grpc-web';
import { TimeoutError } from 'rxjs';
import { TooManyInputsError } from './section';

/** Why no data is coming at the moment. */
export type Problem = 'offline' | 'busy' | 'too-large' | 'signed-out' | 'denied' | 'rejected';

/** A serializable error notification for the host. No exception, metadata, input or context. */
export type Data2uiErrorEvent = {
  readonly caseId: string;
  readonly statusCode: StatusCode | null;
} & (
  | { readonly operation: 'WatchCase'; readonly problem: Problem; readonly willRetry: boolean }
  | {
      readonly operation: 'SubmitInput';
      readonly sectionId: string;
      readonly problem: Problem | 'stale' | 'timeout' | 'failed';
      readonly willRetry: false;
    }
);

export class MessageTooLargeError extends Error {}

export function statusOf(error: unknown): StatusCode | null {
  const source = error instanceof TooManyInputsError ? error.cause : error;
  return source instanceof RpcError ? source.code : null;
}

export function problemOf(error: unknown): Problem {
  if (error instanceof MessageTooLargeError) return 'too-large';
  switch (statusOf(error)) {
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

export function inputProblemOf(error: unknown): Data2uiErrorEvent['problem'] {
  if (error instanceof TooManyInputsError) return 'busy';
  if (error instanceof TimeoutError || statusOf(error) === StatusCode.DEADLINE_EXCEEDED) return 'timeout';
  if (statusOf(error) === StatusCode.FAILED_PRECONDITION) return 'stale';
  if (error instanceof RpcError || error instanceof MessageTooLargeError) return problemOf(error);
  return 'failed';
}
