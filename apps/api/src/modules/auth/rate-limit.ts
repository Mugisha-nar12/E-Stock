import { HttpException, HttpStatus, Injectable, applyDecorators, UseGuards } from '@nestjs/common';
import {
  minutes,
  SkipThrottle,
  Throttle,
  ThrottlerGuard,
  type ThrottlerModuleOptions,
} from '@nestjs/throttler';
import type { Request } from 'express';
import type { SessionRequest } from './session-request.js';

/** The account that a request is about, whether or not it exists. */
function accountOf(request: SessionRequest): string {
  if (request.activeSession) {
    return request.activeSession.user.email;
  }
  const { email } = (request.body ?? {}) as { email?: unknown };
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

/** Counts per account and address. Counting per account alone would let anyone lock a user out. */
function accountAndAddress(request: Request): string {
  return `${accountOf(request)} ${request.ip ?? ''}`;
}

/** "visitor" counts all requests from one address, which the library does by default. */
export const rateLimitOptions: ThrottlerModuleOptions = [
  { name: 'visitor', ttl: minutes(15), limit: 50 },
  {
    name: 'account',
    ttl: minutes(15),
    limit: 10,
    getTracker: (request) => accountAndAddress(request as Request),
  },
];

@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  protected override throwThrottlingException(): Promise<void> {
    throw new HttpException(
      'Too many attempts. Wait a few minutes and try again.',
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

/** For routes that check a password. */
export const LimitPasswordGuesses = () => UseGuards(RateLimitGuard);

/** For routes that use a link from an email. Setting a password there costs the server much work. */
export const LimitLinkUse = () =>
  applyDecorators(UseGuards(RateLimitGuard), SkipThrottle({ account: true }));

/** For routes that call the paid AI service. */
export const LimitAiRequests = () =>
  applyDecorators(
    UseGuards(RateLimitGuard),
    Throttle({
      visitor: { ttl: minutes(60), limit: 20 },
      account: {
        ttl: minutes(60),
        limit: 10,
        getTracker: (request) => accountOf(request as Request),
      },
    }),
  );

/** For routes that let a visitor send an email to any address. Protects that address too. */
export const LimitEmails = () =>
  applyDecorators(
    UseGuards(RateLimitGuard),
    Throttle({
      visitor: { ttl: minutes(60), limit: 20 },
      account: {
        ttl: minutes(60),
        limit: 5,
        getTracker: (request) => accountOf(request as Request),
      },
    }),
  );
