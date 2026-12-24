import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: './tests', testMatch: 'discovery*.spec.ts', workers: 2,
  use: { baseURL: 'http://127.0.0.1:3100', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], timezoneId: 'Asia/Kolkata' } },
    { name: 'mobile', use: { ...devices['iPhone 13'], defaultBrowserType: 'chromium', timezoneId: 'America/New_York' } },
  ],
  webServer: [
    { command: 'node scripts/discovery-fixture.mjs', url: 'http://127.0.0.1:4410', reuseExistingServer: false },
    { command: process.env.TEST_WORKERS === "1" ? 'wrangler dev --local --port 3100 --var A2UI_DISCOVERY_ENABLED:true --var A2UI_API_URL:http://127.0.0.1:4410/api/v1' : 'npm run start -- --hostname 127.0.0.1 --port 3100', url: 'http://127.0.0.1:3100/discover', reuseExistingServer: false,
      env: { A2UI_DISCOVERY_ENABLED: 'true', A2UI_API_URL: 'http://127.0.0.1:4410/api/v1' } },
  ],
});
