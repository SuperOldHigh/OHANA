import { defineConfig, devices } from '@playwright/test'

const localChromium = process.env.OHANA_CHROMIUM
export default defineConfig({
  testDir: './tests/browser',
  webServer: { command: 'node scripts/test-server.mjs', port: 4174 },
  use: { baseURL: 'http://127.0.0.1:4174', trace: 'retain-on-failure' },
  projects: [{
    name: 'Chromium 行動裝置',
    use: {
      ...devices['iPhone 13'],
      defaultBrowserType: 'chromium',
      launchOptions: localChromium ? { executablePath: localChromium } : {},
    },
  }],
})
