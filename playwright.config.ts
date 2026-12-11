import { defineConfig, devices } from '@playwright/test';
import dotenv from 'dotenv';
import { BROWSER_LOCALE } from './utils/config';

// Load environment variables from .env file
dotenv.config();

/**
 * See https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  testDir: './tests',
  /* Maximum time one test can run for */
  timeout: 15 * 1000,
  /* Run tests in files in parallel */
  fullyParallel: process.env.TEST_IN_PARALLEL === 'true',

  /* Define how many workers */
  // Limit the number of workers on CI, use default locally
  workers: process.env.CI ? 1 : 3,

  /* use retries to handle flaky tests */
  retries: process.env.CI ? 1 : 1,

  /* Reporter to use */
  // On CI (public logs), only print test titles and statuses
  reporter: process.env.CI ? [['./reporters/ci-safe-reporter.ts']] : 'html',
  /* Shared settings for all the projects below */
  use: {
    /* Base URL to use in actions like `await page.goto('/')` */
    baseURL: process.env.MAS_URL || 'https://auth.tchapgouv.com',

    /* Set locale to French */
    locale: BROWSER_LOCALE,

    /* Collect trace when retrying the failed test */
    trace: process.env.CI ? 'off' : 'on-first-retry',

    /* Take screenshot on failure */
    screenshot: process.env.CI ? 'off' : 'only-on-failure',

    /* Record video on failure */
    video: process.env.CI ? 'off' : 'on-first-retry',

    /* Ignore HTTPS errors */
    ignoreHTTPSErrors: true,
  },

  /* Configure projects for major browsers */
  projects: [
    /* e2e tests do not work well on firefox nor webkit (bit flaky) */
    /*
    {
      name: 'firefox',
      use: {
        ...devices['Desktop Firefox'] },
        },
    {
      name: 'webkit',
      use: {
        ...devices['Desktop Edge'] },
        //NotAllowedError: Failed to execute 'readText' on 'Clipboard': Read permission denied.
    },
    */
    
    {
      name: 'chromium',
      // These specs mutate the global MAS policy data: they run in their own
      // project (below) so they never run in parallel with other tests.
      testIgnore: /tchap-(login|register)-with-proconnect-only\.spec\.ts/,
      use: { 
        contextOptions: {
          permissions: ['clipboard-read', 'clipboard-write'],
        },
        ...devices['Desktop Chrome'],
      }
    },
    {
      // Specs that modify the global MAS policy data. Projects run
      // sequentially, so this project runs before/after the others but
      // never in parallel with them.
      name: 'chromium-proconnect-only',
      testMatch: /tchap-(login|register)-with-proconnect-only\.spec\.ts/,
      fullyParallel: false,
      workers: 1,
      // A retry would re-run the test against a mutated global server state
      retries: 0,
      use: {
        contextOptions: {
          permissions: ['clipboard-read', 'clipboard-write'],
        },
        ...devices['Desktop Chrome'],
      }
    },
  ],
});
