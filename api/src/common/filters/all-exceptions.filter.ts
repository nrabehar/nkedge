import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

import { toProblem } from '@common/errors/problem-details';

const SERVER_ERROR_STATUS = 500;

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    if (response.headersSent) return;

    const requestId = response.getHeader('x-request-id');
    const problem = toProblem(
      exception,
      typeof requestId === 'string' ? requestId : undefined,
    );

    if (problem.status >= SERVER_ERROR_STATUS) {
      this.logger.error(
        exception instanceof Error ? exception.message : String(exception),
        exception instanceof Error ? exception.stack : undefined,
      );
    }

    response
      .status(problem.status)
      .type('application/problem+json')
      .json(problem);
  }
}
