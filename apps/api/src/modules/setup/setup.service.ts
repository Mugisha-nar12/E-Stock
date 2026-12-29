import type { SetupChoices, SetupOptions, SetupResult, SetupSuggestion } from '@e-stock/contracts';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';
import { LocationsService } from '../locations/locations.service.js';
import { CategoriesService } from '../products/categories.service.js';
import { BusinessAdvisor } from './business-advisor.js';
import { detectBusinessType } from './detect-business-type.js';
import { startingPointFor, startingPoints } from './starting-points.js';

@Injectable()
export class SetupService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly categories: CategoriesService,
    private readonly locations: LocationsService,
    private readonly advisor: BusinessAdvisor,
  ) {}

  async options(companyId: string): Promise<SetupOptions> {
    const { name } = await this.prisma.company.findUniqueOrThrow({ where: { id: companyId } });
    return {
      likelyBusinessType: detectBusinessType(name),
      usesAi: this.advisor.isAvailable,
      startingPoints,
    };
  }

  /** Falls back to the built-in lists, so that setup never depends on the AI service. */
  async suggest(description: string): Promise<SetupSuggestion> {
    const advice = await this.advisor.advise(description);
    if (advice) {
      return { ...advice, source: 'AI' };
    }
    const businessType = detectBusinessType(description) ?? 'OTHER';
    return { ...startingPointFor(businessType), source: 'BUILT_IN' };
  }

  async apply(
    companyId: string,
    actorUserId: string,
    { categories, locations }: SetupChoices,
  ): Promise<SetupResult> {
    return this.prisma.$transaction(async (transaction) => ({
      categoriesAdded: await this.categories.createMissing(
        transaction,
        companyId,
        actorUserId,
        categories,
      ),
      locationsAdded: await this.locations.createMissing(
        transaction,
        companyId,
        actorUserId,
        locations,
      ),
    }));
  }
}
