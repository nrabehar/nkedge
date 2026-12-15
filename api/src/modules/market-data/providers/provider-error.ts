import { HttpStatus } from '@nestjs/common';

import { ApiError } from '@common/errors/api.errors';

const KINDS = {
  auth: {
    code: 'provider_auth_failed',
    status: HttpStatus.UNPROCESSABLE_ENTITY,
  },
  not_found: { code: 'provider_not_found', status: HttpStatus.NOT_FOUND },
  rejected: {
    code: 'provider_rejected',
    status: HttpStatus.UNPROCESSABLE_ENTITY,
  },
  rate_limited: {
    code: 'provider_rate_limited',
    status: HttpStatus.SERVICE_UNAVAILABLE,
  },
  unavailable: {
    code: 'provider_unavailable',
    status: HttpStatus.BAD_GATEWAY,
  },
  invalid_response: {
    code: 'provider_invalid_response',
    status: HttpStatus.BAD_GATEWAY,
  },
} as const;

export type ProviderErrorKind = keyof typeof KINDS;

export class ProviderError extends ApiError {
  constructor(
    readonly provider: string,
    readonly kind: ProviderErrorKind,
    detail: string,
  ) {
    super(KINDS[kind].code, KINDS[kind].status, `${provider}: ${detail}`);
  }
}

export const kindForStatus = (status: number): ProviderErrorKind => {
  if (status === 401 || status === 403) return 'auth';
  if (status === 404) return 'not_found';
  if (status === 429) return 'rate_limited';
  if (status >= 500) return 'unavailable';
  return 'rejected';
};
