import {
  HttpStatus,
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';
import { ENV } from '../config/env.module.js';
import type { Env } from '../config/env.js';
import { AppException } from './app.exception.js';

const READ_ONLY_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Refuses changes sent by other websites, because browsers attach the session cookie to those too. */
@Injectable()
export class OriginGuard implements CanActivate {
  constructor(@Inject(ENV) private readonly env: Env) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    if (READ_ONLY_METHODS.has(request.method) || request.headers.origin === this.env.WEB_ORIGIN) {
      return true;
    }
    throw new AppException(
      'ORIGIN_NOT_ALLOWED',
      HttpStatus.FORBIDDEN,
      'Changes are only accepted from the E-Stock web app.',
    );
  }
}
