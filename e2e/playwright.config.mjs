import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: './specs',
  workers: 1,
  retries: 0,
  grepInvert: process.env.E2E_INCLUDE_QUARANTINE ? undefined : /@quarantine/,
  timeout: 30000,
  outputDir: './results',
  globalSetup: './stack.mjs',
  snapshotPathTemplate: '{testDir}/../__screenshots__/{arg}{ext}',
  expect: {
    timeout: 5000,
    toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: 'disabled' },
  },
  use: {
    viewport: { width: 1440, height: 900 },
    locale: 'en-US',
    timezoneId: 'UTC',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
})
