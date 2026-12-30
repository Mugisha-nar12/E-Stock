import {
  stockCorrectionSchema,
  stockEntrySchema,
  stockMovementQuerySchema,
  stockQuerySchema,
  stockReversalSchema,
  stockSummaryQuerySchema,
  type Page,
  type StockCorrection,
  type StockEntry,
  type StockItem,
  type StockMovement,
  type StockMovementQuery,
  type StockQuery,
  type StockReversal,
  type StockSummary,
  type StockSummaryQuery,
  type StockTransaction,
} from '@e-stock/contracts';
import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { CurrentMembership, CurrentSession, RequirePermission } from '../auth/access.decorators.js';
import type { ActiveMembership, ActiveSession } from '../auth/sessions.service.js';
import { StockEntriesService } from './stock-entries.service.js';
import { StockService } from './stock.service.js';

@Controller('stock')
export class StockController {
  constructor(
    private readonly stock: StockService,
    private readonly entries: StockEntriesService,
  ) {}

  @Get('products')
  @RequirePermission('stock.view')
  list(
    @CurrentMembership() membership: ActiveMembership,
    @Query({ schema: stockQuerySchema }) query: StockQuery,
  ): Promise<Page<StockItem>> {
    return this.stock.list(membership, query);
  }

  @Get('summary')
  @RequirePermission('stock.view')
  summary(
    @CurrentMembership() membership: ActiveMembership,
    @Query({ schema: stockSummaryQuerySchema }) { locationId }: StockSummaryQuery,
  ): Promise<StockSummary> {
    return this.stock.summary(membership, locationId);
  }

  @Get('products/:productId')
  @RequirePermission('stock.view')
  get(
    @CurrentMembership() membership: ActiveMembership,
    @Param('productId', ParseUUIDPipe) productId: string,
  ): Promise<StockItem> {
    return this.stock.get(membership, productId);
  }

  @Get('movements')
  @RequirePermission('stock.view')
  movements(
    @CurrentMembership() membership: ActiveMembership,
    @Query({ schema: stockMovementQuerySchema }) query: StockMovementQuery,
  ): Promise<Page<StockMovement>> {
    return this.stock.movements(membership, query);
  }

  @Post('entries')
  @RequirePermission('stock.record')
  record(
    @CurrentMembership() membership: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Body({ schema: stockEntrySchema }) entry: StockEntry,
  ): Promise<StockTransaction> {
    return this.entries.record(membership, user.id, entry);
  }

  @Post('corrections')
  @RequirePermission('stock.correct')
  correct(
    @CurrentMembership() membership: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Body({ schema: stockCorrectionSchema }) correction: StockCorrection,
  ): Promise<StockTransaction> {
    return this.entries.record(membership, user.id, correction);
  }

  @Post('transactions/:id/reversal')
  @RequirePermission('stock.correct')
  reverse(
    @CurrentMembership() membership: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Param('id', ParseUUIDPipe) transactionId: string,
    @Body({ schema: stockReversalSchema }) reversal: StockReversal,
  ): Promise<StockTransaction> {
    return this.entries.reverse(membership, user.id, transactionId, reversal);
  }
}
