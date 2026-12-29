import type { HealthResponse } from '@e-stock/contracts';
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service.js';

@Injectable()
export class HealthService {
  private readonly logger = new Logger(HealthService.name);

  constructor(private readonly prisma: PrismaService) {}

  async check(): Promise<HealthResponse> {
    const databaseIsUp = await this.canReachDatabase();
    return {
      status: databaseIsUp ? 'ok' : 'degraded',
      database: databaseIsUp ? 'up' : 'down',
      checkedAt: new Date().toISOString(),
    };
  }

  private async canReachDatabase(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      this.logger.error({ err: error }, 'Database health check failed');
      return false;
    }
  }
}
