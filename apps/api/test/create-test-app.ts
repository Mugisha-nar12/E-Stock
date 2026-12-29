import type { Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module.js';
import type { Env } from '../src/config/env.js';
import { configureApp } from '../src/configure-app.js';
import { Mailer } from '../src/modules/mail/mailer.js';
import { BusinessAdvisor } from '../src/modules/setup/business-advisor.js';
import { getTestDatabaseUrl } from './test-database.js';
import { TestInbox } from './test-inbox.js';

export const WEB_ORIGIN = 'http://web.test';

interface TestAppOptions {
  databaseUrl?: string;
  controllers?: Type[];
  inbox?: TestInbox;
  /** Stands in for the AI service, which tests never call. Without it, AI is turned off. */
  advisor?: Pick<BusinessAdvisor, 'isAvailable' | 'advise'>;
}

/** Starts the real application against the test database. Emails go to `inbox`. */
export async function createTestApp(options: TestAppOptions = {}): Promise<NestExpressApplication> {
  const env: Env = {
    API_PORT: 3000,
    LOG_LEVEL: 'silent',
    LOG_FORMAT: 'json',
    DATABASE_URL: options.databaseUrl ?? getTestDatabaseUrl(),
    WEB_ORIGIN,
    COOKIE_SECURE: false,
    // Lets each test visitor have its own address, so that they do not share rate limits.
    TRUSTED_PROXY_COUNT: 1,
    SMTP_URL: 'smtp://unused.test',
    MAIL_FROM: 'E-Stock <no-reply@e-stock.test>',
    ANTHROPIC_MODEL: 'unused',
  };
  const builder = Test.createTestingModule({
    imports: [AppModule.register(env)],
    controllers: options.controllers ?? [],
  })
    .overrideProvider(Mailer)
    .useValue(options.inbox ?? new TestInbox());
  if (options.advisor) {
    builder.overrideProvider(BusinessAdvisor).useValue(options.advisor);
  }
  const testingModule = await builder.compile();

  const app = testingModule.createNestApplication<NestExpressApplication>();
  configureApp(app);
  await app.init();
  return app;
}
