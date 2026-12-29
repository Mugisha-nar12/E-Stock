import { roleSeesAllLocations } from '@e-stock/contracts';
import type { Prisma } from '../../generated/prisma/client.js';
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
