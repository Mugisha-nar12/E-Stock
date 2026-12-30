import { roleSeesAllLocations } from '@e-stock/contracts';
import { Prisma } from '../../generated/prisma/client.js';
import type { ActiveMembership } from '../auth/sessions.service.js';

/** Limits a query to the locations that this person may see. Use it wherever locations are read. */
export function visibleLocations({
  id,
  companyId,
  role,
}: ActiveMembership): Prisma.StockLocationWhereInput {
  return roleSeesAllLocations(role)
    ? { companyId }
    : { companyId, memberships: { some: { membershipId: id } } };
}

/** The same rule as a list of IDs for SQL, such as `location_id IN (...)`. */
export function visibleLocationIds(
  { id, companyId, role }: ActiveMembership,
  locationId?: string,
): Prisma.Sql {
  const isAssigned = Prisma.sql`EXISTS (
    SELECT 1 FROM membership_locations assigned
    WHERE assigned.location_id = shown.id AND assigned.membership_id = ${id}::uuid)`;
  return Prisma.sql`
    SELECT shown.id FROM stock_locations shown
    WHERE shown.company_id = ${companyId}::uuid
      AND ${roleSeesAllLocations(role) ? Prisma.sql`TRUE` : isAssigned}
      AND ${locationId ? Prisma.sql`shown.id = ${locationId}::uuid` : Prisma.sql`TRUE`}`;
}
