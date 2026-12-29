import { Injectable } from '@nestjs/common';
import type { Database } from '../../database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';

export type AuditAction =
  | 'user.signed_up'
  | 'user.password_reset'
  | 'user.password_changed'
  | 'company.created'
  | 'company.updated'
  | 'invitation.sent'
  | 'invitation.resent'
  | 'invitation.revoked'
  | 'member.joined'
  | 'member.updated'
  | 'location.created'
  | 'location.updated'
  | 'category.created'
  | 'category.updated'
  | 'category.deleted'
  | 'product.created'
  | 'product.updated';

interface AuditEntry {
  action: AuditAction;
  actorUserId: string;
  companyId?: string;
  entityType:
    'user' | 'company' | 'invitation' | 'membership' | 'location' | 'category' | 'product';
  entityId: string;
  /** Never put passwords, tokens or other secrets here. */
  metadata?: Prisma.InputJsonObject;
}

@Injectable()
export class AuditService {
  /** Pass the open transaction, so that a change and its record are saved together. */
  async record(database: Database, entry: AuditEntry): Promise<void> {
    await database.auditLog.create({ data: entry });
  }
}
