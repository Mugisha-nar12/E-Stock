import {
  PAGE_SIZE,
  roleHasPermission,
  type Page,
  type StockItem,
  type StockMovement,
  type StockMovementQuery,
  type StockQuery,
} from '@e-stock/contracts';
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { ActiveMembership } from '../auth/sessions.service.js';
import { visibleLocations } from '../locations/location-access.js';
import { matchesSearch } from '../products/product-search.js';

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
  { stockBalances, transferItems, purchasePrice, sellingPrice, ...product }: ItemRecord,
  { role }: ActiveMembership,
): StockItem {
  return {
    product,
    purchasePrice: roleHasPermission(role, 'products.viewCost') ? purchasePrice.toFixed() : null,
    sellingPrice: sellingPrice.toFixed(),
    quantity: add(stockBalances.map(({ quantity }) => quantity)),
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
  constructor(private readonly prisma: PrismaService) {}

  /** Lists products in use, and any others that still have stock. */
  async list(
    membership: ActiveMembership,
    { search, categoryId, locationId, page }: StockQuery,
  ): Promise<Page<StockItem>> {
    const { companyId } = membership;
    const location = { ...visibleLocations(membership), ...(locationId && { id: locationId }) };
    const where: Prisma.ProductWhereInput = {
      companyId,
      ...(categoryId && { categoryId }),
      AND: [
        matchesSearch(search),
        {
          OR: [
            { status: 'ACTIVE' },
            { stockBalances: { some: { location, quantity: { gt: 0 } } } },
          ],
        },
      ],
    };
    const [products, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        select: selectItem(location),
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      this.prisma.product.count({ where }),
    ]);
    return { items: products.map((product) => toItem(product, membership)), total };
  }

  async get(membership: ActiveMembership, productId: string): Promise<StockItem> {
    const product = await this.prisma.product.findUnique({
      where: { id: productId, companyId: membership.companyId },
      select: selectItem(visibleLocations(membership)),
    });
    if (!product) {
      throw new NotFoundException('This product is not in your company.');
    }
    return toItem(product, membership);
  }

  /** The newest movements first. */
  async movements(
    membership: ActiveMembership,
    { productId, locationId, type, page }: StockMovementQuery,
  ): Promise<Page<StockMovement>> {
    const where: Prisma.StockMovementWhereInput = {
      companyId: membership.companyId,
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
}
