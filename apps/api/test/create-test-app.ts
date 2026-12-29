import type { Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import type { Env } from '../src/config/env.js';
import { configureApp } from '../src/configure-app.js';
import { getTestDatabaseUrl } from './test-database.js';

interface TestAppOptions {
  databaseUrl?: string;
  controllers?: Type[];
}

/** Starts the real application against the test database. */
export async function createTestApp(options: TestAppOptions = {}): Promise<NestExpressApplication> {
  const env: Env = {
    API_PORT: 3000,
    LOG_LEVEL: 'silent',
    LOG_FORMAT: 'json',
    DATABASE_URL: options.databaseUrl ?? getTestDatabaseUrl(),
  };
  const testingModule = await Test.createTestingModule({
    imports: [AppModule.register(env)],
    controllers: options.controllers ?? [],
  }).compile();

  const app = testingModule.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();
  return app;
}
