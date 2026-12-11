import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  timeout: 45_000,
  reporter: 'list',
  outputDir: './node_modules/.cache/playwright',
  use: {
    baseURL: 'http://127.0.0.1:5176',
    headless: true,
    launchOptions: { executablePath: process.env.LAB6_BROWSER_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' },
    screenshot: 'off', trace: 'off', video: 'off',
  },
  webServer: { command: 'npm run dev', url: 'http://127.0.0.1:5176', reuseExistingServer: true, timeout: 30_000 },
})
