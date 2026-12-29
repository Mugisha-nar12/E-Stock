import { healthResponseSchema } from '@e-stock/contracts';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createTestApp } from './create-test-app.js';

const UNREACHABLE_DATABASE_URL = 'postgresql://nobody:nothing@127.0.0.1:1/none_test';

describe('GET /api/health', () => {
  let app: NestExpressApplication | undefined;

  afterEach(async () => {
    await app?.close();
  });

  it('reports ok when the database answers', async () => {
    app = await createTestApp();

    const response = await request(app.getHttpServer()).get('/api/health').expect(200);

    expect(healthResponseSchema.parse(response.body)).toMatchObject({
      status: 'ok',
      database: 'up',
    });
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('reports degraded with status 503 when the database is unreachable', async () => {
    app = await createTestApp({ databaseUrl: UNREACHABLE_DATABASE_URL });

    const response = await request(app.getHttpServer()).get('/api/health').expect(503);

    expect(healthResponseSchema.parse(response.body)).toMatchObject({
      status: 'degraded',
      database: 'down',
    });
  });
});
