import { updateMemberSchema, type Member, type UpdateMember } from '@e-stock/contracts';
import { Body, Controller, Get, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import { CurrentMembership, CurrentSession, RequirePermission } from '../auth/access.decorators.js';
import type { ActiveMembership, ActiveSession } from '../auth/sessions.service.js';
import { MembersService } from './members.service.js';

@Controller('members')
@RequirePermission('members.manage')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get()
  list(@CurrentMembership() { companyId }: ActiveMembership): Promise<Member[]> {
    return this.members.list(companyId);
  }

  @Patch(':id')
  update(
    @CurrentMembership() { companyId }: ActiveMembership,
    @CurrentSession() session: ActiveSession,
    @Param('id', ParseUUIDPipe) membershipId: string,
    @Body({ schema: updateMemberSchema }) change: UpdateMember,
  ): Promise<Member> {
    return this.members.update(companyId, session.user.id, membershipId, change);
  }
}
