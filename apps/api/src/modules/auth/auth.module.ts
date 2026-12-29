import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { OriginGuard } from '../../common/origin.guard.js';
import { AuditModule } from '../audit/audit.module.js';
import { MailModule } from '../mail/mail.module.js';
import { AccountController } from './account.controller.js';
import { AccountService } from './account.service.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { EmailTokensService } from './email-tokens.service.js';
import { rateLimitOptions } from './rate-limit.js';
import { SessionCookie } from './session-cookie.js';
import { SessionGuard } from './session.guard.js';
import { SessionsService } from './sessions.service.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [ThrottlerModule.forRoot(rateLimitOptions), AuditModule, MailModule],
  controllers: [AuthController, AccountController],
  providers: [
    AuthService,
    AccountService,
    UsersService,
    SessionsService,
    EmailTokensService,
    SessionCookie,
    // Global guards run in this order, before any guard on a route.
    { provide: APP_GUARD, useClass: OriginGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
  ],
  exports: [SessionsService, SessionCookie, UsersService],
})
export class AuthModule {}
