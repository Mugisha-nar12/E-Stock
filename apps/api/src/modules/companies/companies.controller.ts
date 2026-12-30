import {
  companyProfileSchema,
  companySettingsSchema,
  switchCompanySchema,
  type Company,
  type CompanyProfile,
  type CompanySettings,
  type SwitchCompany,
} from '@e-stock/contracts';
import { Body, Controller, Get, HttpCode, HttpStatus, Post, Put } from '@nestjs/common';
import {
  CurrentMembership,
  CurrentSession,
  RequirePermission,
  SignedIn,
} from '../auth/access.decorators.js';
import type { ActiveMembership, ActiveSession } from '../auth/sessions.service.js';
import { CompaniesService } from './companies.service.js';

@Controller()
export class CompaniesController {
  constructor(private readonly companies: CompaniesService) {}

  @Post('companies')
  @SignedIn()
  create(
    @CurrentSession() session: ActiveSession,
    @Body({ schema: companyProfileSchema }) profile: CompanyProfile,
  ): Promise<Company> {
    return this.companies.create(session, profile);
  }

  @Post('companies/switch')
  @SignedIn()
  @HttpCode(HttpStatus.NO_CONTENT)
  async switchTo(
    @CurrentSession() session: ActiveSession,
    @Body({ schema: switchCompanySchema }) { companyId }: SwitchCompany,
  ): Promise<void> {
    await this.companies.switchTo(session, companyId);
  }

  /** The company the user is working in. */
  @Get('company')
  @RequirePermission('company.view')
  get(@CurrentMembership() membership: ActiveMembership): Promise<Company> {
    return this.companies.get(membership.companyId);
  }

  @Put('company')
  @RequirePermission('company.update')
  update(
    @CurrentMembership() membership: ActiveMembership,
    @CurrentSession() session: ActiveSession,
    @Body({ schema: companyProfileSchema }) profile: CompanyProfile,
  ): Promise<Company> {
    return this.companies.update(membership, session.user.id, profile);
  }

  @Put('company/settings')
  @RequirePermission('company.update')
  updateSettings(
    @CurrentMembership() membership: ActiveMembership,
    @CurrentSession() session: ActiveSession,
    @Body({ schema: companySettingsSchema }) settings: CompanySettings,
  ): Promise<Company> {
    return this.companies.update(membership, session.user.id, settings);
  }
}
