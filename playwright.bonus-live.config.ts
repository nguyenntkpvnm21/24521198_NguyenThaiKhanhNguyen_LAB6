import { defineConfig } from '@playwright/test'
import base from './playwright.config.ts'
export default defineConfig({
  ...base,
  testMatch: /(upload-live|bonus-tracker-live)\.spec\.ts$/,
  timeout: 120000,
  use: { ...base.use, baseURL: 'http://127.0.0.1:5180' },
  webServer: {
    command: 'npm run bonus:dev',
    url: 'http://127.0.0.1:5180',
    reuseExistingServer: true,
    timeout: 40000,
  },
})
