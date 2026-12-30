import {
  roleSeesAllLocations,
  type StockAlert,
  type StockAlertFilter,
  type StockReportQuery,
  type StockSummary,
} from '@e-stock/contracts';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { Prisma } from '../../generated/prisma/client.js';
import type { ActiveMembership } from '../auth/sessions.service.js';
import { visibleLocationIds } from '../locations/location-access.js';
import { matchesProductSql } from '../products/product-search.js';

export interface StockLevel {
  id: string;
  name: string;
  sku: string;
  unit: string;
  category: string | null;
  quantity: Prisma.Decimal;
  minimumStock: Prisma.Decimal;
  purchasePrice: Prisma.Decimal;
  value: Prisma.Decimal;
  alert: StockAlert | null;
  /** All matching products together, also those that are not in this part of the list. */
  matchCount: number;
  matchValue: Prisma.Decimal;
}

interface Counts {
  productCount: number;
  lowCount: number;
  outCount: number;
  value: Prisma.Decimal;
}

const matchesAlert: Record<StockAlertFilter, Prisma.Sql> = {
  ANY: Prisma.sql`alert IS NOT NULL`,
  LOW: Prisma.sql`alert = 'LOW'`,
  OUT: Prisma.sql`alert = 'OUT'`,
};

/**
 * Every product of the company, with its stock at the shown locations.
 *
 * Its minimum stock is compared with these locations together. Someone who sees only a part of the
 * company is not told that a product is out of stock where it has never been kept.
 */
function stockLevels(membership: ActiveMembership, locationId?: string): Prisma.Sql {
  const { companyId, role } = membership;
  const showsWholeCompany = roleSeesAllLocations(role) && !locationId;
  return Prisma.sql`
    SELECT p.id, p.name, p.sku, p.barcode, p.unit, p.category_id, p.status, p.minimum_stock,
      p.purchase_price,
      COALESCE(held.quantity, 0) AS quantity,
      ROUND(COALESCE(held.quantity, 0) * p.purchase_price, 2) AS value,
      CASE
        WHEN p.status <> 'ACTIVE' THEN NULL
        WHEN held.quantity IS NULL AND NOT ${showsWholeCompany}::boolean THEN NULL
        WHEN COALESCE(held.quantity, 0) = 0 THEN 'OUT'
        WHEN held.quantity <= p.minimum_stock THEN 'LOW'
      END AS alert
    FROM products p
    LEFT JOIN (
      SELECT product_id, SUM(quantity) AS quantity
      FROM stock_balances
      WHERE company_id = ${companyId}::uuid
        AND location_id IN (${visibleLocationIds(membership, locationId)})
      GROUP BY product_id
    ) held ON held.product_id = p.id
    WHERE p.company_id = ${companyId}::uuid`;
}

/** Works out quantities, values and alerts, so that every screen and report agrees on them. */
@Injectable()
export class StockLevels {
  constructor(private readonly prisma: PrismaService) {}

  /** Lists products in use, and any others that still have stock. */
  list(
    membership: ActiveMembership,
    { search, categoryId, locationId, alert }: StockReportQuery,
    { limit, offset = 0 }: { limit: number; offset?: number },
  ): Promise<StockLevel[]> {
    return this.prisma.$queryRaw<StockLevel[]>`
      SELECT p.id, p.name, p.sku, p.unit, category.name AS category, p.quantity,
        p.minimum_stock AS "minimumStock", p.purchase_price AS "purchasePrice", p.value, p.alert,
        COUNT(*) OVER ()::int AS "matchCount",
        SUM(p.value) OVER () AS "matchValue"
      FROM (${stockLevels(membership, locationId)}) p
      LEFT JOIN categories category
        ON category.id = p.category_id AND category.company_id = ${membership.companyId}::uuid
      WHERE (p.status = 'ACTIVE' OR p.quantity > 0)
        AND ${matchesProductSql({ search, categoryId })}
        AND ${alert ? matchesAlert[alert] : Prisma.sql`TRUE`}
      ORDER BY p.name, p.id
      LIMIT ${limit} OFFSET ${offset}`;
  }

  async alertOf(membership: ActiveMembership, productId: string): Promise<StockAlert | null> {
    const [level] = await this.prisma.$queryRaw<Pick<StockLevel, 'alert'>[]>`
      SELECT alert FROM (${stockLevels(membership)}) p WHERE id = ${productId}::uuid`;
    return level?.alert ?? null;
  }

  async summary(
    membership: ActiveMembership,
    locationId?: string,
  ): Promise<Omit<StockSummary, 'value'> & { value: string }> {
    const [counts] = await this.prisma.$queryRaw<[Counts]>`
      SELECT
        (COUNT(*) FILTER (WHERE status = 'ACTIVE'))::int AS "productCount",
        (COUNT(*) FILTER (WHERE alert = 'LOW'))::int AS "lowCount",
        (COUNT(*) FILTER (WHERE alert = 'OUT'))::int AS "outCount",
        COALESCE(SUM(value), 0) AS value
      FROM (${stockLevels(membership, locationId)}) p`;
    return { ...counts, value: counts.value.toFixed(2) };
  }
}
