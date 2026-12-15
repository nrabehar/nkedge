import { HttpException, HttpStatus } from '@nestjs/common';

export interface ErrorDetail {
  path: string;
  message: string;
}

export class ApiError extends HttpException {
  constructor(
    readonly code: string,
    status: number,
    detail?: string,
    readonly errors?: ErrorDetail[],
  ) {
    super(detail ?? code, status);
  }
}

export const badRequest = (code = 'bad_request', detail?: string) =>
  new ApiError(code, HttpStatus.BAD_REQUEST, detail);
export const unauthorized = (code = 'unauthorized', detail?: string) =>
  new ApiError(code, HttpStatus.UNAUTHORIZED, detail);
export const forbidden = (code = 'forbidden', detail?: string) =>
  new ApiError(code, HttpStatus.FORBIDDEN, detail);
export const notFound = (code = 'not_found', detail?: string) =>
  new ApiError(code, HttpStatus.NOT_FOUND, detail);
export const conflict = (code = 'conflict', detail?: string) =>
  new ApiError(code, HttpStatus.CONFLICT, detail);
