import { defineConfig, devices } from "@playwright/test";

const mockApiPort = process.env.E2E_MOCK_API_PORT || "4010";
const mockApiUrl = `http://127.0.0.1:${mockApiPort}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: process.env.PLAYWRIGHT_TEST_BASE_URL || "http://127.0.0.1:3005",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "Mobile Chrome",
      use: { ...devices["Pixel 7"] },
    },
    {
      name: "Desktop Chrome",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: [
    {
      command: "node e2e/mock-api/start.mjs",
      url: `${mockApiUrl}/api/v1/`,
      reuseExistingServer: !process.env.CI,
      timeout: 15000,
    },
    {
      command: "npx next build --webpack && npx next start -p 3005",
      url: "http://127.0.0.1:3005",
      reuseExistingServer: !process.env.CI,
      timeout: 180000,
      env: {
        API_INTERNAL_URL: mockApiUrl,
        NEXT_PUBLIC_API_URL: "",
      },
    },
  ],
});
