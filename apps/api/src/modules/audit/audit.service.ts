import type { ActivityAction } from '@e-stock/contracts';
import { Injectable } from '@nestjs/common';
import type { Database } from '../../database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';

export type AuditAction = ActivityAction;

interface AuditEntry {
  action: AuditAction;
  actorUserId: string;
  companyId?: string;
  entityType:
    | 'user'
    | 'company'
    | 'invitation'
    | 'membership'
    | 'location'
    | 'category'
    | 'product'
    | 'stock_transaction'
    | 'stock_transfer'
    | 'supplier'
    | 'customer'
    | 'purchase'
    | 'sale';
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
