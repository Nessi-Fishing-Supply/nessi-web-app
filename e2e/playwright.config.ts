import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end journeys against a locally served PRODUCTION build (`next start`), never `next dev`.
 * See e2e/README.md for how to build and serve it with test payments on.
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3001';

export default defineConfig({
  testDir: './specs',
  // Deletes the accounts, listings and orders the run created (local database only).
  globalTeardown: './global-teardown.ts',
  outputDir: './.results',
  // Each journey walks several screens as two or three people; a step is allowed 15s, a journey 6min.
  timeout: 6 * 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 2,
  retries: 0,
  forbidOnly: !!process.env.CI,
  reporter: [['list'], ['html', { outputFolder: './.report', open: 'never' }]],
  use: {
    baseURL,
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [
    {
      name: 'phone',
      use: {
        ...devices['iPhone 13'],
        // Chromium with a phone viewport and touch: the shell switches on width, not user agent.
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      },
    },
    {
      name: 'desktop',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1440, height: 900 },
      },
    },
  ],
});
