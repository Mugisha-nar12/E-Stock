import {
  completeSignUpSchema,
  emailOnlySchema,
  resetPasswordSchema,
  signInSchema,
  type CompleteSignUp,
  type CurrentSession as CurrentSessionResponse,
  type EmailOnly,
  type ResetPassword,
  type SignIn,
} from '@e-stock/contracts';
import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { CurrentSession, Public, SignedIn } from './access.decorators.js';
import { AuthService } from './auth.service.js';
import { LimitEmails, LimitLinkUse, LimitPasswordGuesses } from './rate-limit.js';
import { SessionCookie } from './session-cookie.js';
import { SessionsService, type ActiveSession } from './sessions.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly cookie: SessionCookie,
  ) {}

  @Get('session')
  @SignedIn()
  getSession(@CurrentSession() session: ActiveSession): Promise<CurrentSessionResponse> {
    return this.sessions.describe(session);
  }

  @Post('sign-up')
  @Public()
  @LimitEmails()
  @HttpCode(HttpStatus.ACCEPTED)
  signUp(@Body({ schema: emailOnlySchema }) { email }: EmailOnly): void {
    this.auth.requestSignUp(email);
  }

  @Post('sign-up/complete')
  @Public()
  @LimitLinkUse()
  @HttpCode(HttpStatus.NO_CONTENT)
  async completeSignUp(
    @Body({ schema: completeSignUpSchema }) input: CompleteSignUp,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    this.cookie.write(response, await this.auth.completeSignUp(input));
  }

  @Post('sign-in')
  @Public()
  @LimitPasswordGuesses()
  @HttpCode(HttpStatus.NO_CONTENT)
  async signIn(
    @Body({ schema: signInSchema }) input: SignIn,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    this.cookie.write(response, await this.auth.signIn(input));
  }

  @Post('sign-out')
  @Public()
  @HttpCode(HttpStatus.NO_CONTENT)
  async signOut(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const token = this.cookie.read(request);
    if (token) {
      await this.sessions.endByToken(token);
    }
    this.cookie.clear(response);
  }

  @Post('forgot-password')
  @Public()
  @LimitEmails()
  @HttpCode(HttpStatus.ACCEPTED)
  forgotPassword(@Body({ schema: emailOnlySchema }) { email }: EmailOnly): void {
    this.auth.requestPasswordReset(email);
  }

  @Post('reset-password')
  @Public()
  @LimitLinkUse()
  @HttpCode(HttpStatus.NO_CONTENT)
  async resetPassword(@Body({ schema: resetPasswordSchema }) input: ResetPassword): Promise<void> {
    await this.auth.resetPassword(input);
  }
}
