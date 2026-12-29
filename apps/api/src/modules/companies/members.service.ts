import type { Member, UpdateMember } from '@e-stock/contracts';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { AppException } from '../../common/app.exception.js';
import { PrismaService, type Database } from '../../database/prisma.service.js';
import type { CompanyMembership, Prisma } from '../../generated/prisma/client.js';
import { isForeignKeyViolation } from '../../database/errors.js';
import { AuditService } from '../audit/audit.service.js';

const withUserAndLocations = {
  user: true,
  assignedLocations: { select: { locationId: true }, orderBy: { locationId: 'asc' } },
} satisfies Prisma.CompanyMembershipInclude;

type MemberRecord = Prisma.CompanyMembershipGetPayload<{ include: typeof withUserAndLocations }>;

function toMember({ user, assignedLocations, ...membership }: MemberRecord): Member {
  return {
    id: membership.id,
    fullName: user.fullName,
    email: user.email,
    role: membership.role,
    status: membership.status,
    locationIds: assignedLocations.map(({ locationId }) => locationId),
  };
}

function accessOf({ role, status, locationIds }: Member) {
  return { role, status, locationIds };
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
      include: withUserAndLocations,
      orderBy: [{ status: 'asc' }, { user: { fullName: 'asc' } }],
    });
    return memberships.map(toMember);
  }

  async update(
    companyId: string,
    actorUserId: string,
    membershipId: string,
    { role, status, locationIds }: UpdateMember,
  ): Promise<Member> {
    return this.prisma.$transaction(async (transaction) => {
      // One change at a time in each company, so two Owners cannot remove each other together.
      await transaction.$queryRaw`SELECT id FROM companies WHERE id = ${companyId}::uuid FOR UPDATE`;

      const current = await transaction.companyMembership.findUnique({
        where: { id: membershipId, companyId },
        include: withUserAndLocations,
      });
      if (!current) {
        throw new NotFoundException('This user is not in your company.');
      }
      const next = { role: role ?? current.role, status: status ?? current.status };
      if (isActiveOwner(current) && !isActiveOwner(next)) {
        await this.requireAnotherOwner(transaction, current);
      }

      if (locationIds) {
        await this.assignLocations(transaction, companyId, membershipId, locationIds);
      }
      const updated = await transaction.companyMembership.update({
        where: { id: membershipId, companyId },
        data: next,
        include: withUserAndLocations,
      });
      const before = toMember(current);
      const after = toMember(updated);
      await this.audit.record(transaction, {
        action: 'member.updated',
        actorUserId,
        companyId,
        entityType: 'membership',
        entityId: membershipId,
        metadata: { before: accessOf(before), after: accessOf(after) },
      });
      return after;
    });
  }

  private async assignLocations(
    database: Database,
    companyId: string,
    membershipId: string,
    locationIds: string[],
  ): Promise<void> {
    await database.membershipLocation.deleteMany({ where: { companyId, membershipId } });
    try {
      await database.membershipLocation.createMany({
        data: [...new Set(locationIds)].map((locationId) => ({
          companyId,
          membershipId,
          locationId,
        })),
      });
    } catch (error) {
      // The foreign key includes the company, so another company's location is refused here.
      if (isForeignKeyViolation(error)) {
        throw new NotFoundException('A location is not in your company.');
      }
      throw error;
    }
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
