import type { ApiErrorCode, ApiErrorResponse } from '@e-stock/contracts';
import {
  Catch,
  HttpException,
  HttpStatus,
  Logger,
  type ArgumentsHost,
  type ExceptionFilter,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AppException } from './app.exception.js';
import { ValidationFailedException } from './validation.js';

const CODE_BY_STATUS: Partial<Record<number, ApiErrorCode>> = {
  [HttpStatus.UNAUTHORIZED]: 'UNAUTHENTICATED',
  [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
  [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
  [HttpStatus.CONFLICT]: 'CONFLICT',
  [HttpStatus.UNPROCESSABLE_ENTITY]: 'VALIDATION_FAILED',
  [HttpStatus.TOO_MANY_REQUESTS]: 'TOO_MANY_REQUESTS',
  [HttpStatus.SERVICE_UNAVAILABLE]: 'SERVICE_UNAVAILABLE',
};

function errorCodeFor(status: number): ApiErrorCode {
  return CODE_BY_STATUS[status] ?? (status >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST');
}

/** Turns every failure into an `ApiErrorResponse`. Unexpected errors never expose their cause. */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<Request>();
    const response = http.getResponse<Response>();

    if (!(exception instanceof HttpException)) {
      this.logger.error({ err: exception }, 'Unhandled error');
    }
    if (response.headersSent) {
      response.end();
      return;
    }

    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const body: ApiErrorResponse = {
      error: {
        code: exception instanceof AppException ? exception.code : errorCodeFor(status),
        message:
          exception instanceof HttpException
            ? exception.message
            : 'Something went wrong. Please try again.',
        ...(exception instanceof ValidationFailedException && { details: exception.details }),
        requestId: request.id as string,
      },
    };
    response.status(status).json(body);
  }
}
