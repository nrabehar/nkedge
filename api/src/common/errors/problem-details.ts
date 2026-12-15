import { STATUS_CODES } from 'node:http';

import { HttpException, HttpStatus } from '@nestjs/common';

import { Prisma } from '$prisma/client';

import { ApiError, type ErrorDetail } from './api.errors';

export interface ProblemDetails {
  type: 'about:blank';
  title: string;
  status: number;
  code: string;
  detail: string;
  requestId?: string;
  errors?: ErrorDetail[];
}

type ProblemBody = Omit<ProblemDetails, 'type' | 'title' | 'requestId'>;

const CODE_BY_STATUS: Record<number, string> = {
  [HttpStatus.BAD_REQUEST]: 'bad_request',
  [HttpStatus.UNAUTHORIZED]: 'unauthorized',
  [HttpStatus.FORBIDDEN]: 'forbidden',
  [HttpStatus.NOT_FOUND]: 'not_found',
  [HttpStatus.METHOD_NOT_ALLOWED]: 'method_not_allowed',
  [HttpStatus.CONFLICT]: 'conflict',
  [HttpStatus.PAYLOAD_TOO_LARGE]: 'payload_too_large',
  [HttpStatus.UNSUPPORTED_MEDIA_TYPE]: 'unsupported_media_type',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'unprocessable_entity',
  [HttpStatus.TOO_MANY_REQUESTS]: 'too_many_requests',
};

const PRISMA_ERRORS: Record<string, ProblemBody> = {
  P2002: {
    status: HttpStatus.CONFLICT,
    code: 'conflict',
    detail: 'Resource already exists',
  },
  P2003: {
    status: HttpStatus.CONFLICT,
    code: 'constraint_failed',
    detail: 'Related resource constraint failed',
  },
  P2025: {
    status: HttpStatus.NOT_FOUND,
    code: 'not_found',
    detail: 'Resource not found',
  },
};

const INTERNAL_ERROR: ProblemBody = {
  status: HttpStatus.INTERNAL_SERVER_ERROR,
  code: 'internal_error',
  detail: 'Internal server error',
};

const messageOf = (exception: HttpException): string => {
  const response = exception.getResponse();
  if (typeof response === 'string') return response;
  if ('message' in response) {
    const { message } = response;
    if (Array.isArray(message)) return message.join('; ');
    if (typeof message === 'string') return message;
  }
  return exception.message;
};

const fromHttpException = (exception: HttpException): ProblemBody => {
  const status = exception.getStatus();
  if (exception instanceof ApiError) {
    return {
      status,
      code: exception.code,
      detail: exception.message,
      errors: exception.errors,
    };
  }
  return {
    status,
    code:
      CODE_BY_STATUS[status] ??
      (status >= 500 ? 'internal_error' : 'request_failed'),
    detail: messageOf(exception),
  };
};

const toBody = (exception: unknown): ProblemBody => {
  if (exception instanceof HttpException) return fromHttpException(exception);
  if (exception instanceof Prisma.PrismaClientKnownRequestError) {
    return PRISMA_ERRORS[exception.code] ?? INTERNAL_ERROR;
  }
  return INTERNAL_ERROR;
};

export const toProblem = (
  exception: unknown,
  requestId?: string,
): ProblemDetails => {
  const body = toBody(exception);
  return {
    type: 'about:blank',
    title: STATUS_CODES[body.status] ?? 'Error',
    ...body,
    ...(requestId ? { requestId } : {}),
  };
};
