import { Module } from '@nestjs/common';
import { StockModule } from '../stock/stock.module.js';
import { ReportsController } from './reports.controller.js';
import { StockReportsService } from './stock-reports.service.js';
import { TradeReportsService } from './trade-reports.service.js';

@Module({
  imports: [StockModule],
  controllers: [ReportsController],
  providers: [StockReportsService, TradeReportsService],
})
export class ReportsModule {}
