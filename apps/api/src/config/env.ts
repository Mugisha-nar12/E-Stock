import { z } from 'zod';

export const envSchema = z
  .object({
    API_PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    LOG_FORMAT: z.enum(['json', 'pretty']).default('json'),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    /** Address of the web app. Links in emails use it, and changes are accepted only from it. */
    WEB_ORIGIN: z.url({ protocol: /^https?$/ }).transform((value) => new URL(value).origin),
    /** Browsers send a secure cookie only over HTTPS. Turn this off only for local development. */
    COOKIE_SECURE: z.stringbool().default(true),
    /** How many proxies stand in front of the API. Needed to see the real address of a visitor. */
    TRUSTED_PROXY_COUNT: z.coerce.number().int().min(0).default(0),
    SMTP_URL: z.url({ protocol: /^smtps?$/ }),
    MAIL_FROM: z.string().min(1),
    /** Turns on AI suggestions for new companies. Without it, the built-in lists are used. */
    ANTHROPIC_API_KEY: z
      .string()
      .trim()
      .transform((value) => value || undefined)
      .optional(),
    ANTHROPIC_MODEL: z.string().min(1).default('claude-opus-5-6'),
  })
  .refine(({ WEB_ORIGIN, COOKIE_SECURE }) => COOKIE_SECURE || !WEB_ORIGIN.startsWith('https:'), {
    path: ['COOKIE_SECURE'],
    error: 'Must be true when WEB_ORIGIN uses HTTPS',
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
