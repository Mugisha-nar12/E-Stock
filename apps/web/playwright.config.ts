import { defineConfig, devices } from '@playwright/test';

const isCi = Boolean(process.env.CI);
const chromiumPath = process.env.PLAYWRIGHT_CHROMIUM_PATH;
const WEB_ORIGIN = 'http://localhost:4173';

const screens = [
  { name: 'small-phone', width: 360, height: 740 },
  { name: 'phone', width: 390, height: 844 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'laptop', width: 1024, height: 768 },
  { name: 'wide', width: 1440, height: 900 },
];

/** Runs against the production builds, so run `pnpm build` first. */
export default defineConfig({
  testDir: 'e2e',
  forbidOnly: isCi,
  fullyParallel: true,
  reporter: isCi ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: WEB_ORIGIN,
    trace: 'retain-on-failure',
    ...(chromiumPath && { launchOptions: { executablePath: chromiumPath } }),
  },
  projects: screens.map(({ name, width, height }) => ({
    name,
    use: { ...devices['Desktop Chrome'], viewport: { width, height } },
  })),
  webServer: [
    {
      command: 'pnpm --filter @e-stock/api start',
      url: 'http://localhost:3000/api/health',
      env: {
        API_PORT: '3000',
        LOG_LEVEL: 'warn',
        WEB_ORIGIN,
        COOKIE_SECURE: 'false',
        // Lets each test have its own address, so that tests do not share rate limits.
        TRUSTED_PROXY_COUNT: '1',
        MAIL_FROM: 'E-Stock <no-reply@e-stock.localhost>',
        // Never call the paid AI service, even when .env has a key.
        ANTHROPIC_API_KEY: '',
      },
    },
    { command: 'pnpm preview', url: WEB_ORIGIN, env: { API_PORT: '3000' } },
  ],
});
