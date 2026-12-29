import type { CreateInvitation, Invitation, SentInvitation } from '@e-stock/contracts';
import { HttpStatus, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AppException } from '../../common/app.exception.js';
import { isUniqueViolation } from '../../database/errors.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { Invitation as InvitationRecord, Prisma } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import type { ActiveMembership, ActiveSession } from '../auth/sessions.service.js';
import { createToken } from '../auth/token.js';
import { AccountEmails } from '../mail/account-emails.js';

const INVITATION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

const OPEN = { acceptedAt: null, revokedAt: null } satisfies Prisma.InvitationWhereInput;

function toInvitation(record: InvitationRecord): Invitation {
  return {
    id: record.id,
    email: record.email,
    role: record.role,
    expiresAt: record.expiresAt.toISOString(),
  };
}

function newExpiry(): Date {
  return new Date(Date.now() + INVITATION_LIFETIME_MS);
}

/** Invitations as the company's Owners see them. */
@Injectable()
export class InvitationsService {
  private readonly logger = new Logger(InvitationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly emails: AccountEmails,
    private readonly audit: AuditService,
  ) {}

  /** Includes expired invitations, which can be sent again. */
  async listOpen(companyId: string): Promise<Invitation[]> {
    const invitations = await this.prisma.invitation.findMany({
      where: { companyId, ...OPEN },
      orderBy: { createdAt: 'desc' },
    });
    return invitations.map(toInvitation);
  }

  async create(
    membership: ActiveMembership,
    session: ActiveSession,
    { email, role }: CreateInvitation,
  ): Promise<SentInvitation> {
    const { companyId } = membership;
    await this.requireNotMember(companyId, email);

    const { token, tokenHash } = createToken();
    try {
      const invitation = await this.prisma.$transaction(async (transaction) => {
        const created = await transaction.invitation.create({
          data: {
            companyId,
            email,
            role,
            tokenHash,
            invitedById: membership.id,
            expiresAt: newExpiry(),
          },
        });
        await this.audit.record(transaction, {
          action: 'invitation.sent',
          actorUserId: session.user.id,
          companyId,
          entityType: 'invitation',
          entityId: created.id,
          metadata: { email, role },
        });
        return created;
      });
      return await this.deliver(invitation, token, membership, session);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new AppException(
          'INVITATION_OPEN',
          HttpStatus.CONFLICT,
          'This person already has an open invitation.',
        );
      }
      throw error;
    }
  }

  /** Replaces the link, so the one in the earlier email stops working. */
  async resend(
    membership: ActiveMembership,
    session: ActiveSession,
    invitationId: string,
  ): Promise<SentInvitation> {
    const { companyId } = membership;
    const { token, tokenHash } = createToken();
    const invitation = await this.prisma.$transaction(async (transaction) => {
      const [updated] = await transaction.invitation.updateManyAndReturn({
        where: { id: invitationId, companyId, ...OPEN },
        data: { tokenHash, expiresAt: newExpiry() },
      });
      if (!updated) {
        throw new NotFoundException('This invitation is no longer open.');
      }
      await this.audit.record(transaction, {
        action: 'invitation.resent',
        actorUserId: session.user.id,
        companyId,
        entityType: 'invitation',
        entityId: updated.id,
      });
      return updated;
    });
    return this.deliver(invitation, token, membership, session);
  }

  async revoke(companyId: string, actorUserId: string, invitationId: string): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      const { count } = await transaction.invitation.updateMany({
        where: { id: invitationId, companyId, ...OPEN },
        data: { revokedAt: new Date() },
      });
      if (count === 0) {
        throw new NotFoundException('This invitation is no longer open.');
      }
      await this.audit.record(transaction, {
        action: 'invitation.revoked',
        actorUserId,
        companyId,
        entityType: 'invitation',
        entityId: invitationId,
      });
    });
  }

  private async requireNotMember(companyId: string, email: string): Promise<void> {
    const member = await this.prisma.companyMembership.findFirst({
      where: { companyId, user: { email } },
    });
    if (member) {
      throw new AppException(
        'ALREADY_MEMBER',
        HttpStatus.CONFLICT,
        'This person is already in your company. If they have no access, give it back instead.',
      );
    }
  }

  private async deliver(
    invitation: InvitationRecord,
    token: string,
    { companyName }: ActiveMembership,
    { user }: ActiveSession,
  ): Promise<SentInvitation> {
    try {
      await this.emails.sendInvitation({
        to: invitation.email,
        companyName,
        invitedBy: user.fullName,
        token,
      });
      return { ...toInvitation(invitation), emailSent: true };
    } catch (error) {
      this.logger.error({ err: error, invitationId: invitation.id }, 'Could not send invitation');
      return { ...toInvitation(invitation), emailSent: false };
    }
  }
}
