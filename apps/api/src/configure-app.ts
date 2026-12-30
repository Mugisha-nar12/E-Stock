import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { ApiExceptionFilter } from './common/api-exception.filter.js';
import { forbidCaching } from './common/no-cache.js';
import { assignRequestId } from './common/request-id.js';
import { createValidationPipe } from './common/validation.js';
import { ENV } from './config/env.module.js';
import type { Env } from './config/env.js';

/** Settings shared by the running server and the API tests. */
export function configureApp(app: NestExpressApplication): void {
  app.useLogger(app.get(Logger));
  app.setGlobalPrefix('api');
  app.use(assignRequestId);
  app.set('trust proxy', app.get<Env>(ENV).TRUSTED_PROXY_COUNT);
  app.use(helmet());
  app.use(forbidCaching);
  app.use(cookieParser());
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new ApiExceptionFilter());
  app.enableShutdownHooks();
}
