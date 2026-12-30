import type { Location, LocationInput } from '@e-stock/contracts';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { AppException } from '../../common/app.exception.js';
import { isForeignKeyViolation, isUniqueViolation } from '../../database/errors.js';
import { PrismaService, type Database } from '../../database/prisma.service.js';
import type { Prisma, TransferStatus } from '../../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { describeChanges } from '../audit/changes.js';
import type { ActiveMembership } from '../auth/sessions.service.js';
import { visibleLocations } from './location-access.js';

const OPEN_TRANSFER_STATUSES: TransferStatus[] = ['PENDING_APPROVAL', 'APPROVED', 'IN_TRANSIT'];

const withManager = {
  manager: { include: { user: true } },
} satisfies Prisma.StockLocationInclude;

type LocationRecord = Prisma.StockLocationGetPayload<{ include: typeof withManager }>;

function toLocation({ manager, ...record }: LocationRecord): Location {
  return {
    id: record.id,
    name: record.name,
    code: record.code,
    type: record.type,
    address: record.address,
    manager: manager && { membershipId: manager.id, fullName: manager.user.fullName },
    status: record.status,
  };
}

function toConflict(error: unknown): unknown {
  if (isUniqueViolation(error)) {
    return new AppException(
      'LOCATION_CODE_TAKEN',
      HttpStatus.CONFLICT,
      'Another location already uses this code.',
    );
  }
  if (isForeignKeyViolation(error)) {
    return new NotFoundException('The person in charge is not in your company.');
  }
  return error;
}

@Injectable()
export class LocationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(membership: ActiveMembership): Promise<Location[]> {
    const locations = await this.prisma.stockLocation.findMany({
      where: visibleLocations(membership),
      include: withManager,
      orderBy: [{ status: 'asc' }, { name: 'asc' }, { id: 'asc' }],
    });
    return locations.map(toLocation);
  }

  async create(companyId: string, actorUserId: string, input: LocationInput): Promise<Location> {
    try {
      return await this.prisma.$transaction(async (transaction) => {
        const location = await transaction.stockLocation.create({
          data: { ...input, companyId },
          include: withManager,
        });
        await this.audit.record(transaction, {
          action: 'location.created',
          actorUserId,
          companyId,
          entityType: 'location',
          entityId: location.id,
          metadata: input,
        });
        return toLocation(location);
      });
    } catch (error) {
      throw toConflict(error);
    }
  }

  /** Skips codes that the company already uses. Returns how many locations are new. */
  async createMissing(
    transaction: Database,
    companyId: string,
    actorUserId: string,
    inputs: Pick<LocationInput, 'name' | 'code' | 'type'>[],
  ): Promise<number> {
    const created = await transaction.stockLocation.createManyAndReturn({
      data: inputs.map(({ name, code, type }) => ({ name, code, type, companyId })),
      skipDuplicates: true,
    });
    for (const { id, name, code, type } of created) {
      await this.audit.record(transaction, {
        action: 'location.created',
        actorUserId,
        companyId,
        entityType: 'location',
        entityId: id,
        metadata: { name, code, type },
      });
    }
    return created.length;
  }

  async update(
    companyId: string,
    actorUserId: string,
    locationId: string,
    input: LocationInput,
  ): Promise<Location> {
    try {
      return await this.prisma.$transaction(async (transaction) => {
        const where = { id: locationId, companyId };
        const current = await transaction.stockLocation.findUnique({ where });
        if (!current) {
          throw new NotFoundException('This location is not in your company.');
        }
        if (input.status === 'INACTIVE') {
          await this.requireUnused(transaction, companyId, locationId);
        }
        const location = await transaction.stockLocation.update({
          where,
          data: input,
          include: withManager,
        });
        await this.audit.record(transaction, {
          action: 'location.updated',
          actorUserId,
          companyId,
          entityType: 'location',
          entityId: locationId,
          metadata: describeChanges(
            {
              name: current.name,
              code: current.code,
              type: current.type,
              address: current.address,
              managerMembershipId: current.managerMembershipId,
              status: current.status,
            },
            input,
          ),
        });
        return toLocation(location);
      });
    } catch (error) {
      throw toConflict(error);
    }
  }

  /** Stock entries and new transfers lock the location too, so none can arrive between this check and the change. */
  private async requireUnused(
    transaction: Database,
    companyId: string,
    locationId: string,
  ): Promise<void> {
    await transaction.$queryRaw`
      SELECT id FROM stock_locations
      WHERE id = ${locationId}::uuid AND company_id = ${companyId}::uuid
      FOR UPDATE`;
    const remaining = await transaction.stockBalance.count({
      where: { companyId, locationId, quantity: { gt: 0 } },
    });
    if (remaining > 0) {
      throw new AppException(
        'LOCATION_NOT_EMPTY',
        HttpStatus.CONFLICT,
        'This location still has stock.',
      );
    }
    const openTransfers = await transaction.stockTransfer.count({
      where: {
        companyId,
        status: { in: OPEN_TRANSFER_STATUSES },
        OR: [{ fromLocationId: locationId }, { toLocationId: locationId }],
      },
    });
    if (openTransfers > 0) {
      throw new AppException(
        'LOCATION_HAS_TRANSFERS',
        HttpStatus.CONFLICT,
        'This location still has open transfers.',
      );
    }
  }
}
