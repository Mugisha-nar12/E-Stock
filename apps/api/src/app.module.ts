import { Module, type DynamicModule } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { createLoggerOptions } from './common/logger.options.js';
import { EnvModule } from './config/env.module.js';
import type { Env } from './config/env.js';
import { DatabaseModule } from './database/database.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { CompaniesModule } from './modules/companies/companies.module.js';
import { ContactsModule } from './modules/contacts/contacts.module.js';
import { LocationsModule } from './modules/locations/locations.module.js';
import { ProductsModule } from './modules/products/products.module.js';
import { ReportsModule } from './modules/reports/reports.module.js';
import { StockModule } from './modules/stock/stock.module.js';
import { TradesModule } from './modules/trades/trades.module.js';
import { TransfersModule } from './modules/transfers/transfers.module.js';
import { SetupModule } from './modules/setup/setup.module.js';
import { HealthModule } from './modules/health/health.module.js';

@Module({})
export class AppModule {
  static register(env: Env): DynamicModule {
    return {
      module: AppModule,
      imports: [
        EnvModule.register(env),
        LoggerModule.forRoot(createLoggerOptions(env)),
        DatabaseModule,
        AuthModule,
        CompaniesModule,
        LocationsModule,
        ProductsModule,
        StockModule,
        TransfersModule,
        ContactsModule,
        TradesModule,
        ReportsModule,
        SetupModule,
        HealthModule,
      ],
    };
  }
}
