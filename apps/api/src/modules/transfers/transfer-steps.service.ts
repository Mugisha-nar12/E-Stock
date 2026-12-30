import { randomUUID } from 'node:crypto';
import {
  roleHasPermission,
  validationMessages,
  type ActivityAction,
  type NewTransfer,
  type TransferAction,
  type TransferDispatch,
  type TransferReceipt,
  type TransferStatus,
} from '@e-stock/contracts';
import { ForbiddenException, HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { AppException } from '../../common/app.exception.js';
import { ValidationFailedException } from '../../common/validation.js';
import { isUniqueViolation } from '../../database/errors.js';
import { PrismaService, type Database } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import type { ActiveMembership } from '../auth/sessions.service.js';
import { STOCK_TRANSACTION_OPTIONS, StockLedger } from '../stock/stock-ledger.js';
import { describeParty, visibleTransfers } from './transfer-access.js';
import { isPossible, mayPerform, transitions } from './transfer-actions.js';
import { transferReference } from './transfer-reference.js';

const activityOf = {
  PENDING_APPROVAL: 'transfer.requested',
  APPROVED: 'transfer.approved',
  REJECTED: 'transfer.rejected',
  IN_TRANSIT: 'transfer.sent',
  RECEIVED: 'transfer.received',
  CANCELLED: 'transfer.cancelled',
} as const satisfies Record<TransferStatus, ActivityAction>;

const withItems = { items: { orderBy: { position: 'asc' } } } satisfies Prisma.StockTransferInclude;
type TransferRecord = Prisma.StockTransferGetPayload<{ include: typeof withItems }>;

interface ItemQuantity {
  productId: string;
  quantity: Prisma.Decimal;
}

function toQuantities(items: { productId: string; quantity: string }[]): ItemQuantity[] {
  return items.map(({ productId, quantity }) => ({
    productId,
    quantity: new Prisma.Decimal(quantity),
  }));
}

/** Refuses the form, with the message beside each item for which `isWrong` is true. */
function refuseItems(
  items: ItemQuantity[],
  message: string,
  isWrong: (item: ItemQuantity) => boolean,
): void {
  const details = items.flatMap((item, index) =>
    isWrong(item) ? [{ path: `items.${String(index)}.quantity`, message }] : [],
  );
  if (details.length > 0) {
    throw new ValidationFailedException(details);
  }
}

/** Requires a quantity for each product of the transfer, up to the limit for that product. */
function requireWithin(
  items: ItemQuantity[],
  limits: Map<string, Prisma.Decimal>,
  message: string,
): void {
  if (items.length !== limits.size || items.some(({ productId }) => !limits.has(productId))) {
    throw new ValidationFailedException([
      { path: 'items', message: 'Give a quantity for each product of the transfer.' },
    ]);
  }
  refuseItems(items, message, ({ productId, quantity }) =>
    quantity.greaterThan(limits.get(productId) ?? 0),
  );
}

/** Whether a saved transfer is the result of this same request. */
function isResultOf(saved: TransferRecord, transfer: NewTransfer): boolean {
  return (
    saved.fromLocationId === transfer.fromLocationId &&
    saved.toLocationId === transfer.toLocationId &&
    saved.note === transfer.note &&
    saved.items.length === transfer.items.length &&
    saved.items.every(({ productId, requestedQuantity }, index) => {
      const item = transfer.items[index];
      return item?.productId === productId && requestedQuantity.equals(item.quantity);
    })
  );
}

/** Creates transfers and moves them from one status to the next. */
@Injectable()
export class TransferStepsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: StockLedger,
    private readonly audit: AuditService,
  ) {}

  /** Saves a request once, however often it arrives. Returns the ID of the transfer. */
  async request(
    membership: ActiveMembership,
    actorUserId: string,
    transfer: NewTransfer,
  ): Promise<string> {
    const saved = await this.findSaved(membership, transfer);
    if (saved) {
      return saved;
    }
    try {
      return await this.prisma.$transaction(
        (database) => this.create(database, membership, actorUserId, transfer),
        STOCK_TRANSACTION_OPTIONS,
      );
    } catch (error) {
      // The same request may have been saved by another call at the same moment.
      const savedMeanwhile =
        isUniqueViolation(error) && (await this.findSaved(membership, transfer));
      if (savedMeanwhile) {
        return savedMeanwhile;
      }
      throw error;
    }
  }

  /** The steps that move no stock. */
  async decide(
    membership: ActiveMembership,
    actorUserId: string,
    transferId: string,
    action: 'APPROVE' | 'REJECT' | 'CANCEL',
    note: string | null,
  ): Promise<void> {
    await this.prisma.$transaction(async (database) => {
      await this.lockForStep(database, membership, transferId, action);
      await this.finishStep(database, membership, actorUserId, transferId, action, note);
    }, STOCK_TRANSACTION_OPTIONS);
  }

  /** Takes the goods out of the source. They are in transit until the destination receives them. */
  async send(
    membership: ActiveMembership,
    actorUserId: string,
    transferId: string,
    dispatch: TransferDispatch,
  ): Promise<void> {
    const items = toQuantities(dispatch.items);
    await this.prisma.$transaction(async (database) => {
      const transfer = await this.lockForStep(database, membership, transferId, 'SEND');
      requireWithin(
        items,
        new Map(transfer.items.map((item) => [item.productId, item.requestedQuantity])),
        validationMessages.quantityAboveRequested,
      );
      if (items.every(({ quantity }) => quantity.isZero())) {
        refuseItems(items, validationMessages.nothingToSend, () => true);
      }
      await this.requireStock(database, membership, transfer.fromLocationId, items);
      await this.postStock(database, membership, transfer, 'TRANSFER_OUT', items);
      for (const { productId, quantity } of items) {
        await database.stockTransferItem.update({
          where: { transferId_productId: { transferId, productId } },
          data: { sentQuantity: quantity },
        });
      }
      await this.finishStep(database, membership, actorUserId, transferId, 'SEND', null);
    }, STOCK_TRANSACTION_OPTIONS);
  }

  /** Adds what arrived to the destination. What is missing is never added to any stock. */
  async receive(
    membership: ActiveMembership,
    actorUserId: string,
    transferId: string,
    receipt: TransferReceipt,
  ): Promise<void> {
    const items = toQuantities(receipt.items);
    await this.prisma.$transaction(async (database) => {
      const transfer = await this.lockForStep(database, membership, transferId, 'RECEIVE');
      const sent = new Map(
        transfer.items.map((item) => [item.productId, item.sentQuantity ?? new Prisma.Decimal(0)]),
      );
      requireWithin(items, sent, validationMessages.quantityAboveSent);
      const isShort = items.some(({ productId, quantity }) =>
        quantity.lessThan(sent.get(productId) ?? 0),
      );
      if (isShort && !receipt.note) {
        throw new ValidationFailedException([
          { path: 'note', message: validationMessages.required },
        ]);
      }
      await this.postStock(database, membership, transfer, 'TRANSFER_IN', items);
      for (const { productId, quantity } of items) {
        await database.stockTransferItem.update({
          where: { transferId_productId: { transferId, productId } },
          data: { receivedQuantity: quantity },
        });
      }
      await this.finishStep(database, membership, actorUserId, transferId, 'RECEIVE', receipt.note);
    }, STOCK_TRANSACTION_OPTIONS);
  }

  private async create(
    database: Database,
    membership: ActiveMembership,
    actorUserId: string,
    { requestKey, fromLocationId, toLocationId, note, ...transfer }: NewTransfer,
  ): Promise<string> {
    const { companyId } = membership;
    const items = toQuantities(transfer.items);
    await this.lockLocations(database, membership, { fromLocationId, toLocationId });
    await this.requireProducts(database, companyId, items);
    await this.requireStock(database, membership, fromLocationId, items);

    // Locks the company row last, so that two requests get different numbers.
    const { lastTransferNumber: number, transfersNeedApproval } = await database.company.update({
      where: { id: companyId },
      data: { lastTransferNumber: { increment: 1 } },
    });
    const needsApproval =
      transfersNeedApproval && !roleHasPermission(membership.role, 'transfers.approve');
    const status = needsApproval ? 'PENDING_APPROVAL' : 'APPROVED';
    const { id } = await database.stockTransfer.create({
      data: {
        companyId,
        number,
        fromLocationId,
        toLocationId,
        status,
        note,
        requestedById: membership.id,
        requestKey,
      },
    });
    await database.stockTransferItem.createMany({
      data: items.map(({ productId, quantity }, position) => ({
        companyId,
        transferId: id,
        productId,
        position,
        requestedQuantity: quantity,
      })),
    });
    await database.stockTransferEvent.create({
      data: { companyId, transferId: id, status, doneById: membership.id },
    });
    await this.audit.record(database, {
      action: 'transfer.requested',
      actorUserId,
      companyId,
      entityType: 'stock_transfer',
      entityId: id,
      metadata: { status },
    });
    return id;
  }

  private async findSaved(
    { id: requestedById }: ActiveMembership,
    transfer: NewTransfer,
  ): Promise<string | null> {
    const saved = await this.prisma.stockTransfer.findUnique({
      where: { requestedById_requestKey: { requestedById, requestKey: transfer.requestKey } },
      include: withItems,
    });
    if (saved && !isResultOf(saved, transfer)) {
      throw new AppException(
        'REQUEST_KEY_REUSED',
        HttpStatus.CONFLICT,
        'This transfer was already saved with other details.',
      );
    }
    return saved?.id ?? null;
  }

  /** Stops an Owner from taking a location out of use while a transfer for it is being saved. */
  private async lockLocations(
    database: Database,
    membership: ActiveMembership,
    { fromLocationId, toLocationId }: Pick<NewTransfer, 'fromLocationId' | 'toLocationId'>,
  ): Promise<void> {
    const locations = await database.$queryRaw<{ status: string }[]>`
      SELECT status FROM stock_locations
      WHERE company_id = ${membership.companyId}::uuid
        AND id IN (${fromLocationId}::uuid, ${toLocationId}::uuid)
      ORDER BY id FOR SHARE`;
    if (locations.length < 2) {
      throw new NotFoundException('These locations are not in your company.');
    }
    if (locations.some(({ status }) => status !== 'ACTIVE')) {
      throw new AppException(
        'STOCK_NOT_IN_USE',
        HttpStatus.CONFLICT,
        'One of these locations is not in use.',
      );
    }
    const party = await describeParty(database, membership, {
      fromLocationId,
      toLocationId,
      requestedById: membership.id,
    });
    if (!party.worksAtSource && !party.worksAtDestination) {
      throw new ForbiddenException('You work at neither of these locations.');
    }
  }

  private async requireProducts(
    database: Database,
    companyId: string,
    items: ItemQuantity[],
  ): Promise<void> {
    const count = await database.product.count({
      where: { companyId, id: { in: items.map(({ productId }) => productId) } },
    });
    if (count < items.length) {
      throw new NotFoundException('A product is not in your company.');
    }
  }

  /** Names each product that the source cannot supply. The ledger checks again when it posts. */
  private async requireStock(
    database: Database,
    { companyId }: ActiveMembership,
    locationId: string,
    items: ItemQuantity[],
  ): Promise<void> {
    const balances = await database.stockBalance.findMany({
      where: { companyId, locationId, productId: { in: items.map(({ productId }) => productId) } },
    });
    const available = new Map(balances.map(({ productId, quantity }) => [productId, quantity]));
    refuseItems(items, validationMessages.notEnoughStock, ({ productId, quantity }) =>
      quantity.greaterThan(available.get(productId) ?? 0),
    );
  }

  /** Makes others wait until this step is saved, then checks that the step is still allowed. */
  private async lockForStep(
    database: Database,
    membership: ActiveMembership,
    transferId: string,
    action: TransferAction,
  ): Promise<TransferRecord> {
    await database.$queryRaw`
      SELECT id FROM stock_transfers
      WHERE id = ${transferId}::uuid AND company_id = ${membership.companyId}::uuid
      FOR UPDATE`;
    const transfer = await database.stockTransfer.findFirst({
      where: { ...visibleTransfers(membership), id: transferId },
      include: withItems,
    });
    if (!transfer) {
      throw new NotFoundException('There is no such transfer at your locations.');
    }
    if (!mayPerform(action, await describeParty(database, membership, transfer))) {
      throw new ForbiddenException('You cannot do this step of the transfer.');
    }
    if (!isPossible(action, transfer.status)) {
      throw new AppException(
        'TRANSFER_CHANGED',
        HttpStatus.CONFLICT,
        'The transfer is already past this step.',
      );
    }
    return transfer;
  }

  private async postStock(
    database: Database,
    membership: ActiveMembership,
    { id, number, fromLocationId, toLocationId }: TransferRecord,
    type: 'TRANSFER_OUT' | 'TRANSFER_IN',
    items: ItemQuantity[],
  ): Promise<void> {
    const isLeaving = type === 'TRANSFER_OUT';
    const moved = items.filter(({ quantity }) => quantity.isPositive() && !quantity.isZero());
    if (moved.length === 0) {
      return;
    }
    await this.ledger.post(database, membership, {
      type,
      // The lock and the status of the transfer already stop a second posting.
      requestKey: randomUUID(),
      reference: transferReference(number),
      reason: null,
      transferId: id,
      lines: moved.map(({ productId, quantity }) => ({
        locationId: isLeaving ? fromLocationId : toLocationId,
        productId,
        change: { by: isLeaving ? quantity.negated() : quantity },
      })),
    });
  }

  private async finishStep(
    database: Database,
    { id: doneById, companyId }: ActiveMembership,
    actorUserId: string,
    transferId: string,
    action: TransferAction,
    note: string | null,
  ): Promise<void> {
    const status = transitions[action].to;
    await database.stockTransfer.update({ where: { id: transferId, companyId }, data: { status } });
    await database.stockTransferEvent.create({
      data: { companyId, transferId, status, note, doneById },
    });
    await this.audit.record(database, {
      action: activityOf[status],
      actorUserId,
      companyId,
      entityType: 'stock_transfer',
      entityId: transferId,
      ...(note && { metadata: { note } }),
    });
  }
}
