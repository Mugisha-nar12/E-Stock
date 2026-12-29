import type { Params } from 'nestjs-pino';
import type { Env } from '../config/env.js';

export function createLoggerOptions(env: Pick<Env, 'LOG_FORMAT' | 'LOG_LEVEL'>): Params {
  return {
    pinoHttp: {
      level: env.LOG_LEVEL,
      redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'],
      ...(env.LOG_FORMAT === 'pretty' && {
        transport: { target: 'pino-pretty', options: { singleLine: true } },
      }),
    },
  };
}
