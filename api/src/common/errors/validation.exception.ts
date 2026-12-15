import {
  HttpStatus,
  type StandardSchemaValidationPipeOptions,
} from '@nestjs/common';

import { ApiError, type ErrorDetail } from './api.errors';

type Issues = Parameters<
  NonNullable<StandardSchemaValidationPipeOptions['exceptionFactory']>
>[0];

const formatPath = (path: Issues[number]['path']): string =>
  (path ?? [])
    .map((segment) =>
      typeof segment === 'object' ? String(segment.key) : String(segment),
    )
    .join('.');

export const validationException = (issues: Issues): ApiError => {
  const errors: ErrorDetail[] = issues.map((issue) => ({
    path: formatPath(issue.path),
    message: issue.message,
  }));
  return new ApiError(
    'validation_failed',
    HttpStatus.BAD_REQUEST,
    'Validation failed',
    errors,
  );
};
