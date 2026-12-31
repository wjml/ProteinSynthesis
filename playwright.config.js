import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/specs',
  timeout: 30000,
  retries: 1,
  webServer: {
    command: 'node server.js',
    url: 'http://localhost:8080/api/v1/health',
    reuseExistingServer: !process.env.CI,
    timeout: 15000,
  },
  use: {
    baseURL: 'http://localhost:8080',
    screenshot: process.env.CI ? 'only-on-failure' : 'on',
    trace: 'retain-on-failure',
    viewport: { width: 1440, height: 900 },
  },
  projects: [
    {
      name: 'desktop',
      testIgnore: [/beta_mobile\.spec\.js/, /beta_tablet\.spec\.js/],
      use: { viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'tablet',
      testIgnore: [/beta_3d\.spec\.js/, /beta_mobile\.spec\.js/],
      use: { viewport: { width: 768, height: 1024 } },
    },
    {
      name: 'mobile',
      testMatch: /beta_mobile\.spec\.js/,
      use: { viewport: { width: 375, height: 667 } },
    },
  ],
  reporter: [
    ['list'],
    ['html', { outputFolder: 'tests/report', open: 'never' }],
    ['./scripts/playwright_evidence_reporter.mjs'],
  ],
  outputFolder: 'tests/test-results',
});
