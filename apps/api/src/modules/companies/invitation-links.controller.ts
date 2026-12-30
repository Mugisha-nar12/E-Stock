import {
  completeSignUpSchema,
  linkTokenSchema,
  type CompleteSignUp,
  type InvitationPreview,
  type LinkToken,
} from '@e-stock/contracts';
import { Body, Controller, HttpCode, HttpStatus, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { CurrentSession, Public, SignedIn } from '../auth/access.decorators.js';
import { LimitLinkUse } from '../auth/rate-limit.js';
import { SessionCookie } from '../auth/session-cookie.js';
import type { ActiveSession } from '../auth/sessions.service.js';
import { InvitationLinksService } from './invitation-links.service.js';

/** Tokens travel in the body, so they never appear in the server log. */
@Controller('invitation-links')
export class InvitationLinksController {
  constructor(
    private readonly invitationLinks: InvitationLinksService,
    private readonly cookie: SessionCookie,
  ) {}

  @Post('preview')
  @Public()
  @LimitLinkUse()
  @HttpCode(HttpStatus.OK)
  preview(@Body({ schema: linkTokenSchema }) { token }: LinkToken): Promise<InvitationPreview> {
    return this.invitationLinks.preview(token);
  }

  @Post('accept')
  @SignedIn()
  @HttpCode(HttpStatus.NO_CONTENT)
  async accept(
    @CurrentSession() session: ActiveSession,
    @Body({ schema: linkTokenSchema }) { token }: LinkToken,
  ): Promise<void> {
    await this.invitationLinks.accept(session, token);
  }

  @Post('accept-as-new-user')
  @Public()
  @LimitLinkUse()
  @HttpCode(HttpStatus.NO_CONTENT)
  async acceptAsNewUser(
    @Body({ schema: completeSignUpSchema }) input: CompleteSignUp,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    this.cookie.write(response, await this.invitationLinks.acceptAsNewUser(input));
  }
}
