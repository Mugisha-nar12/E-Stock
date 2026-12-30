import {
  REPORT_ROW_LIMIT,
  type MovementReport,
  type MovementReportQuery,
  type StockReport,
  type StockReportQuery,
} from '@e-stock/contracts';
import { Injectable } from '@nestjs/common';
import { endOfDay, startOfDay } from '../../common/days.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { ActiveMembership } from '../auth/sessions.service.js';
import { visibleLocationIds } from '../locations/location-access.js';
import { matchesProductSql } from '../products/product-search.js';
import { StockLevels } from '../stock/stock-levels.js';

interface MovementRecord {
  id: string;
  name: string;
  sku: string;
  unit: string;
  opening: Prisma.Decimal;
  received: Prisma.Decimal;
  left: Prisma.Decimal;
  closing: Prisma.Decimal;
  rowCount: number;
}

@Injectable()
export class StockReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly levels: StockLevels,
  ) {}

  async stock(membership: ActiveMembership, query: StockReportQuery): Promise<StockReport> {
    const levels = await this.levels.list(membership, query, { limit: REPORT_ROW_LIMIT });
    return {
      rows: levels.map(({ id, name, sku, unit, category, alert, ...level }) => ({
        product: { id, name, sku, unit },
        category,
        quantity: level.quantity.toFixed(),
        minimumStock: level.minimumStock.toFixed(),
        alert,
        purchasePrice: level.purchasePrice.toFixed(),
        value: level.value.toFixed(2),
      })),
      rowCount: levels[0]?.matchCount ?? 0,
      totalValue: levels[0]?.matchValue.toFixed(2) ?? '0.00',
    };
  }

  /** Adds up the ledger itself. Leaves out products that had no stock and no movement. */
  async movements(
    membership: ActiveMembership,
    { from, to, search, categoryId, locationId }: MovementReportQuery,
  ): Promise<MovementReport> {
    const { companyId } = membership;
    const { timeZone } = await this.prisma.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { timeZone: true },
    });
    const start = startOfDay(from, timeZone);
    const records = await this.prisma.$queryRaw<MovementRecord[]>`
      SELECT totals.*, COUNT(*) OVER ()::int AS "rowCount"
      FROM (
        SELECT p.id, p.name, p.sku, p.unit,
          COALESCE(SUM(m.quantity_change) FILTER (WHERE m.posted_at < ${start}), 0) AS opening,
          COALESCE(SUM(m.quantity_change)
            FILTER (WHERE m.posted_at >= ${start} AND m.quantity_change > 0), 0) AS received,
          COALESCE(-SUM(m.quantity_change)
            FILTER (WHERE m.posted_at >= ${start} AND m.quantity_change < 0), 0) AS "left",
          SUM(m.quantity_change) AS closing
        FROM stock_movements m
        JOIN products p ON p.id = m.product_id AND p.company_id = m.company_id
        WHERE m.company_id = ${companyId}::uuid
          AND m.posted_at < ${endOfDay(to, timeZone)}
          AND m.location_id IN (${visibleLocationIds(membership, locationId)})
          AND ${matchesProductSql({ search, categoryId })}
        GROUP BY p.id
      ) totals
      WHERE opening <> 0 OR received <> 0 OR "left" <> 0
      ORDER BY name, id
      LIMIT ${REPORT_ROW_LIMIT}`;
    return {
      rows: records.map(({ id, name, sku, unit, opening, received, left, closing }) => ({
        product: { id, name, sku, unit },
        opening: opening.toFixed(),
        received: received.toFixed(),
        left: left.toFixed(),
        closing: closing.toFixed(),
      })),
      rowCount: records[0]?.rowCount ?? 0,
    };
  }
}
