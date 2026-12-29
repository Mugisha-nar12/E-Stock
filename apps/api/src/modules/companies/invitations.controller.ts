import {
  createInvitationSchema,
  type CreateInvitation,
  type Invitation,
  type SentInvitation,
} from '@e-stock/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CurrentMembership, CurrentSession, RequirePermission } from '../auth/access.decorators.js';
import type { ActiveMembership, ActiveSession } from '../auth/sessions.service.js';
import { InvitationsService } from './invitations.service.js';

@Controller('invitations')
@RequirePermission('members.manage')
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Get()
  list(@CurrentMembership() { companyId }: ActiveMembership): Promise<Invitation[]> {
    return this.invitations.listOpen(companyId);
  }

  @Post()
  create(
    @CurrentMembership() membership: ActiveMembership,
    @CurrentSession() session: ActiveSession,
    @Body({ schema: createInvitationSchema }) input: CreateInvitation,
  ): Promise<SentInvitation> {
    return this.invitations.create(membership, session, input);
  }

  @Post(':id/resend')
  @HttpCode(HttpStatus.OK)
  resend(
    @CurrentMembership() membership: ActiveMembership,
    @CurrentSession() session: ActiveSession,
    @Param('id', ParseUUIDPipe) invitationId: string,
  ): Promise<SentInvitation> {
    return this.invitations.resend(membership, session, invitationId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revoke(
    @CurrentMembership() { companyId }: ActiveMembership,
    @CurrentSession() session: ActiveSession,
    @Param('id', ParseUUIDPipe) invitationId: string,
  ): Promise<void> {
    await this.invitations.revoke(companyId, session.user.id, invitationId);
  }
}
