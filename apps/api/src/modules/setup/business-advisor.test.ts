import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseEnv } from '../../config/env.js';
import { BusinessAdvisor } from './business-advisor.js';

const settings = {
  DATABASE_URL: 'postgresql://localhost/estock',
  WEB_ORIGIN: 'http://web.test',
  SMTP_URL: 'smtp://mail.test',
  MAIL_FROM: 'E-Stock <no-reply@e-stock.test>',
};

const answer = {
  businessType: 'OTHER',
  categories: [
    { name: 'Hives', description: 'Wooden and plastic hives' },
    { name: 'HIVES', description: 'The same name again' },
    { name: ' ', description: 'No name' },
  ],
  locations: [
    { name: 'Honey room', code: 'honey-1', type: 'WAREHOUSE' },
    { name: 'Shop', code: 'not a code', type: 'SHOP' },
  ],
};

/** Stands in for Anthropic's server, so that the real client and request are tested. */
describe('BusinessAdvisor', () => {
  let server: Server;
  let reply: { status: number; stopReason: string; text: string };
  let received: { model: string; system: string; messages: unknown }[];

  beforeEach(async () => {
    vi.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    reply = { status: 200, stopReason: 'end_turn', text: JSON.stringify(answer) };
    received = [];
    server = createServer((request, response) => {
      let body = '';
      request.on('data', (chunk: Buffer) => (body += chunk.toString()));
      request.on('end', () => {
        received.push(JSON.parse(body) as (typeof received)[number]);
        response.writeHead(reply.status, { 'Content-Type': 'application/json' });
        response.end(
          JSON.stringify({
            id: 'msg_test',
            type: 'message',
            role: 'assistant',
            model: 'test-model',
            content: [{ type: 'text', text: reply.text }],
            stop_reason: reply.stopReason,
            usage: { input_tokens: 1, output_tokens: 1 },
          }),
        );
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    vi.stubEnv('ANTHROPIC_BASE_URL', `http://127.0.0.1:${String(port)}`);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    server.close();
  });

  function createAdvisor(key = 'test-key'): BusinessAdvisor {
    return new BusinessAdvisor(
      parseEnv({ ...settings, ANTHROPIC_API_KEY: key, ANTHROPIC_MODEL: 'test-model' }),
    );
  }

  it('sends only the description, and drops what could not be saved', async () => {
    const advice = await createAdvisor().advise('We keep bees and sell honey.');

    expect(received).toHaveLength(1);
    expect(received[0]?.model).toBe('test-model');
    expect(received[0]?.messages).toEqual([
      { role: 'user', content: 'We keep bees and sell honey.' },
    ]);
    expect(advice?.categories).toHaveLength(1);
    expect(advice?.locations).toEqual([{ name: 'Honey room', code: 'HONEY-1', type: 'WAREHOUSE' }]);
  });

  it.each([
    ['refuses', { stopReason: 'refusal' }],
    ['is cut off', { stopReason: 'max_tokens', text: '{"businessType":' }],
    ['has nothing to suggest', { text: '{"businessType":"OTHER","categories":[],"locations":[]}' }],
    ['rejects the key', { status: 401 }],
  ])('returns nothing when the service %s', async (_case, change) => {
    Object.assign(reply, change);
    expect(await createAdvisor().advise('We sell honey.')).toBeNull();
  });

  it('calls nobody without a key', async () => {
    const advisor = createAdvisor('');
    expect(advisor.isAvailable).toBe(false);
    expect(await advisor.advise('We sell honey.')).toBeNull();
    expect(received).toHaveLength(0);
  });
});
