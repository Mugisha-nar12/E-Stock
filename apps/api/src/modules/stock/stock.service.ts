import {
  PAGE_SIZE,
  roleHasPermission,
  type Page,
  type StockAlert,
  type StockItem,
  type StockMovement,
  type StockMovementQuery,
  type StockQuery,
  type StockSummary,
} from '@e-stock/contracts';
import { Injectable, NotFoundException } from '@nestjs/common';
import { endOfDay, startOfDay } from '../../common/days.js';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { ActiveMembership } from '../auth/sessions.service.js';
import { visibleLocations } from '../locations/location-access.js';
import { StockLevels } from './stock-levels.js';

const productFields = { id: true, name: true, sku: true, unit: true } as const;

const documentIds = { transferId: true, purchaseId: true, saleId: true } as const;

/** What made an entry, so that the history can link to it. */
function toDocument({
  transferId,
  purchaseId,
  saleId,
}: Record<keyof typeof documentIds, string | null>): StockMovement['transaction']['document'] {
  if (transferId) {
    return { type: 'TRANSFER', id: transferId };
  }
  if (purchaseId) {
    return { type: 'PURCHASE', id: purchaseId };
  }
  return saleId ? { type: 'SALE', id: saleId } : null;
}

function selectItem(location: Prisma.StockLocationWhereInput) {
  return {
    ...productFields,
    purchasePrice: true,
    sellingPrice: true,
    minimumStock: true,
    stockBalances: {
      where: { location },
      select: { quantity: true, location: { select: { id: true, name: true } } },
      orderBy: { location: { name: 'asc' } },
    },
    transferItems: {
      where: {
        transfer: {
          status: 'IN_TRANSIT',
          OR: [{ fromLocation: location }, { toLocation: location }],
        },
      },
      select: { sentQuantity: true },
    },
  } satisfies Prisma.ProductSelect;
}

type ItemRecord = Prisma.ProductGetPayload<{ select: ReturnType<typeof selectItem> }>;

function add(quantities: (Prisma.Decimal | null)[]): string {
  return quantities
    .reduce<Prisma.Decimal>((sum, quantity) => sum.plus(quantity ?? 0), new Prisma.Decimal(0))
    .toFixed();
}

function toItem(
  {
    stockBalances,
    transferItems,
    purchasePrice,
    sellingPrice,
    minimumStock,
    ...product
  }: ItemRecord,
  alert: StockAlert | null,
  { role }: ActiveMembership,
): StockItem {
  return {
    product,
    purchasePrice: roleHasPermission(role, 'products.viewCost') ? purchasePrice.toFixed() : null,
    sellingPrice: sellingPrice.toFixed(),
    quantity: add(stockBalances.map(({ quantity }) => quantity)),
    minimumStock: minimumStock.toFixed(),
    alert,
    inTransit: add(transferItems.map(({ sentQuantity }) => sentQuantity)),
    balances: stockBalances.map(({ quantity, location }) => ({
      locationId: location.id,
      locationName: location.name,
      quantity: quantity.toFixed(),
    })),
  };
}

@Injectable()
export class StockService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly levels: StockLevels,
  ) {}

  /** Lists products in use, and any others that still have stock. */
  async list(membership: ActiveMembership, query: StockQuery): Promise<Page<StockItem>> {
    const { companyId } = membership;
    const { locationId, page } = query;
    const levels = await this.levels.list(membership, query, {
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    });
    const alerts = new Map(levels.map(({ id, alert }) => [id, alert]));
    const products = await this.prisma.product.findMany({
      where: { companyId, id: { in: [...alerts.keys()] } },
      select: selectItem({
        ...visibleLocations(membership),
        ...(locationId && { id: locationId }),
      }),
    });
    const items = new Map(
      products.map((product) => [
        product.id,
        toItem(product, alerts.get(product.id) ?? null, membership),
      ]),
    );
    return {
      items: levels.flatMap(({ id }) => items.get(id) ?? []),
      total: levels[0]?.matchCount ?? (await this.countWithoutPage(membership, query)),
    };
  }

  async summary(membership: ActiveMembership, locationId?: string): Promise<StockSummary> {
    const summary = await this.levels.summary(membership, locationId);
    return roleHasPermission(membership.role, 'products.viewCost')
      ? summary
      : { ...summary, value: null };
  }

  async get(membership: ActiveMembership, productId: string): Promise<StockItem> {
    const product = await this.prisma.product.findUnique({
      where: { id: productId, companyId: membership.companyId },
      select: selectItem(visibleLocations(membership)),
    });
    if (!product) {
      throw new NotFoundException('This product is not in your company.');
    }
    return toItem(product, await this.levels.alertOf(membership, productId), membership);
  }

  /** The newest movements first. */
  async movements(
    membership: ActiveMembership,
    { productId, locationId, type, from, to, page }: StockMovementQuery,
  ): Promise<Page<StockMovement>> {
    const { companyId } = membership;
    const { timeZone } = await this.prisma.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { timeZone: true },
    });
    const where: Prisma.StockMovementWhereInput = {
      companyId,
      postedAt: {
        ...(from && { gte: startOfDay(from, timeZone) }),
        ...(to && { lt: endOfDay(to, timeZone) }),
      },
      location: { ...visibleLocations(membership), ...(locationId && { id: locationId }) },
      ...(productId && { productId }),
      ...(type && { transaction: { type } }),
    };
    const [movements, total] = await this.prisma.$transaction([
      this.prisma.stockMovement.findMany({
        where,
        include: {
          product: { select: productFields },
          location: { select: { name: true } },
          transaction: {
            include: {
              postedBy: { select: { user: { select: { fullName: true } } } },
              reversedBy: { select: { id: true } },
              reversalOf: { select: documentIds },
            },
          },
        },
        orderBy: [{ postedAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      this.prisma.stockMovement.count({ where }),
    ]);
    return {
      items: movements.map(({ transaction, ...movement }) => ({
        id: movement.id,
        product: movement.product,
        locationName: movement.location.name,
        quantityChange: movement.quantityChange.toFixed(),
        balanceAfter: movement.balanceAfter.toFixed(),
        postedAt: movement.postedAt.toISOString(),
        postedBy: transaction.postedBy.user.fullName,
        transaction: {
          id: transaction.id,
          type: transaction.type,
          reference: transaction.reference,
          reason: transaction.reason,
          isReversed: transaction.reversedBy !== null,
          document: toDocument(transaction.reversalOf ?? transaction),
        },
      })),
      total,
    };
  }

  /** A page after the last one is empty, and must still say how many products there are. */
  private async countWithoutPage(membership: ActiveMembership, query: StockQuery) {
    if (query.page === 1) {
      return 0;
    }
    const [first] = await this.levels.list(membership, query, { limit: 1 });
    return first?.matchCount ?? 0;
  }
}
