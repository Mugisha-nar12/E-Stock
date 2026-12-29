import {
  productInputSchema,
  productQuerySchema,
  type Page,
  type Product,
  type ProductInput,
  type ProductQuery,
} from '@e-stock/contracts';
import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import { CurrentMembership, CurrentSession, RequirePermission } from '../auth/access.decorators.js';
import type { ActiveMembership, ActiveSession } from '../auth/sessions.service.js';
import { ProductsService } from './products.service.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @RequirePermission('products.view')
  list(
    @CurrentMembership() membership: ActiveMembership,
    @Query({ schema: productQuerySchema }) query: ProductQuery,
  ): Promise<Page<Product>> {
    return this.products.list(membership, query);
  }

  @Get(':id')
  @RequirePermission('products.view')
  get(
    @CurrentMembership() membership: ActiveMembership,
    @Param('id', ParseUUIDPipe) productId: string,
  ): Promise<Product> {
    return this.products.get(membership, productId);
  }

  @Post()
  @RequirePermission('products.manage')
  create(
    @CurrentMembership() membership: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Body({ schema: productInputSchema }) input: ProductInput,
  ): Promise<Product> {
    return this.products.create(membership, user.id, input);
  }

  @Put(':id')
  @RequirePermission('products.manage')
  update(
    @CurrentMembership() membership: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Param('id', ParseUUIDPipe) productId: string,
    @Body({ schema: productInputSchema }) input: ProductInput,
  ): Promise<Product> {
    return this.products.update(membership, user.id, productId, input);
  }
}
