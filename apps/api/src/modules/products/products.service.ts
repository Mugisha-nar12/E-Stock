import {
  PAGE_SIZE,
  roleHasPermission,
  type Page,
  type Product,
  type ProductInput,
  type ProductQuery,
} from '@e-stock/contracts';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { AppException } from '../../common/app.exception.js';
import { escapeSearch, isForeignKeyViolation, isUniqueViolation } from '../../database/errors.js';
import { PrismaService } from '../../database/prisma.service.js';
import type { Prisma, Product as ProductRow } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { describeChanges } from '../audit/changes.js';
import type { ActiveMembership } from '../auth/sessions.service.js';

const withCategory = {
  category: { select: { id: true, name: true } },
} satisfies Prisma.ProductInclude;

type ProductRecord = Prisma.ProductGetPayload<{ include: typeof withCategory }>;

/** Leaves out the purchase price for roles that may not see it. */
function toProduct(record: ProductRecord, { role }: ActiveMembership): Product {
  return {
    id: record.id,
    name: record.name,
    sku: record.sku,
    barcode: record.barcode,
    category: record.category,
    description: record.description,
    unit: record.unit,
    purchasePrice: roleHasPermission(role, 'products.viewCost')
      ? record.purchasePrice.toFixed()
      : null,
    sellingPrice: record.sellingPrice.toFixed(),
    minimumStock: record.minimumStock.toFixed(),
    status: record.status,
  };
}

function toAuditValues(record: ProductRow) {
  return {
    name: record.name,
    sku: record.sku,
    barcode: record.barcode,
    categoryId: record.categoryId,
    description: record.description,
    unit: record.unit,
    purchasePrice: record.purchasePrice.toFixed(),
    sellingPrice: record.sellingPrice.toFixed(),
    minimumStock: record.minimumStock.toFixed(),
    status: record.status,
  };
}

function notFound(): NotFoundException {
  return new NotFoundException('This product is not in your company.');
}

function toConflict(error: unknown): unknown {
  if (isUniqueViolation(error, 'products_company_id_sku_key')) {
    return new AppException(
      'SKU_TAKEN',
      HttpStatus.CONFLICT,
      'Another product already uses this SKU.',
    );
  }
  if (isUniqueViolation(error, 'products_company_id_barcode_key')) {
    return new AppException(
      'BARCODE_TAKEN',
      HttpStatus.CONFLICT,
      'Another product already uses this barcode.',
    );
  }
  if (isForeignKeyViolation(error)) {
    return new NotFoundException('This category is not in your company.');
  }
  return error;
}

function matching(companyId: string, query: ProductQuery): Prisma.ProductWhereInput {
  const contains = { contains: escapeSearch(query.search), mode: 'insensitive' } as const;
  return {
    companyId,
    status: query.status,
    ...(query.categoryId && { categoryId: query.categoryId }),
    ...(query.search && { OR: [{ name: contains }, { sku: contains }, { barcode: contains }] }),
  };
}

@Injectable()
export class ProductsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(membership: ActiveMembership, query: ProductQuery): Promise<Page<Product>> {
    const where = matching(membership.companyId, query);
    const [products, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        include: withCategory,
        // The ID keeps the order the same on every page when names are equal.
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: (query.page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      this.prisma.product.count({ where }),
    ]);
    return { items: products.map((product) => toProduct(product, membership)), total };
  }

  async get(membership: ActiveMembership, productId: string): Promise<Product> {
    const product = await this.prisma.product.findUnique({
      where: { id: productId, companyId: membership.companyId },
      include: withCategory,
    });
    if (!product) {
      throw notFound();
    }
    return toProduct(product, membership);
  }

  async create(
    membership: ActiveMembership,
    actorUserId: string,
    input: ProductInput,
  ): Promise<Product> {
    const { companyId } = membership;
    try {
      return await this.prisma.$transaction(async (transaction) => {
        const product = await transaction.product.create({
          data: { ...input, companyId },
          include: withCategory,
        });
        await this.audit.record(transaction, {
          action: 'product.created',
          actorUserId,
          companyId,
          entityType: 'product',
          entityId: product.id,
          metadata: toAuditValues(product),
        });
        return toProduct(product, membership);
      });
    } catch (error) {
      throw toConflict(error);
    }
  }

  async update(
    membership: ActiveMembership,
    actorUserId: string,
    productId: string,
    input: ProductInput,
  ): Promise<Product> {
    const { companyId } = membership;
    try {
      return await this.prisma.$transaction(async (transaction) => {
        const where = { id: productId, companyId };
        const current = await transaction.product.findUnique({ where });
        if (!current) {
          throw notFound();
        }
        const product = await transaction.product.update({
          where,
          data: input,
          include: withCategory,
        });
        await this.audit.record(transaction, {
          action: 'product.updated',
          actorUserId,
          companyId,
          entityType: 'product',
          entityId: productId,
          metadata: describeChanges(toAuditValues(current), toAuditValues(product)),
        });
        return toProduct(product, membership);
      });
    } catch (error) {
      throw toConflict(error);
    }
  }
}
