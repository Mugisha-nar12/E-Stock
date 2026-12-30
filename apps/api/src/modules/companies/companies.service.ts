import type { Company, CompanyProfile, CompanySettings } from '@e-stock/contracts';
import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import type { Company as CompanyRecord } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import {
  SessionsService,
  type ActiveMembership,
  type ActiveSession,
} from '../auth/sessions.service.js';

function toCompany(record: CompanyRecord): Company {
  return {
    id: record.id,
    name: record.name,
    registrationNumber: record.registrationNumber,
    email: record.email,
    phone: record.phone,
    address: record.address,
    currency: record.currency,
    timeZone: record.timeZone,
    transfersNeedApproval: record.transfersNeedApproval,
  };
}

@Injectable()
export class CompaniesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
  ) {}

  /** The creator becomes the first Owner and starts working in the new company. */
  async create(session: ActiveSession, profile: CompanyProfile): Promise<Company> {
    return this.prisma.$transaction(async (transaction) => {
      const company = await transaction.company.create({ data: profile });
      const membership = await transaction.companyMembership.create({
        data: { companyId: company.id, userId: session.user.id, role: 'OWNER' },
      });
      await this.sessions.setActiveMembership(transaction, session.id, membership.id);
      await this.audit.record(transaction, {
        action: 'company.created',
        actorUserId: session.user.id,
        companyId: company.id,
        entityType: 'company',
        entityId: company.id,
      });
      return toCompany(company);
    });
  }

  /** The requested ID only selects among the user's own memberships. */
  async switchTo(session: ActiveSession, companyId: string): Promise<void> {
    const membership = await this.prisma.companyMembership.findUnique({
      where: { companyId_userId: { companyId, userId: session.user.id }, status: 'ACTIVE' },
    });
    if (!membership) {
      throw new ForbiddenException('You do not have access to this company.');
    }
    await this.sessions.setActiveMembership(this.prisma, session.id, membership.id);
  }

  async get(companyId: string): Promise<Company> {
    return toCompany(await this.prisma.company.findUniqueOrThrow({ where: { id: companyId } }));
  }

  async update(
    { companyId }: ActiveMembership,
    actorUserId: string,
    changes: CompanyProfile | CompanySettings,
  ): Promise<Company> {
    return this.prisma.$transaction(async (transaction) => {
      const company = await transaction.company.update({
        where: { id: companyId },
        data: changes,
      });
      await this.audit.record(transaction, {
        action: 'company.updated',
        actorUserId,
        companyId,
        entityType: 'company',
        entityId: companyId,
        metadata: { ...changes },
      });
      return toCompany(company);
    });
  }
}
