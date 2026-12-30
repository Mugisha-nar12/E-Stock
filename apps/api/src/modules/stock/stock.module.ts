import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { StockEntriesService } from './stock-entries.service.js';
import { StockLedger } from './stock-ledger.js';
import { StockController } from './stock.controller.js';
import { StockService } from './stock.service.js';

@Module({
  imports: [AuditModule],
  controllers: [StockController],
  providers: [StockEntriesService, StockLedger, StockService],
  exports: [StockLedger],
})
export class StockModule {}
