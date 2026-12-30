import {
  activityActionSchema,
  PAGE_SIZE,
  type Activity,
  type ActivityQuery,
  type Page,
} from '@e-stock/contracts';
import { Injectable } from '@nestjs/common';
import { purchaseReference, saleReference, transferReference } from '../../common/references.js';
import { PrismaService } from '../../database/prisma.service.js';

/** Reads the audit log of one company. */
@Injectable()
export class ActivityService {
  constructor(private readonly prisma: PrismaService) {}

  async list(companyId: string, { page }: ActivityQuery): Promise<Page<Activity>> {
    const where = { companyId };
    const [records, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where,
        include: { actor: { select: { fullName: true } } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    const names = await this.findNames(
      companyId,
      records.map(({ entityId }) => entityId),
    );
    return {
      items: records.map((record) => ({
        id: record.id,
        action: activityActionSchema.parse(record.action),
        actorName: record.actor.fullName,
        subject: names.get(record.entityId) ?? readName(record.metadata),
        createdAt: record.createdAt.toISOString(),
      })),
      total,
    };
  }

  /** The current names of the records. IDs are unique across tables, so one map holds them all. */
  private async findNames(companyId: string, ids: string[]): Promise<Map<string, string>> {
    const where = { companyId, id: { in: ids } };
    const named = { where, select: { id: true, name: true } } as const;
    const numbered = { where, select: { id: true, number: true } } as const;
    const [
      companies,
      locations,
      categories,
      products,
      suppliers,
      customers,
      invitations,
      members,
      entries,
      transfers,
      purchases,
      sales,
    ] = await Promise.all([
      this.prisma.company.findMany({
        where: { id: companyId },
        select: { id: true, name: true },
      }),
      this.prisma.stockLocation.findMany(named),
      this.prisma.category.findMany(named),
      this.prisma.product.findMany(named),
      this.prisma.supplier.findMany(named),
      this.prisma.customer.findMany(named),
      this.prisma.invitation.findMany({ where, select: { id: true, email: true } }),
      this.prisma.companyMembership.findMany({
        where,
        select: { id: true, user: { select: { fullName: true } } },
      }),
      this.prisma.stockTransaction.findMany({
        where,
        select: { id: true, movements: { select: { product: { select: { name: true } } } } },
      }),
      this.prisma.stockTransfer.findMany(numbered),
      this.prisma.purchase.findMany(numbered),
      this.prisma.sale.findMany(numbered),
    ]);
    return new Map([
      ...[...companies, ...locations, ...categories, ...products, ...suppliers, ...customers].map(
        ({ id, name }) => [id, name] as const,
      ),
      ...invitations.map(({ id, email }) => [id, email] as const),
      ...members.map(({ id, user }) => [id, user.fullName] as const),
      ...entries.map(
        ({ id, movements }) =>
          [id, movements.map(({ product }) => product.name).join(', ')] as const,
      ),
      ...transfers.map(({ id, number }) => [id, transferReference(number)] as const),
      ...purchases.map(({ id, number }) => [id, purchaseReference(number)] as const),
      ...sales.map(({ id, number }) => [id, saleReference(number)] as const),
    ]);
  }
}

/** A deleted category keeps its name in the audit record. */
function readName(metadata: unknown): string | null {
  const isNamed = typeof metadata === 'object' && metadata !== null && 'name' in metadata;
  return isNamed && typeof metadata.name === 'string' ? metadata.name : null;
}
