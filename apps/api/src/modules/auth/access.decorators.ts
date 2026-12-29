import type { Permission } from '@e-stock/contracts';
import {
  createParamDecorator,
  InternalServerErrorException,
  SetMetadata,
  type ExecutionContext,
} from '@nestjs/common';
import type { SessionRequest } from './session-request.js';
import type { ActiveMembership, ActiveSession } from './sessions.service.js';

export type AccessRule =
  { kind: 'public' } | { kind: 'signed-in' } | { kind: 'permission'; permission: Permission };

export const ACCESS_RULE = 'access-rule';

/** Anyone may call this route. */
export const Public = () => SetMetadata(ACCESS_RULE, { kind: 'public' } satisfies AccessRule);

/** Any signed-in user may call this route, with or without a company. */
export const SignedIn = () => SetMetadata(ACCESS_RULE, { kind: 'signed-in' } satisfies AccessRule);

/** The user needs this permission in the company they are working in. */
export const RequirePermission = (permission: Permission) =>
  SetMetadata(ACCESS_RULE, { kind: 'permission', permission } satisfies AccessRule);

function requestFrom(context: ExecutionContext): SessionRequest {
  return context.switchToHttp().getRequest<SessionRequest>();
}

export const CurrentSession = createParamDecorator((_data, context): ActiveSession => {
  const { activeSession } = requestFrom(context);
  if (!activeSession) {
    throw new InternalServerErrorException('This route does not require a session.');
  }
  return activeSession;
});

/** The only source of the company ID in controllers. It never comes from the request itself. */
export const CurrentMembership = createParamDecorator((_data, context): ActiveMembership => {
  const membership = requestFrom(context).activeSession?.membership;
  if (!membership) {
    throw new InternalServerErrorException('This route does not require a company permission.');
  }
  return membership;
});
