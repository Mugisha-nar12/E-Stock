import { apiErrorResponseSchema } from '@e-stock/contracts';
import { Body, ConflictException, Controller, Get, Post } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { Public } from '../src/modules/auth/access.decorators.js';
import { createTestApp, WEB_ORIGIN } from './create-test-app.js';

const orderSchema = z.object({
  lines: z.array(z.object({ quantity: z.number().positive('Enter a quantity above zero.') })),
});

@Controller('test-errors')
@Public()
class TestErrorsController {
  @Get('unexpected')
  unexpected(): never {
    throw new Error('secret internal detail');
  }

  @Get('conflict')
  conflict(): never {
    throw new ConflictException('This SKU is already in use.');
  }

  @Post('orders')
  createOrder(@Body({ schema: orderSchema }) order: z.infer<typeof orderSchema>): number {
    return order.lines.length;
  }
}

describe('API error responses', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    app = await createTestApp({ controllers: [TestErrorsController] });
  });

  afterAll(async () => {
    await app.close();
  });

  it('uses the standard format and request ID for unknown routes', async () => {
    const response = await request(app.getHttpServer()).get('/api/unknown').expect(404);

    const { error } = apiErrorResponseSchema.parse(response.body);
    expect(error.code).toBe('NOT_FOUND');
    expect(error.requestId).toBe(response.headers['x-request-id']);
  });

  it('hides the cause of unexpected errors', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/test-errors/unexpected')
      .expect(500);

    expect(apiErrorResponseSchema.parse(response.body).error.code).toBe('INTERNAL_ERROR');
    expect(response.text).not.toContain('secret internal detail');
  });

  it('passes on the message of expected errors', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/test-errors/conflict')
      .expect(409);

    expect(apiErrorResponseSchema.parse(response.body).error).toMatchObject({
      code: 'CONFLICT',
      message: 'This SKU is already in use.',
    });
  });

  it('names each invalid field', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/test-errors/orders')
      .set('Origin', WEB_ORIGIN)
      .send({ lines: [{ quantity: 1 }, { quantity: 0 }] })
      .expect(422);

    expect(apiErrorResponseSchema.parse(response.body).error).toMatchObject({
      code: 'VALIDATION_FAILED',
      details: [{ path: 'lines.1.quantity', message: 'Enter a quantity above zero.' }],
    });
  });

  it('accepts valid input', async () => {
    await request(app.getHttpServer())
      .post('/api/test-errors/orders')
      .set('Origin', WEB_ORIGIN)
      .send({ lines: [{ quantity: 1 }] })
      .expect(201);
  });

  it('answers malformed JSON with a client error', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/test-errors/orders')
      .set('Origin', WEB_ORIGIN)
      .set('Content-Type', 'application/json')
      .send('{not json')
      .expect(400);

    expect(apiErrorResponseSchema.parse(response.body).error.code).toBe('BAD_REQUEST');
  });
});
