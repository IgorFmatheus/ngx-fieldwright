import { existsSync } from 'node:fs';

import { defineConfig, devices } from '@playwright/test';

const port = 4200;
/** A production build, for the performance goals in docs/quality.md. */
const productionPort = 4201;
/**
 * The 2021 reconstruction in legacy/, measured with the same test when it has been built
 * (`pnpm legacy:build`, which needs Node 16). CI always builds it.
 */
const legacyPort = 4202;
const legacyDist = 'legacy/dist/legacy';
const withLegacy = !!process.env['CI'] || existsSync(`${legacyDist}/index.html`);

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
    ...(withLegacy
      ? [
          {
            name: 'perf-2021',
            testMatch: /perf\.spec\.ts/,
            dependencies: ['perf'],
            use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${legacyPort}` },
          },
        ]
      : []),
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
    ...(withLegacy
      ? [
          {
            command: `node e2e/serve-static.mjs ${legacyDist} ${legacyPort}`,
            url: `http://localhost:${legacyPort}`,
            reuseExistingServer: false,
          },
        ]
      : []),
  ],
});
