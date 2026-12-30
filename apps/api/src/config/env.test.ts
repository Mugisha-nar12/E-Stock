import { describe, expect, it } from 'vitest';
import { parseEnv } from './env.js';

const DATABASE_URL = 'postgresql://user:password@localhost:5432/estock';

const required = {
  DATABASE_URL,
  WEB_ORIGIN: 'https://app.example.test',
  SMTP_URL: 'smtp://mail.example.test:587',
  MAIL_FROM: 'E-Stock <no-reply@example.test>',
};

describe('parseEnv', () => {
  it('applies safe defaults', () => {
    expect(parseEnv(required)).toEqual({
      API_PORT: 3000,
      LOG_LEVEL: 'info',
      LOG_FORMAT: 'json',
      COOKIE_SECURE: true,
      TRUSTED_PROXY_COUNT: 0,
      ANTHROPIC_MODEL: 'claude-opus-5-6',
      ...required,
    });
  });

  it('converts the port to a number', () => {
    expect(parseEnv({ ...required, API_PORT: '4000' }).API_PORT).toBe(4000);
  });

  it('treats an empty AI key as no key', () => {
    expect(parseEnv({ ...required, ANTHROPIC_API_KEY: ' ' }).ANTHROPIC_API_KEY).toBeUndefined();
  });

  it.each([
    ['a missing database URL', { ...required, DATABASE_URL: undefined }],
    [
      'a database URL for another product',
      { ...required, DATABASE_URL: 'mysql://localhost/estock' },
    ],
    ['a port out of range', { ...required, API_PORT: '70000' }],
    ['a web address without a scheme', { ...required, WEB_ORIGIN: 'app.example.test' }],
    ['an unprotected cookie on an HTTPS site', { ...required, COOKIE_SECURE: 'false' }],
    ['an unknown log level', { ...required, LOG_LEVEL: 'loud' }],
  ])('rejects %s', (_case, input) => {
    expect(() => parseEnv(input)).toThrow('The environment settings are not valid.');
  });
});
