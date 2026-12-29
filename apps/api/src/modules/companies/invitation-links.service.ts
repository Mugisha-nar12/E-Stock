import type { CompleteSignUp, InvitationPreview } from '@e-stock/contracts';
import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/app.exception.js';
import { PrismaService, type Database } from '../../database/prisma.service.js';
import type { Invitation } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { invalidLinkException } from '../auth/email-tokens.service.js';
import { SessionsService, type ActiveSession } from '../auth/sessions.service.js';
import { hashToken } from '../auth/token.js';
import { UsersService } from '../auth/users.service.js';

function usableInvitation(token: string) {
  return {
    tokenHash: hashToken(token),
    acceptedAt: null,
    revokedAt: null,
    expiresAt: { gt: new Date() },
  };
}

/** Invitations as the invited person sees them, after following the link in the email. */
@Injectable()
export class InvitationLinksService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
  ) {}

  async preview(token: string): Promise<InvitationPreview> {
    const invitation = await this.prisma.invitation.findUnique({
      where: usableInvitation(token),
      include: { company: true },
    });
    if (!invitation) {
      throw invalidLinkException();
    }
    const user = await this.prisma.user.findUnique({ where: { email: invitation.email } });
    return {
      companyName: invitation.company.name,
      email: invitation.email,
      role: invitation.role,
      hasAccount: user !== null,
    };
  }

  async accept(session: ActiveSession, token: string): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      const invitation = await this.claim(transaction, token);
      if (invitation.email !== session.user.email) {
        throw new AppException(
          'INVITATION_EMAIL_MISMATCH',
          HttpStatus.FORBIDDEN,
          'This invitation was sent to another email address.',
        );
      }
      const membershipId = await this.join(transaction, invitation, session.user.id);
      await this.sessions.setActiveMembership(transaction, session.id, membershipId);
    });
  }

  /** The link proves that the person owns the email address. Returns a new session token. */
  async acceptAsNewUser({ token, ...account }: CompleteSignUp): Promise<string> {
    return this.prisma.$transaction(async (transaction) => {
      const invitation = await this.claim(transaction, token);
      const user = await this.users.create(transaction, invitation.email, account);
      const membershipId = await this.join(transaction, invitation, user.id);
      return this.sessions.start(transaction, user.id, membershipId);
    });
  }

  /** Marks the invitation as accepted. Rolling back the transaction opens it again. */
  private async claim(database: Database, token: string): Promise<Invitation> {
    const [invitation] = await database.invitation.updateManyAndReturn({
      where: usableInvitation(token),
      data: { acceptedAt: new Date() },
    });
    if (!invitation) {
      throw invalidLinkException();
    }
    return invitation;
  }

  private async join(
    database: Database,
    { companyId, role }: Invitation,
    userId: string,
  ): Promise<string> {
    const membership = await database.companyMembership.create({
      data: { companyId, userId, role },
    });
    await this.audit.record(database, {
      action: 'member.joined',
      actorUserId: userId,
      companyId,
      entityType: 'membership',
      entityId: membership.id,
      metadata: { role },
    });
    return membership.id;
  }
}
