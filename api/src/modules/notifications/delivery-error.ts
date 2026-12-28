import { AddressRefused, GuardedRequestFailed } from '@core/http';

export type FailureReason =
  | 'timeout'
  | 'unreachable'
  | 'unknown_host'
  | 'private_address'
  | 'insecure_address'
  | 'invalid_address'
  | 'refused'
  | 'unauthorized'
  | 'gone'
  | 'rate_limited'
  | 'server_error'
  | 'not_configured'
  | 'too_late'
  | 'unexpected';

const TEMPORARY: ReadonlySet<FailureReason> = new Set([
  'timeout',
  'unreachable',
  'unknown_host',
  'rate_limited',
  'server_error',
  'unexpected',
]);

export class DeliveryError extends Error {
  constructor(
    readonly reason: FailureReason,
    readonly retryAfterMs?: number,
  ) {
    super(reason);
  }

  get temporary(): boolean {
    return TEMPORARY.has(this.reason);
  }
}

export const toDeliveryError = (error: unknown): DeliveryError => {
  if (error instanceof DeliveryError) return error;
  if (error instanceof AddressRefused) return new DeliveryError(error.reason);
  if (error instanceof GuardedRequestFailed) {
    return new DeliveryError(error.timedOut ? 'timeout' : 'unreachable');
  }
  return new DeliveryError('unexpected');
};

export const checkReply = (reply: {
  status: number;
  retryAfterMs?: number;
}): void => {
  const { status, retryAfterMs } = reply;
  if (status >= 200 && status < 300) return;
  if (status === 404 || status === 410) throw new DeliveryError('gone');
  if (status === 401 || status === 403) throw new DeliveryError('unauthorized');
  if (status === 429) throw new DeliveryError('rate_limited', retryAfterMs);
  if (status === 408 || status >= 500) {
    throw new DeliveryError('server_error', retryAfterMs);
  }
  throw new DeliveryError('refused');
};
