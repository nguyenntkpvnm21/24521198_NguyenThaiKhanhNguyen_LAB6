import { defineConfig } from '@playwright/test'
import base from './playwright.config.ts'

// Reuse the existing UI regression with an API fixture; no live auth/upload/Pusher tests.
export default defineConfig({
  ...base,
  forbidOnly: true,
  testMatch: /feed\.spec\.ts$/,
  grep: /keyboard dialog, personal actions, native file preview and responsive feed$/,
  use: {
    ...base.use,
    baseURL: 'http://127.0.0.1:5177',
    // CI uses installed Playwright Chromium; local may reuse an explicitly selected Chrome.
    launchOptions: process.env.LAB6_BROWSER_PATH ? { executablePath: process.env.LAB6_BROWSER_PATH } : {},
  },
  webServer: {
    command: 'npm run dev -- --mode ci --port 5177',
    url: 'http://127.0.0.1:5177',
    reuseExistingServer: false,
    timeout: 30_000,
    env: {
      VITE_FIREBASE_API_KEY: '', VITE_FIREBASE_AUTH_DOMAIN: '',
      VITE_FIREBASE_PROJECT_ID: '', VITE_FIREBASE_APP_ID: '',
      VITE_PUSHER_KEY: '', VITE_PUSHER_CLUSTER: '',
      VITE_PUSHER_CHANNEL: '', VITE_PUSHER_EVENT: '',
    },
  },
})
