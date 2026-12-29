import type { Category, CategoryInput } from '@e-stock/contracts';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { AppException } from '../../common/app.exception.js';
import { isForeignKeyViolation, isUniqueViolation } from '../../database/errors.js';
import { PrismaService, type Database } from '../../database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { describeChanges } from '../audit/changes.js';

const withProductCount = {
  _count: { select: { products: true } },
} satisfies Prisma.CategoryInclude;

type CategoryRecord = Prisma.CategoryGetPayload<{ include: typeof withProductCount }>;

function toCategory({ id, name, description, _count }: CategoryRecord): Category {
  return { id, name, description, productCount: _count.products };
}

function notFound(): NotFoundException {
  return new NotFoundException('This category is not in your company.');
}

function toConflict(error: unknown): unknown {
  if (isUniqueViolation(error)) {
    return new AppException(
      'CATEGORY_NAME_TAKEN',
      HttpStatus.CONFLICT,
      'Another category already has this name.',
    );
  }
  if (isForeignKeyViolation(error)) {
    return new AppException(
      'CATEGORY_IN_USE',
      HttpStatus.CONFLICT,
      'This category still has products.',
    );
  }
  return error;
}

@Injectable()
export class CategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(companyId: string): Promise<Category[]> {
    const categories = await this.prisma.category.findMany({
      where: { companyId },
      include: withProductCount,
      orderBy: { name: 'asc' },
    });
    return categories.map(toCategory);
  }

  async create(companyId: string, actorUserId: string, input: CategoryInput): Promise<Category> {
    try {
      return await this.prisma.$transaction(async (transaction) => {
        const category = await transaction.category.create({
          data: { ...input, companyId },
          include: withProductCount,
        });
        await this.audit.record(transaction, {
          action: 'category.created',
          actorUserId,
          companyId,
          entityType: 'category',
          entityId: category.id,
          metadata: input,
        });
        return toCategory(category);
      });
    } catch (error) {
      throw toConflict(error);
    }
  }

  /** Skips names that the company already has. Returns how many categories are new. */
  async createMissing(
    transaction: Database,
    companyId: string,
    actorUserId: string,
    inputs: CategoryInput[],
  ): Promise<number> {
    const created = await transaction.category.createManyAndReturn({
      data: inputs.map(({ name, description }) => ({ name, description, companyId })),
      skipDuplicates: true,
    });
    for (const { id, name, description } of created) {
      await this.audit.record(transaction, {
        action: 'category.created',
        actorUserId,
        companyId,
        entityType: 'category',
        entityId: id,
        metadata: { name, description },
      });
    }
    return created.length;
  }

  async update(
    companyId: string,
    actorUserId: string,
    categoryId: string,
    input: CategoryInput,
  ): Promise<Category> {
    try {
      return await this.prisma.$transaction(async (transaction) => {
        const where = { id: categoryId, companyId };
        const current = await transaction.category.findUnique({ where });
        if (!current) {
          throw notFound();
        }
        const category = await transaction.category.update({
          where,
          data: input,
          include: withProductCount,
        });
        await this.audit.record(transaction, {
          action: 'category.updated',
          actorUserId,
          companyId,
          entityType: 'category',
          entityId: categoryId,
          metadata: describeChanges(
            { name: current.name, description: current.description },
            input,
          ),
        });
        return toCategory(category);
      });
    } catch (error) {
      throw toConflict(error);
    }
  }

  /** The database refuses to delete a category that still has products. */
  async delete(companyId: string, actorUserId: string, categoryId: string): Promise<void> {
    try {
      await this.prisma.$transaction(async (transaction) => {
        const where = { id: categoryId, companyId };
        const category = await transaction.category.findUnique({ where });
        if (!category) {
          throw notFound();
        }
        await transaction.category.delete({ where });
        await this.audit.record(transaction, {
          action: 'category.deleted',
          actorUserId,
          companyId,
          entityType: 'category',
          entityId: categoryId,
          metadata: { name: category.name },
        });
      });
    } catch (error) {
      throw toConflict(error);
    }
  }
}
