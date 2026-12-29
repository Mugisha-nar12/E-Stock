import type { NewAccount } from '@e-stock/contracts';
import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/app.exception.js';
import { isUniqueViolation } from '../../database/errors.js';
import type { Database } from '../../database/prisma.service.js';
import type { User } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { hashPassword } from './password.js';

@Injectable()
export class UsersService {
  constructor(private readonly audit: AuditService) {}

  /** Call this only after the person has followed a link sent to `email`. */
  async create(database: Database, email: string, account: NewAccount): Promise<User> {
    const passwordHash = await hashPassword(account.password);
    try {
      const user = await database.user.create({
        data: { email, fullName: account.fullName, passwordHash },
      });
      await this.audit.record(database, {
        action: 'user.signed_up',
        actorUserId: user.id,
        entityType: 'user',
        entityId: user.id,
      });
      return user;
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new AppException(
          'ACCOUNT_EXISTS',
          HttpStatus.CONFLICT,
          'This email address already has an account. Sign in instead.',
        );
      }
      throw error;
    }
  }
}
