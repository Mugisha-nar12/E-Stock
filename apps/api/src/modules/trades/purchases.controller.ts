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
import { PurchasesService } from './purchases.service.js';

@Controller('purchases')
export class PurchasesController {
  constructor(private readonly purchases: PurchasesService) {}

  @Get()
  @RequirePermission('purchases.manage')
  list(
    @CurrentMembership() membership: ActiveMembership,
    @Query({ schema: tradeQuerySchema }) query: TradeQuery,
  ): Promise<Page<Trade>> {
    return this.purchases.list(membership, query);
  }

  @Get(':id')
  @RequirePermission('purchases.manage')
  get(
    @CurrentMembership() membership: ActiveMembership,
    @Param('id', ParseUUIDPipe) purchaseId: string,
  ): Promise<TradeDetails> {
    return this.purchases.get(membership, purchaseId);
  }

  @Post()
  @RequirePermission('purchases.manage')
  async confirm(
    @CurrentMembership() membership: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Body({ schema: newTradeSchema }) purchase: NewTrade,
  ): Promise<TradeDetails> {
    const purchaseId = await this.purchases.confirm(membership, user.id, purchase);
    return this.purchases.get(membership, purchaseId);
  }

  @Post(':id/cancellation')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('purchases.manage')
  async cancel(
    @CurrentMembership() membership: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Param('id', ParseUUIDPipe) purchaseId: string,
    @Body({ schema: tradeCancellationSchema }) { reason }: TradeCancellation,
  ): Promise<TradeDetails> {
    await this.purchases.cancel(membership, user.id, purchaseId, reason);
    return this.purchases.get(membership, purchaseId);
  }
}
