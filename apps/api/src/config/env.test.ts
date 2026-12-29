import { describe, expect, it } from 'vitest';
import { parseEnv } from './env.js';

const DATABASE_URL = 'postgresql://user:password@localhost:5432/estock';

describe('parseEnv', () => {
  it('applies safe defaults', () => {
    expect(parseEnv({ DATABASE_URL })).toEqual({
      API_PORT: 3000,
      LOG_LEVEL: 'info',
      LOG_FORMAT: 'json',
      DATABASE_URL,
    });
  });

  it('converts the port to a number', () => {
    expect(parseEnv({ DATABASE_URL, API_PORT: '4000' }).API_PORT).toBe(4000);
  });

  it.each([
    ['a missing database URL', {}],
    ['a database URL for another product', { DATABASE_URL: 'mysql://localhost/estock' }],
    ['a port out of range', { DATABASE_URL, API_PORT: '70000' }],
    ['an unknown log level', { DATABASE_URL, LOG_LEVEL: 'loud' }],
  ])('rejects %s', (_case, input) => {
    expect(() => parseEnv(input)).toThrow('The environment settings are not valid.');
  });
});
