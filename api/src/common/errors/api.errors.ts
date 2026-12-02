import { HttpException, HttpStatus } from '@nestjs/common';

export class ApiError extends HttpException {
  constructor(
    readonly code: string,
    status: number,
    message?: string,
  ) {
    super({ statusCode: status, code, message: message ?? code }, status);
  }
}

export const badRequest = (code = 'invalid_request', message?: string) =>
  new ApiError(code, HttpStatus.BAD_REQUEST, message);
export const unauthorized = (code = 'unauthorized', message?: string) =>
  new ApiError(code, HttpStatus.UNAUTHORIZED, message);
export const forbidden = (code = 'forbidden', message?: string) =>
  new ApiError(code, HttpStatus.FORBIDDEN, message);
export const notFound = (code = 'not_found', message?: string) =>
  new ApiError(code, HttpStatus.NOT_FOUND, message);
export const conflict = (code = 'conflict', message?: string) =>
  new ApiError(code, HttpStatus.CONFLICT, message);
