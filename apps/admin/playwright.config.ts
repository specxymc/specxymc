import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  timeout: 60000,
  expect: { timeout: 8000 },
  workers: 2,
  fullyParallel: true,
  use: {
    actionTimeout: 9000,
    channel: process.env.CHROME_CHANNEL || 'chrome',
    baseURL: 'http://127.0.0.1:5179',
    screenshot: 'only-on-failure',
    viewport: { width: 1440, height: 900 },
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5179 --strictPort',
    url: 'http://127.0.0.1:5179',
    reuseExistingServer: true,
    env: { VITE_USE_MOCK_API: 'true' },
  },
})
