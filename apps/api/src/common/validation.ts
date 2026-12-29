import type { ApiErrorDetail } from '@e-stock/contracts';
import { HttpException, HttpStatus, StandardSchemaValidationPipe } from '@nestjs/common';

type ValidationIssues = Parameters<
  NonNullable<
    NonNullable<ConstructorParameters<typeof StandardSchemaValidationPipe>[0]>['exceptionFactory']
  >
>[0];

export class ValidationFailedException extends HttpException {
  constructor(readonly details: ApiErrorDetail[]) {
    super('Some fields are not valid.', HttpStatus.UNPROCESSABLE_ENTITY);
  }
}

function toErrorDetails(issues: ValidationIssues): ApiErrorDetail[] {
  return issues.map((issue) => ({
    path: (issue.path ?? [])
      .map((segment) => String(typeof segment === 'object' ? segment.key : segment))
      .join('.'),
    message: issue.message,
  }));
}

/** Validates every controller input that declares a Zod schema, such as `@Body({ schema })`. */
export function createValidationPipe(): StandardSchemaValidationPipe {
  return new StandardSchemaValidationPipe({
    exceptionFactory: (issues) => new ValidationFailedException(toErrorDetails(issues)),
  });
}
