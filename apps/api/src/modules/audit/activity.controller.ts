import {
  activityQuerySchema,
  type Activity,
  type ActivityQuery,
  type Page,
} from '@e-stock/contracts';
import { Controller, Get, Query } from '@nestjs/common';
import { CurrentMembership, RequirePermission } from '../auth/access.decorators.js';
import type { ActiveMembership } from '../auth/sessions.service.js';
import { ActivityService } from './activity.service.js';

@Controller('activity')
export class ActivityController {
  constructor(private readonly activity: ActivityService) {}

  @Get()
  @RequirePermission('activity.view')
  list(
    @CurrentMembership() { companyId }: ActiveMembership,
    @Query({ schema: activityQuerySchema }) query: ActivityQuery,
  ): Promise<Page<Activity>> {
    return this.activity.list(companyId, query);
  }
}
