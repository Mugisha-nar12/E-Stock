import { Module } from '@nestjs/common';
import { ActivityController } from './activity.controller.js';
import { ActivityService } from './activity.service.js';
import { AuditService } from './audit.service.js';

@Module({
  controllers: [ActivityController],
  providers: [ActivityService, AuditService],
  exports: [AuditService],
})
export class AuditModule {}
