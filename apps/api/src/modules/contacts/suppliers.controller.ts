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

@Controller('suppliers')
export class SuppliersController {
  constructor(private readonly contacts: ContactsService) {}

  @Get()
  @RequirePermission('purchases.manage')
  list(
    @CurrentMembership() { companyId }: ActiveMembership,
    @Query({ schema: contactQuerySchema }) query: ContactQuery,
  ): Promise<Page<Contact>> {
    return this.contacts.list('supplier', companyId, query);
  }

  @Post()
  @RequirePermission('purchases.manage')
  create(
    @CurrentMembership() { companyId }: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Body({ schema: contactInputSchema }) input: ContactInput,
  ): Promise<Contact> {
    return this.contacts.create('supplier', companyId, user.id, input);
  }

  @Put(':id')
  @RequirePermission('purchases.manage')
  update(
    @CurrentMembership() { companyId }: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Param('id', ParseUUIDPipe) supplierId: string,
    @Body({ schema: contactInputSchema }) input: ContactInput,
  ): Promise<Contact> {
    return this.contacts.update('supplier', companyId, user.id, supplierId, input);
  }
}
