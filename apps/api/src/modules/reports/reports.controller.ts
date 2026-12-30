import {
  movementReportQuerySchema,
  stockReportQuerySchema,
  tradeReportQuerySchema,
  type MovementReport,
  type MovementReportQuery,
  type StockReport,
  type StockReportQuery,
  type TradeProductReport,
  type TradeReport,
  type TradeReportQuery,
} from '@e-stock/contracts';
import { Controller, Get, Query } from '@nestjs/common';
import { CurrentMembership, RequirePermission } from '../auth/access.decorators.js';
import type { ActiveMembership } from '../auth/sessions.service.js';
import { StockReportsService } from './stock-reports.service.js';
import { TradeReportsService } from './trade-reports.service.js';

@Controller('reports')
export class ReportsController {
  constructor(
    private readonly stockReports: StockReportsService,
    private readonly tradeReports: TradeReportsService,
  ) {}

  @Get('stock')
  @RequirePermission('reports.view')
  stock(
    @CurrentMembership() membership: ActiveMembership,
    @Query({ schema: stockReportQuerySchema }) query: StockReportQuery,
  ): Promise<StockReport> {
    return this.stockReports.stock(membership, query);
  }

  @Get('movements')
  @RequirePermission('reports.view')
  movements(
    @CurrentMembership() membership: ActiveMembership,
    @Query({ schema: movementReportQuerySchema }) query: MovementReportQuery,
  ): Promise<MovementReport> {
    return this.stockReports.movements(membership, query);
  }

  @Get('purchases')
  @RequirePermission('reports.view')
  purchases(
    @CurrentMembership() membership: ActiveMembership,
    @Query({ schema: tradeReportQuerySchema }) query: TradeReportQuery,
  ): Promise<TradeReport> {
    return this.tradeReports.trades('purchase', membership, query);
  }

  @Get('purchases/products')
  @RequirePermission('reports.view')
  purchasedProducts(
    @CurrentMembership() membership: ActiveMembership,
    @Query({ schema: tradeReportQuerySchema }) query: TradeReportQuery,
  ): Promise<TradeProductReport> {
    return this.tradeReports.products('purchase', membership, query);
  }

  @Get('sales')
  @RequirePermission('reports.view')
  sales(
    @CurrentMembership() membership: ActiveMembership,
    @Query({ schema: tradeReportQuerySchema }) query: TradeReportQuery,
  ): Promise<TradeReport> {
    return this.tradeReports.trades('sale', membership, query);
  }

  @Get('sales/products')
  @RequirePermission('reports.view')
  soldProducts(
    @CurrentMembership() membership: ActiveMembership,
    @Query({ schema: tradeReportQuerySchema }) query: TradeReportQuery,
  ): Promise<TradeProductReport> {
    return this.tradeReports.products('sale', membership, query);
  }
}
