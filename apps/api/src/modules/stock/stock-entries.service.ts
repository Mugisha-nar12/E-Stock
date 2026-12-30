import type {
  StockCorrection,
  StockEntry,
  StockReversal,
  StockTransaction,
  StockTransactionType,
} from '@e-stock/contracts';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { AppException } from '../../common/app.exception.js';
import { PrismaService, type Database } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { AuditService, type AuditAction } from '../audit/audit.service.js';
import type { ActiveMembership } from '../auth/sessions.service.js';
import {
  STOCK_TRANSACTION_OPTIONS,
  StockLedger,
  type StockChange,
  type StockPosting,
} from './stock-ledger.js';

/** Entries of transfers, purchases and sales are only undone together with their document. */
const REVERSIBLE = new Set<StockTransactionType>([
  'OPENING_BALANCE',
  'STOCK_IN',
  'STOCK_OUT',
  'ADJUSTMENT',
]);

const withMovements = { movements: true } satisfies Prisma.StockTransactionInclude;
type SavedTransaction = Prisma.StockTransactionGetPayload<{ include: typeof withMovements }>;

function toChange({ type, quantity }: StockEntry | StockCorrection): StockChange {
  const amount = new Prisma.Decimal(quantity);
  switch (type) {
    case 'STOCK_IN':
    case 'OPENING_BALANCE':
      return { by: amount };
    case 'STOCK_OUT':
      return { by: amount.negated() };
    case 'ADJUSTMENT':
      return { to: amount };
  }
}

/** Whether a saved transaction is the result of this same request. */
function isResultOf(saved: SavedTransaction, posting: StockPosting): boolean {
  return (
    saved.type === posting.type &&
    saved.reference === posting.reference &&
    saved.reason === posting.reason &&
    saved.reversalOfId === (posting.reversalOfId ?? null) &&
    saved.movements.length === posting.lines.length &&
    posting.lines.every(({ locationId, productId, change }) =>
      saved.movements.some(
        (movement) =>
          movement.locationId === locationId &&
          movement.productId === productId &&
          ('to' in change
            ? movement.balanceAfter.equals(change.to)
            : movement.quantityChange.equals(change.by)),
      ),
    )
  );
}

@Injectable()
export class StockEntriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: StockLedger,
    private readonly audit: AuditService,
  ) {}

  record(
    membership: ActiveMembership,
    actorUserId: string,
    entry: StockEntry | StockCorrection,
  ): Promise<StockTransaction> {
    const { type, requestKey, reference, reason, locationId, productId } = entry;
    const isEntry = type === 'STOCK_IN' || type === 'STOCK_OUT';
    return this.save(membership, actorUserId, isEntry ? 'stock.recorded' : 'stock.corrected', {
      type,
      requestKey,
      reference,
      reason,
      lines: [{ locationId, productId, change: toChange(entry) }],
    });
  }

  /** Undoes a transaction by posting the opposite of each of its movements. */
  async reverse(
    membership: ActiveMembership,
    actorUserId: string,
    transactionId: string,
    { requestKey, reason }: StockReversal,
  ): Promise<StockTransaction> {
    const original = await this.prisma.stockTransaction.findUnique({
      where: { id: transactionId, companyId: membership.companyId },
      include: withMovements,
    });
    if (!original || !REVERSIBLE.has(original.type)) {
      throw new NotFoundException('There is no such stock entry to reverse.');
    }
    return this.save(membership, actorUserId, 'stock.reversed', {
      type: 'REVERSAL',
      requestKey,
      reference: null,
      reason,
      reversalOfId: original.id,
      lines: original.movements.map(({ locationId, productId, quantityChange }) => ({
        locationId,
        productId,
        change: { by: quantityChange.negated() },
      })),
    });
  }

  /** Saves a posting once, however often the same request arrives. */
  private async save(
    membership: ActiveMembership,
    actorUserId: string,
    action: AuditAction,
    posting: StockPosting,
  ): Promise<StockTransaction> {
    const saved = await this.findSaved(membership, posting);
    if (saved) {
      return saved;
    }
    try {
      const id = await this.prisma.$transaction(async (transaction) => {
        const transactionId = await this.ledger.post(transaction, membership, posting);
        await this.recordActivity(transaction, membership, actorUserId, action, {
          ...posting,
          transactionId,
        });
        return transactionId;
      }, STOCK_TRANSACTION_OPTIONS);
      return { id, type: posting.type };
    } catch (error) {
      // The same request may have been saved by another call while this one was waiting.
      const savedMeanwhile = await this.findSaved(membership, posting);
      if (savedMeanwhile) {
        return savedMeanwhile;
      }
      if (await this.isReversed(membership, posting.reversalOfId)) {
        throw new AppException(
          'ALREADY_REVERSED',
          HttpStatus.CONFLICT,
          'This stock entry is already reversed.',
        );
      }
      throw error;
    }
  }

  private async findSaved(
    { id: postedById }: ActiveMembership,
    posting: StockPosting,
  ): Promise<StockTransaction | null> {
    const saved = await this.prisma.stockTransaction.findUnique({
      where: { postedById_requestKey: { postedById, requestKey: posting.requestKey } },
      include: withMovements,
    });
    if (!saved) {
      return null;
    }
    if (!isResultOf(saved, posting)) {
      throw new AppException(
        'REQUEST_KEY_REUSED',
        HttpStatus.CONFLICT,
        'This entry was already saved with other details.',
      );
    }
    return { id: saved.id, type: saved.type };
  }

  private async isReversed(
    { companyId }: ActiveMembership,
    reversalOfId: string | undefined,
  ): Promise<boolean> {
    if (!reversalOfId) {
      return false;
    }
    return (await this.prisma.stockTransaction.count({ where: { companyId, reversalOfId } })) > 0;
  }

  private async recordActivity(
    database: Database,
    { companyId }: ActiveMembership,
    actorUserId: string,
    action: AuditAction,
    { type, reversalOfId, lines, transactionId }: StockPosting & { transactionId: string },
  ): Promise<void> {
    await this.audit.record(database, {
      action,
      actorUserId,
      companyId,
      entityType: 'stock_transaction',
      entityId: transactionId,
      metadata: {
        type,
        ...(reversalOfId && { reversalOfId }),
        productIds: lines.map(({ productId }) => productId),
      },
    });
  }
}
