import { Module } from '@nestjs/common';
import { LocationsModule } from '../locations/locations.module.js';
import { ProductsModule } from '../products/products.module.js';
import { BusinessAdvisor } from './business-advisor.js';
import { SetupController } from './setup.controller.js';
import { SetupService } from './setup.service.js';

@Module({
  imports: [LocationsModule, ProductsModule],
  controllers: [SetupController],
  providers: [SetupService, BusinessAdvisor],
})
export class SetupModule {}
