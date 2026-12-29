import type { ChangePassword, UpdateAccount } from '@e-stock/contracts';
import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/app.exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { AuditService } from '../audit/audit.service.js';
import { hashPassword, verifyPassword } from './password.js';
import { SessionsService, type ActiveSession } from './sessions.service.js';

@Injectable()
export class AccountService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
  ) {}

  async update(userId: string, { fullName }: UpdateAccount): Promise<void> {
    await this.prisma.user.update({ where: { id: userId }, data: { fullName } });
  }

  /** Signs the user out everywhere else. */
  async changePassword(session: ActiveSession, input: ChangePassword): Promise<void> {
    const userId = session.user.id;
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await verifyPassword(input.currentPassword, user.passwordHash))) {
      throw new AppException(
        'WRONG_PASSWORD',
        HttpStatus.BAD_REQUEST,
        'The current password is not correct.',
      );
    }
    const passwordHash = await hashPassword(input.newPassword);
    await this.prisma.$transaction(async (transaction) => {
      await transaction.user.update({ where: { id: userId }, data: { passwordHash } });
      await this.sessions.endAllForUser(transaction, userId, { exceptSessionId: session.id });
      await this.audit.record(transaction, {
        action: 'user.password_changed',
        actorUserId: userId,
        entityType: 'user',
        entityId: userId,
      });
    });
  }
}
