import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:3100",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "rules", testMatch: "booking-rules.spec.ts" },
    {
      name: "desktop",
      testIgnore: ["booking-rules.spec.ts", "discovery*.spec.ts"],
      use: { ...devices["Desktop Chrome"], timezoneId: "Asia/Kolkata" },
    },
    {
      name: "mobile",
      testIgnore: ["booking-rules.spec.ts", "discovery*.spec.ts"],
      use: {
        ...devices["iPhone 13"],
        defaultBrowserType: "chromium",
        timezoneId: "America/New_York",
      },
    },
  ],
  webServer: {
    command: process.env.TEST_WORKERS === "1" ? "wrangler dev --local --port 3100" : "npm run start -- --hostname 127.0.0.1 --port 3100",
    url: "http://127.0.0.1:3100/studios",
    reuseExistingServer: false,
  },
});
