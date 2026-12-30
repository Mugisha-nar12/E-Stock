import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { StockModule } from '../stock/stock.module.js';
import { TransferStepsService } from './transfer-steps.service.js';
import { TransfersController } from './transfers.controller.js';
import { TransfersService } from './transfers.service.js';

@Module({
  imports: [AuditModule, StockModule],
  controllers: [TransfersController],
  providers: [TransferStepsService, TransfersService],
})
export class TransfersModule {}
