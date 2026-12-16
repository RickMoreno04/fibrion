import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
import { homedir } from 'node:os'
const chrome =
  homedir() +
  '/Library/Caches/ms-playwright/chromium-1255/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
const baseURL = process.env.PLAYWRIGHT_URL || 'http://127.0.0.1:3241'
export default defineConfig({
  testDir: 'tests/e2e',
  workers: 1,
  timeout: 90000,
  expect: { timeout: 12000 },
  use: {
    baseURL,
    timezoneId: 'Asia/Manila',
    viewport: { width: 1280, height: 800 },
    screenshot: 'only-on-failure',
    launchOptions: {
      executablePath: process.env.CHROME_PATH || (existsSync(chrome) ? chrome : undefined),
      args: ['--enable-unsafe-swiftshader'],
    },
  },
  webServer: process.env.PLAYWRIGHT_URL
    ? undefined
    : {
        command: 'pnpm start --hostname 127.0.0.1 --port 3241',
        env: { PTP_DATA_DIR: 'memory://' },
        url: baseURL,
        timeout: 90000,
      },
})
