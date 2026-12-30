import {
  PAGE_SIZE,
  type Contact,
  type ContactInput,
  type ContactQuery,
  type Page,
} from '@e-stock/contracts';
import { Injectable, NotFoundException } from '@nestjs/common';
import { escapeSearch } from '../../database/errors.js';
import { PrismaService, type Database } from '../../database/prisma.service.js';
import type { Customer, Prisma, Supplier } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { describeChanges } from '../audit/changes.js';

export type ContactKind = 'supplier' | 'customer';
type ContactRecord = Supplier | Customer;
type ContactWhere = Prisma.SupplierWhereInput & Prisma.CustomerWhereInput;

/** What both tables can do. Their columns are the same. */
interface ContactTable {
  findMany(args: {
    where: ContactWhere;
    orderBy: ({ name: 'asc' } | { id: 'asc' })[];
    skip: number;
    take: number;
  }): Promise<ContactRecord[]>;
  count(args: { where: ContactWhere }): Promise<number>;
  findUnique(args: { where: { id: string; companyId: string } }): Promise<ContactRecord | null>;
  create(args: { data: ContactInput & { companyId: string } }): Promise<ContactRecord>;
  update(args: {
    where: { id: string; companyId: string };
    data: ContactInput;
  }): Promise<ContactRecord>;
}

function table(database: Database, kind: ContactKind): ContactTable {
  return kind === 'supplier' ? database.supplier : database.customer;
}

function toInput({ name, phone, email, address, status }: ContactRecord): ContactInput {
  return { name, phone, email, address, status };
}

function toContact(record: ContactRecord): Contact {
  return { id: record.id, ...toInput(record) };
}

function matching(companyId: string, { search, status }: ContactQuery): ContactWhere {
  const contains = { contains: escapeSearch(search), mode: 'insensitive' } as const;
  return {
    companyId,
    status,
    ...(search && { OR: [{ name: contains }, { phone: contains }, { email: contains }] }),
  };
}

/** Suppliers and customers. They are taken out of use, but never deleted. */
@Injectable()
export class ContactsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(kind: ContactKind, companyId: string, query: ContactQuery): Promise<Page<Contact>> {
    const contacts = table(this.prisma, kind);
    const where = matching(companyId, query);
    const [records, total] = await Promise.all([
      contacts.findMany({
        where,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip: (query.page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
      }),
      contacts.count({ where }),
    ]);
    return { items: records.map(toContact), total };
  }

  create(
    kind: ContactKind,
    companyId: string,
    actorUserId: string,
    input: ContactInput,
  ): Promise<Contact> {
    return this.prisma.$transaction(async (database) => {
      const record = await table(database, kind).create({ data: { ...input, companyId } });
      await this.audit.record(database, {
        action: `${kind}.created`,
        actorUserId,
        companyId,
        entityType: kind,
        entityId: record.id,
        metadata: input,
      });
      return toContact(record);
    });
  }

  update(
    kind: ContactKind,
    companyId: string,
    actorUserId: string,
    contactId: string,
    input: ContactInput,
  ): Promise<Contact> {
    return this.prisma.$transaction(async (database) => {
      const contacts = table(database, kind);
      const where = { id: contactId, companyId };
      const current = await contacts.findUnique({ where });
      if (!current) {
        throw new NotFoundException(`This ${kind} is not in your company.`);
      }
      const record = await contacts.update({ where, data: input });
      await this.audit.record(database, {
        action: `${kind}.updated`,
        actorUserId,
        companyId,
        entityType: kind,
        entityId: contactId,
        metadata: describeChanges(toInput(current), toInput(record)),
      });
      return toContact(record);
    });
  }
}
