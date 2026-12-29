import { z } from 'zod';

export const envSchema = z.object({
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  LOG_FORMAT: z.enum(['json', 'pretty']).default('json'),
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
});

export type Env = z.infer<typeof envSchema>;

/** Reads the settings once at startup, and stops the server with a clear message if any is wrong. */
export function parseEnv(variables: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(variables);
  if (!result.success) {
    throw new Error(`The environment settings are not valid.\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
