import type { CurrentSession, Role } from '@e-stock/contracts';
import { Injectable } from '@nestjs/common';
import { PrismaService, type Database } from '../../database/prisma.service.js';
import { createToken, hashToken } from './token.js';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/** A session ends after this long without use. */
const IDLE_LIFETIME_MS = 7 * DAY_MS;
/** A session ends after this long, however much it is used. */
const MAX_LIFETIME_MS = 30 * DAY_MS;

export interface ActiveMembership {
  id: string;
  companyId: string;
  companyName: string;
  currency: string;
  timeZone: string;
  role: Role;
}

export interface ActiveSession {
  id: string;
  user: { id: string; fullName: string; email: string };
  membership: ActiveMembership | null;
}

@Injectable()
export class SessionsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Starts a session and returns the cookie value, which cannot be read again later. */
  async start(database: Database, userId: string, membershipId: string | null): Promise<string> {
    const { token, tokenHash } = createToken();
    await database.session.create({
      data: {
        userId,
        tokenHash,
        activeMembershipId: membershipId,
        expiresAt: new Date(Date.now() + IDLE_LIFETIME_MS),
      },
    });
    return token;
  }

  async find(token: string): Promise<ActiveSession | null> {
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(token), expiresAt: { gt: new Date() } },
      include: { user: true, activeMembership: { include: { company: true } } },
    });
    if (!session) {
      return null;
    }
    await this.extend(session);

    const { user, activeMembership } = session;
    return {
      id: session.id,
      user: { id: user.id, fullName: user.fullName, email: user.email },
      membership:
        activeMembership?.status === 'ACTIVE'
          ? {
              id: activeMembership.id,
              companyId: activeMembership.companyId,
              companyName: activeMembership.company.name,
              currency: activeMembership.company.currency,
              timeZone: activeMembership.company.timeZone,
              role: activeMembership.role,
            }
          : null,
    };
  }

  /** Moves the end of a session in use, at most once an hour to avoid a write on every request. */
  private async extend(session: { id: string; createdAt: Date; expiresAt: Date }): Promise<void> {
    const expiresAt = Math.min(
      Date.now() + IDLE_LIFETIME_MS,
      session.createdAt.getTime() + MAX_LIFETIME_MS,
    );
    if (expiresAt - session.expiresAt.getTime() > HOUR_MS) {
      await this.prisma.session.updateMany({
        where: { id: session.id },
        data: { expiresAt: new Date(expiresAt) },
      });
    }
  }

  async setActiveMembership(
    database: Database,
    sessionId: string,
    membershipId: string,
  ): Promise<void> {
    await database.session.update({
      where: { id: sessionId },
      data: { activeMembershipId: membershipId },
    });
  }

  async endByToken(token: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
  }

  async endAllForUser(
    database: Database,
    userId: string,
    options: { exceptSessionId?: string } = {},
  ): Promise<void> {
    await database.session.deleteMany({
      where: { userId, ...(options.exceptSessionId && { id: { not: options.exceptSessionId } }) },
    });
  }

  async endExpiredForUser(userId: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { userId, expiresAt: { lte: new Date() } } });
  }

  async describe(session: ActiveSession): Promise<CurrentSession> {
    const memberships = await this.prisma.companyMembership.findMany({
      where: { userId: session.user.id, status: 'ACTIVE' },
      include: { company: true },
      orderBy: { company: { name: 'asc' } },
    });
    const { membership } = session;
    return {
      user: session.user,
      activeCompany: membership && {
        id: membership.companyId,
        name: membership.companyName,
        role: membership.role,
        currency: membership.currency,
        timeZone: membership.timeZone,
      },
      companies: memberships.map(({ company, role }) => ({
        id: company.id,
        name: company.name,
        role,
      })),
    };
  }
}
