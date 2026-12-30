import {
  newTransferSchema,
  transferDispatchSchema,
  transferQuerySchema,
  transferReasonSchema,
  transferReceiptSchema,
  type NewTransfer,
  type Page,
  type Transfer,
  type TransferDetails,
  type TransferDispatch,
  type TransferLocation,
  type TransferQuery,
  type TransferReason,
  type TransferReceipt,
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
import { TransferStepsService } from './transfer-steps.service.js';
import { TransfersService } from './transfers.service.js';

@Controller('transfers')
export class TransfersController {
  constructor(
    private readonly transfers: TransfersService,
    private readonly steps: TransferStepsService,
  ) {}

  @Get()
  @RequirePermission('transfers.record')
  list(
    @CurrentMembership() membership: ActiveMembership,
    @Query({ schema: transferQuerySchema }) query: TransferQuery,
  ): Promise<Page<Transfer>> {
    return this.transfers.list(membership, query);
  }

  @Get('locations')
  @RequirePermission('transfers.record')
  locations(@CurrentMembership() membership: ActiveMembership): Promise<TransferLocation[]> {
    return this.transfers.locations(membership);
  }

  @Get(':id')
  @RequirePermission('transfers.record')
  get(
    @CurrentMembership() membership: ActiveMembership,
    @Param('id', ParseUUIDPipe) transferId: string,
  ): Promise<TransferDetails> {
    return this.transfers.get(membership, transferId);
  }

  @Post()
  @RequirePermission('transfers.record')
  async request(
    @CurrentMembership() membership: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Body({ schema: newTransferSchema }) transfer: NewTransfer,
  ): Promise<TransferDetails> {
    const transferId = await this.steps.request(membership, user.id, transfer);
    return this.transfers.get(membership, transferId);
  }

  @Post(':id/approval')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('transfers.approve')
  async approve(
    @CurrentMembership() membership: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Param('id', ParseUUIDPipe) transferId: string,
  ): Promise<TransferDetails> {
    await this.steps.decide(membership, user.id, transferId, 'APPROVE', null);
    return this.transfers.get(membership, transferId);
  }

  @Post(':id/rejection')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('transfers.approve')
  async reject(
    @CurrentMembership() membership: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Param('id', ParseUUIDPipe) transferId: string,
    @Body({ schema: transferReasonSchema }) { reason }: TransferReason,
  ): Promise<TransferDetails> {
    await this.steps.decide(membership, user.id, transferId, 'REJECT', reason);
    return this.transfers.get(membership, transferId);
  }

  @Post(':id/cancellation')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('transfers.record')
  async cancel(
    @CurrentMembership() membership: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Param('id', ParseUUIDPipe) transferId: string,
    @Body({ schema: transferReasonSchema }) { reason }: TransferReason,
  ): Promise<TransferDetails> {
    await this.steps.decide(membership, user.id, transferId, 'CANCEL', reason);
    return this.transfers.get(membership, transferId);
  }

  @Post(':id/dispatch')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('transfers.record')
  async send(
    @CurrentMembership() membership: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Param('id', ParseUUIDPipe) transferId: string,
    @Body({ schema: transferDispatchSchema }) dispatch: TransferDispatch,
  ): Promise<TransferDetails> {
    await this.steps.send(membership, user.id, transferId, dispatch);
    return this.transfers.get(membership, transferId);
  }

  @Post(':id/receipt')
  @HttpCode(HttpStatus.OK)
  @RequirePermission('transfers.record')
  async receive(
    @CurrentMembership() membership: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Param('id', ParseUUIDPipe) transferId: string,
    @Body({ schema: transferReceiptSchema }) receipt: TransferReceipt,
  ): Promise<TransferDetails> {
    await this.steps.receive(membership, user.id, transferId, receipt);
    return this.transfers.get(membership, transferId);
  }
}
