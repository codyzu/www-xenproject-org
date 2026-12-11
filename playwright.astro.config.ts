import process from 'node:process';
import {defineConfig, devices} from '@playwright/test';

const serverPort = process.env.PLAYWRIGHT_PORT ?? '4321';
const baseUrl = process.env.PLAYWRIGHT_BASE_URL ?? `http://127.0.0.1:${serverPort}`;
const shouldStartServer = process.env.PLAYWRIGHT_START_SERVER === '1';
const shouldStartDevServer = process.env.PLAYWRIGHT_DEV_SERVER === '1';
const shouldSkipSearch = process.env.PLAYWRIGHT_SKIP_SEARCH === '1';
// Screenshot baselines exist only for Linux, generated in CI's Playwright
// Docker image (npm run test:e2e:snapshots). Elsewhere, such as on macOS, the
// functional assertions still run and screenshot comparisons are skipped.
// ignoreSnapshots also skips ARIA snapshots, which are platform independent,
// so copy parity has its own project that always compares.
const ignoreScreenshots = process.platform !== 'linux';
const copyParitySpecs = /[\\/]copy-parity(?:-guardrails)?\.spec\.ts$/;
const desktopChrome = {
  ...devices['Desktop Chrome'],
  viewport: {
    width: 1440,
    height: 1200,
  },
};

export default defineConfig({
  testDir: './tests/astro',
  outputDir: './tests/astro-results',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  // GitLab SaaS runners have 2 vCPUs. Two workers cut the high-value job by
  // ~37% on a 2-CPU benchmark with identical results; see docs/ci.md.
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI
    ? [
        ['html', {open: 'never'}],
        ['list'],
        [
          'junit',
          {
            // Keep JUnit at the repository root so GitLab can resolve attachment paths.
            outputFile: 'junit.xml',
            includeProjectInTestName: true,
          },
        ],
      ]
    : 'list',
  use: {
    // eslint-disable-next-line @typescript-eslint/naming-convention
    baseURL: baseUrl,
    screenshot: 'only-on-failure',
    trace: 'on-first-retry',
  },
  expect: {
    toMatchAriaSnapshot: {
      children: 'deep-equal',
    },
    toHaveScreenshot: {
      animations: 'disabled',
      caret: 'hide',
      maxDiffPixelRatio: 0.001,
    },
  },
  ...(shouldStartServer && {
    webServer: {
      command: shouldStartDevServer ? `npm run dev -- --port ${serverPort}` : `npm run preview -- --port ${serverPort}`,
      reuseExistingServer: false,
      timeout: 120_000,
      url: `http://127.0.0.1:${serverPort}`,
    },
  }),
  projects: [
    {
      name: 'copy-parity',
      testMatch: copyParitySpecs,
      use: desktopChrome,
    },
    {
      name: 'chromium-desktop',
      testIgnore: [
        copyParitySpecs,
        /high-value-webkit-mobile\.spec\.ts/,
        ...(shouldSkipSearch ? [/[\\/]search\.spec\.ts$/] : []),
      ],
      ignoreSnapshots: ignoreScreenshots,
      use: desktopChrome,
    },
    {
      name: 'webkit-mobile',
      testMatch: /(high-value-webkit-mobile|homepage-latest|search)\.spec\.ts/,
      ...(shouldSkipSearch && {testIgnore: /[\\/]search\.spec\.ts$/}),
      ignoreSnapshots: ignoreScreenshots,
      use: {
        ...devices['iPhone 13'],
        reducedMotion: 'reduce',
      },
    },
  ],
});
