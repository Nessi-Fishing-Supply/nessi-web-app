import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end journeys against a locally served PRODUCTION build (`next start`), never `next dev`.
 * See e2e/README.md for how to build and serve it with test payments on.
 */
const baseURL = process.env.E2E_BASE_URL ?? 'http://localhost:3001';

/**
 * Core Web Vitals guardrails (e2e/perf): a throttled phone, one page at a time. Only defined when
 * `E2E_PERF=1` (`pnpm e2e:perf`), so `pnpm e2e` never runs them and they never run beside the
 * journeys, whose load would skew the measurements.
 */
const perfProject = {
  name: 'perf',
  testDir: './perf',
  fullyParallel: false,
  timeout: 3 * 60_000,
  use: {
    ...devices['iPhone 13'],
    browserName: 'chromium' as const,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    hasTouch: true,
    isMobile: true,
  },
};

/**
 * Walkthrough capture (e2e/demo): the five journeys a team demo walks, as the seeded personas,
 * with a screenshot at every step. Only defined when `E2E_DEMO=1` (`pnpm demo:capture`, which
 * resets the local database before each viewport). It spends the seeded state it walks (it buys,
 * ships and reviews seeded items), so it never runs beside the journeys above.
 */
const demoProjects = [
  {
    name: 'demo-phone',
    testDir: './demo',
    use: {
      ...devices['iPhone 13'],
      browserName: 'chromium' as const,
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      hasTouch: true,
      isMobile: true,
    },
  },
  {
    name: 'demo-desktop',
    testDir: './demo',
    use: {
      ...devices['Desktop Chrome'],
      viewport: { width: 1440, height: 900 },
    },
  },
];

export default defineConfig({
  testDir: './specs',
  // Deletes the accounts, listings and orders the run created (local database only).
  globalTeardown: './global-teardown.ts',
  outputDir: './.results',
  // Each journey walks several screens as two or three people; a step is allowed 15s, a journey 6min.
  timeout: 6 * 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: process.env.E2E_PERF === '1' || process.env.E2E_DEMO === '1' ? 1 : 2,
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
    ...(process.env.E2E_PERF === '1' ? [perfProject] : []),
    ...(process.env.E2E_DEMO === '1' ? demoProjects : []),
  ],
});
