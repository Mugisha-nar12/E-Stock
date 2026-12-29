import type { CompleteSignUp, ResetPassword, SignIn } from '@e-stock/contracts';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { AppException } from '../../common/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { AccountEmails } from '../mail/account-emails.js';
import { EmailTokensService } from './email-tokens.service.js';
import { hashPassword, verifyPassword } from './password.js';
import { SessionsService } from './sessions.service.js';
import { UsersService } from './users.service.js';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly users: UsersService,
    private readonly sessions: SessionsService,
    private readonly emailTokens: EmailTokensService,
    private readonly emails: AccountEmails,
    private readonly audit: AuditService,
  ) {}

  /**
   * Returns before the work is done. Otherwise the time or result of the request would reveal
   * whether the email address has an account.
   */
  requestSignUp(email: string): void {
    this.runInBackground('sign-up email', async () => {
      if (await this.prisma.user.findUnique({ where: { email } })) {
        await this.emails.sendAccountExists(email);
        return;
      }
      const token = await this.emailTokens.issue(this.prisma, 'SIGN_UP', email);
      await this.emails.sendSignUpLink(email, token);
    });
  }

  /** Returns a new session token. */
  async completeSignUp({ token, ...account }: CompleteSignUp): Promise<string> {
    return this.prisma.$transaction(async (transaction) => {
      const email = await this.emailTokens.redeem(transaction, 'SIGN_UP', token);
      const user = await this.users.create(transaction, email, account);
      return this.sessions.start(transaction, user.id, null);
    });
  }

  /** Returns a new session token. */
  async signIn({ email, password }: SignIn): Promise<string> {
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { memberships: { where: { status: 'ACTIVE' }, take: 2 } },
    });
    const isValid = await verifyPassword(password, user?.passwordHash);
    if (!user || !isValid) {
      throw new AppException(
        'INVALID_CREDENTIALS',
        HttpStatus.UNAUTHORIZED,
        'The email address or password is not correct.',
      );
    }
    await this.sessions.endExpiredForUser(user.id);

    // With several companies, the user chooses one after signing in.
    const [firstMembership, secondMembership] = user.memberships;
    const membershipId = firstMembership && !secondMembership ? firstMembership.id : null;
    return this.sessions.start(this.prisma, user.id, membershipId);
  }

  /** Returns before the work is done, for the same reason as `requestSignUp`. */
  requestPasswordReset(email: string): void {
    this.runInBackground('password reset email', async () => {
      if (await this.prisma.user.findUnique({ where: { email } })) {
        const token = await this.emailTokens.issue(this.prisma, 'PASSWORD_RESET', email);
        await this.emails.sendPasswordReset(email, token);
      }
    });
  }

  /** Ends every session, because someone else may have known the old password. */
  async resetPassword({ token, password }: ResetPassword): Promise<void> {
    await this.prisma.$transaction(async (transaction) => {
      const email = await this.emailTokens.redeem(transaction, 'PASSWORD_RESET', token);
      const user = await transaction.user.update({
        where: { email },
        data: { passwordHash: await hashPassword(password) },
      });
      await this.sessions.endAllForUser(transaction, user.id);
      await this.audit.record(transaction, {
        action: 'user.password_reset',
        actorUserId: user.id,
        entityType: 'user',
        entityId: user.id,
      });
    });
  }

  private runInBackground(description: string, work: () => Promise<void>): void {
    work().catch((error: unknown) => {
      this.logger.error({ err: error }, `Could not send the ${description}`);
    });
  }
}
