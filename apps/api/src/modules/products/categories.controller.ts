import { categoryInputSchema, type Category, type CategoryInput } from '@e-stock/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
} from '@nestjs/common';
import { CurrentMembership, CurrentSession, RequirePermission } from '../auth/access.decorators.js';
import type { ActiveMembership, ActiveSession } from '../auth/sessions.service.js';
import { CategoriesService } from './categories.service.js';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  @RequirePermission('products.view')
  list(@CurrentMembership() { companyId }: ActiveMembership): Promise<Category[]> {
    return this.categories.list(companyId);
  }

  @Post()
  @RequirePermission('products.manage')
  create(
    @CurrentMembership() { companyId }: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Body({ schema: categoryInputSchema }) input: CategoryInput,
  ): Promise<Category> {
    return this.categories.create(companyId, user.id, input);
  }

  @Put(':id')
  @RequirePermission('products.manage')
  update(
    @CurrentMembership() { companyId }: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Param('id', ParseUUIDPipe) categoryId: string,
    @Body({ schema: categoryInputSchema }) input: CategoryInput,
  ): Promise<Category> {
    return this.categories.update(companyId, user.id, categoryId, input);
  }

  @Delete(':id')
  @RequirePermission('products.manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  async delete(
    @CurrentMembership() { companyId }: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Param('id', ParseUUIDPipe) categoryId: string,
  ): Promise<void> {
    await this.categories.delete(companyId, user.id, categoryId);
  }
}
