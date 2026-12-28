import { defineConfig, devices } from '@playwright/test';

const port = 4200;
/** A production build, for the performance goals in docs/quality.md. */
const productionPort = 4201;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  reporter: process.env['CI'] ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      testIgnore: /perf\.spec\.ts/,
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'perf',
      testMatch: /perf\.spec\.ts/,
      // Runs alone, after the other tests, so no worker competes for the CPU it measures.
      dependencies: ['chromium'],
      use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${productionPort}` },
    },
  ],
  webServer: [
    {
      command: `pnpm exec ng serve demo --port ${port}`,
      url: `http://localhost:${port}`,
      reuseExistingServer: !process.env['CI'],
      timeout: 120_000,
    },
    {
      command: `pnpm exec ng serve demo --configuration production --no-live-reload --port ${productionPort}`,
      url: `http://localhost:${productionPort}`,
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
