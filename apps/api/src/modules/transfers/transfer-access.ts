import type { Database } from '../../database/prisma.service.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { ActiveMembership } from '../auth/sessions.service.js';
import { visibleLocations } from '../locations/location-access.js';
import type { TransferParty } from './transfer-actions.js';

/** Limits a query to transfers that leave or reach a location where this person works. */
export function visibleTransfers(
  membership: ActiveMembership,
  locationId?: string,
): Prisma.StockTransferWhereInput {
  const { companyId } = membership;
  const location = visibleLocations(membership);
  return {
    companyId,
    OR: [{ fromLocation: location }, { toLocation: location }],
    ...(locationId && {
      AND: { OR: [{ fromLocationId: locationId }, { toLocationId: locationId }] },
    }),
  };
}

interface TransferEnds {
  fromLocationId: string;
  toLocationId: string;
  requestedById: string;
}

export async function describeParty(
  database: Database,
  membership: ActiveMembership,
  { fromLocationId, toLocationId, requestedById }: TransferEnds,
): Promise<TransferParty> {
  const ends = await database.stockLocation.findMany({
    where: { ...visibleLocations(membership), id: { in: [fromLocationId, toLocationId] } },
    select: { id: true },
  });
  const worksAt = (locationId: string) => ends.some(({ id }) => id === locationId);
  return {
    role: membership.role,
    worksAtSource: worksAt(fromLocationId),
    worksAtDestination: worksAt(toLocationId),
    isRequester: membership.id === requestedById,
  };
}
