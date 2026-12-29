import { defineConfig, devices } from '@playwright/test';

const isCi = Boolean(process.env.CI);
const chromiumPath = process.env.PLAYWRIGHT_CHROMIUM_PATH;

/** Runs against the production builds, so run `pnpm build` first. */
export default defineConfig({
  testDir: 'e2e',
  forbidOnly: isCi,
  fullyParallel: true,
  reporter: isCi ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'retain-on-failure',
    ...(chromiumPath && { launchOptions: { executablePath: chromiumPath } }),
  },
  projects: [
    { name: 'phone', use: { ...devices['Desktop Chrome'], viewport: { width: 360, height: 740 } } },
    {
      name: 'tablet',
      use: { ...devices['Desktop Chrome'], viewport: { width: 820, height: 1180 } },
    },
    {
      name: 'laptop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } },
    },
    {
      name: 'wide',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1920, height: 1080 } },
    },
  ],
  webServer: [
    {
      command: 'pnpm --filter @e-stock/api start',
      url: 'http://localhost:3000/api/health',
      reuseExistingServer: !isCi,
    },
    {
      command: 'pnpm preview',
      url: 'http://localhost:4173',
      reuseExistingServer: !isCi,
    },
  ],
});
