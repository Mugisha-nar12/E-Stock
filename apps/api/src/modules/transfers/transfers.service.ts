import {
  PAGE_SIZE,
  transferActionSchema,
  type Page,
  type Transfer,
  type TransferDetails,
  type TransferItem,
  type TransferLocation,
  type TransferQuery,
} from '@e-stock/contracts';
import { Injectable, NotFoundException } from '@nestjs/common';
import { transferReference } from '../../common/references.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { ActiveMembership } from '../auth/sessions.service.js';
import { visibleLocations } from '../locations/location-access.js';
import { describeParty, visibleTransfers } from './transfer-access.js';
import { isPossible, mayPerform } from './transfer-actions.js';

const place = { select: { id: true, name: true } } as const;
const person = { select: { user: { select: { fullName: true } } } } as const;

const summary = {
  fromLocation: place,
  toLocation: place,
  requestedBy: person,
  _count: { select: { items: true } },
} satisfies Prisma.StockTransferInclude;

const details = {
  ...summary,
  items: {
    include: { product: { select: { id: true, name: true, sku: true, unit: true } } },
    orderBy: { position: 'asc' },
  },
  events: { include: { doneBy: person }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.StockTransferInclude;

type SummaryRecord = Prisma.StockTransferGetPayload<{ include: typeof summary }>;
type ItemRecord = Prisma.StockTransferGetPayload<{ include: typeof details }>['items'][number];

function toTransfer(record: SummaryRecord): Transfer {
  return {
    id: record.id,
    reference: transferReference(record.number),
    status: record.status,
    from: record.fromLocation,
    to: record.toLocation,
    productCount: record._count.items,
    requestedBy: record.requestedBy.user.fullName,
    createdAt: record.createdAt.toISOString(),
  };
}

function toItem({
  product,
  requestedQuantity,
  sentQuantity,
  receivedQuantity,
}: ItemRecord): TransferItem {
  return {
    product,
    requestedQuantity: requestedQuantity.toFixed(),
    sentQuantity: sentQuantity?.toFixed() ?? null,
    receivedQuantity: receivedQuantity?.toFixed() ?? null,
    missingQuantity:
      sentQuantity && receivedQuantity ? sentQuantity.minus(receivedQuantity).toFixed() : null,
  };
}

/** Reads transfers. TransferStepsService changes them. */
@Injectable()
export class TransfersService {
  constructor(private readonly prisma: PrismaService) {}

  /** The newest transfers first. */
  async list(
    membership: ActiveMembership,
    { status, locationId, page }: TransferQuery,
  ): Promise<Page<Transfer>> {
    const where = { ...visibleTransfers(membership, locationId), ...(status && { status }) };
    const [transfers, total] = await this.prisma.$transaction([
      this.prisma.stockTransfer.findMany({
        where,
        include: summary,
        orderBy: { number: 'desc' },
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      this.prisma.stockTransfer.count({ where }),
    ]);
    return { items: transfers.map(toTransfer), total };
  }

  async get(membership: ActiveMembership, transferId: string): Promise<TransferDetails> {
    const transfer = await this.prisma.stockTransfer.findFirst({
      where: { ...visibleTransfers(membership), id: transferId },
      include: details,
    });
    if (!transfer) {
      throw new NotFoundException('There is no such transfer at your locations.');
    }
    const party = await describeParty(this.prisma, membership, transfer);
    return {
      ...toTransfer(transfer),
      note: transfer.note,
      items: transfer.items.map(toItem),
      events: transfer.events.map(({ id, status, note, doneBy, createdAt }) => ({
        id,
        status,
        note,
        doneBy: doneBy.user.fullName,
        createdAt: createdAt.toISOString(),
      })),
      actions: transferActionSchema.options.filter(
        (action) => isPossible(action, transfer.status) && mayPerform(action, party),
      ),
    };
  }

  /** People may ask for goods from a location where they do not work, so they need its name. */
  async locations(membership: ActiveMembership): Promise<TransferLocation[]> {
    const { companyId } = membership;
    const [all, own] = await this.prisma.$transaction([
      this.prisma.stockLocation.findMany({
        where: { companyId, status: 'ACTIVE' },
        select: { id: true, name: true },
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.stockLocation.findMany({
        where: visibleLocations(membership),
        select: { id: true },
      }),
    ]);
    const ownIds = new Set(own.map(({ id }) => id));
    return all.map(({ id, name }) => ({ id, name, isYours: ownIds.has(id) }));
  }
}
