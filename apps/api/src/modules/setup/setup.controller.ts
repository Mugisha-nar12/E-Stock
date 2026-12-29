import {
  businessDescriptionSchema,
  setupChoicesSchema,
  type BusinessDescription,
  type SetupChoices,
  type SetupOptions,
  type SetupResult,
  type SetupSuggestion,
} from '@e-stock/contracts';
import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { CurrentMembership, CurrentSession, RequirePermission } from '../auth/access.decorators.js';
import { LimitAiRequests } from '../auth/rate-limit.js';
import type { ActiveMembership, ActiveSession } from '../auth/sessions.service.js';
import { SetupService } from './setup.service.js';

@Controller('setup')
export class SetupController {
  constructor(private readonly setup: SetupService) {}

  @Get()
  @RequirePermission('company.setUp')
  options(@CurrentMembership() { companyId }: ActiveMembership): Promise<SetupOptions> {
    return this.setup.options(companyId);
  }

  /** Saves nothing. The Owner sees the suggestion first. */
  @Post('suggestion')
  @RequirePermission('company.setUp')
  @LimitAiRequests()
  @HttpCode(HttpStatus.OK)
  suggest(
    @Body({ schema: businessDescriptionSchema }) { description }: BusinessDescription,
  ): Promise<SetupSuggestion> {
    return this.setup.suggest(description);
  }

  @Post()
  @RequirePermission('company.setUp')
  @HttpCode(HttpStatus.OK)
  apply(
    @CurrentMembership() { companyId }: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Body({ schema: setupChoicesSchema }) choices: SetupChoices,
  ): Promise<SetupResult> {
    return this.setup.apply(companyId, user.id, choices);
  }
}
