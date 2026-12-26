const CONNECTOR_ERROR_KINDS = [
  'auth',
  'rate_limited',
  'unavailable',
  'invalid_response',
  'rejected',
] as const;
type ConnectorErrorKind = (typeof CONNECTOR_ERROR_KINDS)[number];

export class ConnectorError extends Error {
  constructor(
    readonly connector: string,
    readonly kind: ConnectorErrorKind,
    detail: string,
    readonly retryAfterMs?: number,
  ) {
    super(`${connector}: ${detail}`);
  }
}

export const errorKindForStatus = (status: number): ConnectorErrorKind => {
  if (status === 401 || status === 403) return 'auth';
  if (status === 429) return 'rate_limited';
  if (status >= 500) return 'unavailable';
  return 'rejected';
};
