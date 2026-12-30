import {
  newTradeSchema,
  tradeCancellationSchema,
  tradeQuerySchema,
  type NewTrade,
  type Page,
  type Trade,
  type TradeCancellation,
  type TradeDetails,
  type TradeQuery,
} from '@e-stock/contracts';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentMembership, CurrentSession, RequirePermission } from '../auth/access.decorators.js';
import type { ActiveMembership, ActiveSession } from '../auth/sessions.service.js';
import { SalesService } from './sales.service.js';

@Controller('sales')
export class SalesController {
  constructor(private readonly sales: SalesService) {}

  @Get()
  @RequirePermission('sales.record')
  list(
    @CurrentMembership() membership: ActiveMembership,
    @Query({ schema: tradeQuerySchema }) query: TradeQuery,
  ): Promise<Page<Trade>> {
    return this.sales.list(membership, query);
  }

  @Get(':id')
  @RequirePermission('sales.record')
  get(
    @CurrentMembership() membership: ActiveMembership,
    @Param('id', ParseUUIDPipe) saleId: string,
  ): Promise<TradeDetails> {
    return this.sales.get(membership, saleId);
  }

  @Post()
  @RequirePermission('sales.record')
  async confirm(
    @CurrentMembership() membership: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Body({ schema: newTradeSchema }) sale: NewTrade,
  ): Promise<TradeDetails> {
    const saleId = await this.sales.confirm(membership, user.id, sale);
    return this.sales.get(membership, saleId);
  }

  @Post(':id/cancellation')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('sales.manage')
  async cancel(
    @CurrentMembership() membership: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Param('id', ParseUUIDPipe) saleId: string,
    @Body({ schema: tradeCancellationSchema }) { reason }: TradeCancellation,
  ): Promise<TradeDetails> {
    await this.sales.cancel(membership, user.id, saleId, reason);
    return this.sales.get(membership, saleId);
  }
}
