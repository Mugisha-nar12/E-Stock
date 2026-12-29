import {
  changePasswordSchema,
  updateAccountSchema,
  type ChangePassword,
  type UpdateAccount,
} from '@e-stock/contracts';
import { Body, Controller, HttpCode, HttpStatus, Patch, Post } from '@nestjs/common';
import { CurrentSession, SignedIn } from './access.decorators.js';
import { AccountService } from './account.service.js';
import { LimitPasswordGuesses } from './rate-limit.js';
import type { ActiveSession } from './sessions.service.js';

@Controller('account')
@SignedIn()
export class AccountController {
  constructor(private readonly account: AccountService) {}

  @Patch()
  @HttpCode(HttpStatus.NO_CONTENT)
  async update(
    @CurrentSession() session: ActiveSession,
    @Body({ schema: updateAccountSchema }) input: UpdateAccount,
  ): Promise<void> {
    await this.account.update(session.user.id, input);
  }

  @Post('password')
  @LimitPasswordGuesses()
  @HttpCode(HttpStatus.NO_CONTENT)
  async changePassword(
    @CurrentSession() session: ActiveSession,
    @Body({ schema: changePasswordSchema }) input: ChangePassword,
  ): Promise<void> {
    await this.account.changePassword(session, input);
  }
}
