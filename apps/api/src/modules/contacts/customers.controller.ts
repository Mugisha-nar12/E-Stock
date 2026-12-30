import {
  contactInputSchema,
  contactQuerySchema,
  type Contact,
  type ContactInput,
  type ContactQuery,
  type Page,
} from '@e-stock/contracts';
import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { CurrentMembership, CurrentSession, RequirePermission } from '../auth/access.decorators.js';
import type { ActiveMembership, ActiveSession } from '../auth/sessions.service.js';
import { ContactsService } from './contacts.service.js';

@Controller('customers')
export class CustomersController {
  constructor(private readonly contacts: ContactsService) {}

  @Get()
  @RequirePermission('sales.record')
  list(
    @CurrentMembership() { companyId }: ActiveMembership,
    @Query({ schema: contactQuerySchema }) query: ContactQuery,
  ): Promise<Page<Contact>> {
    return this.contacts.list('customer', companyId, query);
  }

  @Post()
  @RequirePermission('sales.record')
  create(
    @CurrentMembership() { companyId }: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Body({ schema: contactInputSchema }) input: ContactInput,
  ): Promise<Contact> {
    return this.contacts.create('customer', companyId, user.id, input);
  }

  @Put(':id')
  @RequirePermission('sales.manage')
  update(
    @CurrentMembership() { companyId }: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Param('id', ParseUUIDPipe) customerId: string,
    @Body({ schema: contactInputSchema }) input: ContactInput,
  ): Promise<Contact> {
    return this.contacts.update('customer', companyId, user.id, customerId, input);
  }
}
