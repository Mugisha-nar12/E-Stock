import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { StockModule } from '../stock/stock.module.js';
import { PurchasesController } from './purchases.controller.js';
import { PurchasesService } from './purchases.service.js';
import { SalesController } from './sales.controller.js';
import { SalesService } from './sales.service.js';

@Module({
  imports: [AuditModule, StockModule],
  controllers: [PurchasesController, SalesController],
  providers: [PurchasesService, SalesService],
})
export class TradesModule {}
