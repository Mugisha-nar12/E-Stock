import type { Member, UpdateMember } from '@e-stock/contracts';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { AppException } from '../../common/app.exception.js';
import { PrismaService, type Database } from '../../database/prisma.service.js';
import type { CompanyMembership, User } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';

function toMember({ user, ...membership }: CompanyMembership & { user: User }): Member {
  return {
    id: membership.id,
    fullName: user.fullName,
    email: user.email,
    role: membership.role,
    status: membership.status,
  };
}

function isActiveOwner({ role, status }: Pick<CompanyMembership, 'role' | 'status'>): boolean {
  return role === 'OWNER' && status === 'ACTIVE';
}

@Injectable()
export class MembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(companyId: string): Promise<Member[]> {
    const memberships = await this.prisma.companyMembership.findMany({
      where: { companyId },
      include: { user: true },
      orderBy: [{ status: 'asc' }, { user: { fullName: 'asc' } }],
    });
    return memberships.map(toMember);
  }

  async update(
    companyId: string,
    actorUserId: string,
    membershipId: string,
    { role, status }: UpdateMember,
  ): Promise<Member> {
    return this.prisma.$transaction(async (transaction) => {
      // One change at a time in each company, so two Owners cannot remove each other together.
      await transaction.$queryRaw`SELECT id FROM companies WHERE id = ${companyId}::uuid FOR UPDATE`;

      const current = await transaction.companyMembership.findUnique({
        where: { id: membershipId, companyId },
      });
      if (!current) {
        throw new NotFoundException('This user is not in your company.');
      }
      const next = { role: role ?? current.role, status: status ?? current.status };
      if (isActiveOwner(current) && !isActiveOwner(next)) {
        await this.requireAnotherOwner(transaction, current);
      }

      const updated = await transaction.companyMembership.update({
        where: { id: membershipId, companyId },
        data: next,
        include: { user: true },
      });
      await this.audit.record(transaction, {
        action: 'member.updated',
        actorUserId,
        companyId,
        entityType: 'membership',
        entityId: membershipId,
        metadata: { before: { role: current.role, status: current.status }, after: next },
      });
      return toMember(updated);
    });
  }

  private async requireAnotherOwner(
    database: Database,
    { id, companyId }: CompanyMembership,
  ): Promise<void> {
    const otherOwners = await database.companyMembership.count({
      where: { companyId, role: 'OWNER', status: 'ACTIVE', id: { not: id } },
    });
    if (otherOwners === 0) {
      throw new AppException(
        'LAST_OWNER',
        HttpStatus.CONFLICT,
        'A company needs at least one active Owner.',
      );
    }
  }
}
