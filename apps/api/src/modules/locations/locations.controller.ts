import { locationInputSchema, type Location, type LocationInput } from '@e-stock/contracts';
import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { CurrentMembership, CurrentSession, RequirePermission } from '../auth/access.decorators.js';
import type { ActiveMembership, ActiveSession } from '../auth/sessions.service.js';
import { LocationsService } from './locations.service.js';

@Controller('locations')
export class LocationsController {
  constructor(private readonly locations: LocationsService) {}

  @Get()
  @RequirePermission('locations.view')
  list(@CurrentMembership() membership: ActiveMembership): Promise<Location[]> {
    return this.locations.list(membership);
  }

  @Post()
  @RequirePermission('locations.manage')
  create(
    @CurrentMembership() { companyId }: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Body({ schema: locationInputSchema }) input: LocationInput,
  ): Promise<Location> {
    return this.locations.create(companyId, user.id, input);
  }

  @Put(':id')
  @RequirePermission('locations.manage')
  update(
    @CurrentMembership() { companyId }: ActiveMembership,
    @CurrentSession() { user }: ActiveSession,
    @Param('id', ParseUUIDPipe) locationId: string,
    @Body({ schema: locationInputSchema }) input: LocationInput,
  ): Promise<Location> {
    return this.locations.update(companyId, user.id, locationId, input);
  }
}
