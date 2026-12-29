import { roleHasPermission } from '@e-stock/contracts';
import {
  ForbiddenException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppException } from '../../common/app.exception.js';
import { ACCESS_RULE, type AccessRule } from './access.decorators.js';
import { SessionCookie } from './session-cookie.js';
import type { SessionRequest } from './session-request.js';
import { SessionsService, type ActiveSession } from './sessions.service.js';

/** Runs on every route. A route without an access rule is refused, so none is open by mistake. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionsService,
    private readonly cookie: SessionCookie,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const rule = this.reflector.getAllAndOverride<AccessRule | undefined>(ACCESS_RULE, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!rule) {
      throw new ForbiddenException('This route has no access rule.');
    }
    if (rule.kind === 'public') {
      return true;
    }

    const request = context.switchToHttp().getRequest<SessionRequest>();
    const token = this.cookie.read(request);
    const session = token ? await this.sessions.find(token) : null;
    if (!session) {
      throw new UnauthorizedException('Sign in to continue.');
    }
    request.activeSession = session;

    if (rule.kind === 'permission') {
      this.checkPermission(session, rule);
    }
    return true;
  }

  private checkPermission(
    { membership }: ActiveSession,
    { permission }: Extract<AccessRule, { kind: 'permission' }>,
  ): void {
    if (!membership) {
      throw new AppException('NO_ACTIVE_COMPANY', HttpStatus.FORBIDDEN, 'Choose a company first.');
    }
    if (!roleHasPermission(membership.role, permission)) {
      throw new ForbiddenException('Your role does not allow this.');
    }
  }
}
