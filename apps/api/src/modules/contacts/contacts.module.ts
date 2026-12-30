import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module.js';
import { ContactsService } from './contacts.service.js';
import { CustomersController } from './customers.controller.js';
import { SuppliersController } from './suppliers.controller.js';

@Module({
  imports: [AuditModule],
  controllers: [CustomersController, SuppliersController],
  providers: [ContactsService],
})
export class ContactsModule {}
