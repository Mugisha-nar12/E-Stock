import type { ApiErrorCode } from '@e-stock/contracts';
import { HttpException, type HttpStatus } from '@nestjs/common';

/** An expected business problem with its own error code, so that the web app can explain it. */
export class AppException extends HttpException {
  constructor(
    readonly code: ApiErrorCode,
    status: HttpStatus,
    message: string,
  ) {
    super(message, status);
  }
}
