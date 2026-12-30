import { businessDay, validationMessages, type NewTrade } from '@e-stock/contracts';
import { HttpStatus, NotFoundException } from '@nestjs/common';
import { AppException } from '../../common/app.exception.js';
import { ValidationFailedException } from '../../common/validation.js';
import type { Database } from '../../database/prisma.service.js';
import type { Product, RecordStatus } from '../../generated/prisma/client.js';
import type { ActiveMembership } from '../auth/sessions.service.js';
import { visibleLocations } from '../locations/location-access.js';
import type { ItemQuantity } from '../stock/item-checks.js';

/** The first lock of every purchase and sale. The location then stays in use until it is saved. */
export async function lockLocation(
  database: Database,
  membership: ActiveMembership,
  locationId: string,
): Promise<void> {
  await database.$queryRaw`
    SELECT id FROM stock_locations
    WHERE company_id = ${membership.companyId}::uuid AND id = ${locationId}::uuid
    FOR SHARE`;
  const location = await database.stockLocation.findFirst({
    where: { ...visibleLocations(membership), id: locationId },
    select: { status: true },
  });
  if (!location) {
    throw new NotFoundException('You do not work at this location.');
  }
  if (location.status !== 'ACTIVE') {
    throw new AppException('STOCK_NOT_IN_USE', HttpStatus.CONFLICT, 'This location is not in use.');
  }
}

/**
 * Reads the products and keeps their prices the same until the purchase or sale is saved. It takes
 * the lock that a price change needs, because two purchases that share a lock would block each other.
 */
export async function lockProducts(
  database: Database,
  companyId: string,
  items: Pick<ItemQuantity, 'productId'>[],
): Promise<Map<string, Product>> {
  const ids = items.map(({ productId }) => productId);
  await database.$queryRaw`
    SELECT id FROM products
    WHERE company_id = ${companyId}::uuid AND id = ANY(${ids}::uuid[])
    ORDER BY id FOR NO KEY UPDATE`;
  const products = await database.product.findMany({ where: { companyId, id: { in: ids } } });
  if (products.length < ids.length) {
    throw new NotFoundException('A product is not in your company.');
  }
  return new Map(products.map((product) => [product.id, product]));
}

export function requireContactInUse(contact: { status: RecordStatus } | null): void {
  if (!contact) {
    throw new NotFoundException('This supplier or customer is not in your company.');
  }
  if (contact.status !== 'ACTIVE') {
    throw new ValidationFailedException([
      { path: 'contactId', message: validationMessages.notInUse },
    ]);
  }
}

/** Refuses a date that has not started yet where the company is. */
export async function requirePastDate(
  database: Database,
  companyId: string,
  { date }: Pick<NewTrade, 'date'>,
): Promise<void> {
  const { timeZone } = await database.company.findUniqueOrThrow({
    where: { id: companyId },
    select: { timeZone: true },
  });
  if (date > businessDay(timeZone)) {
    throw new ValidationFailedException([
      { path: 'date', message: validationMessages.dateInFuture },
    ]);
  }
}
