import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/documentation",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 300_000,
  expect: { timeout: 15_000 },
  outputDir: "./docs/user-guide/test-results/artifacts",
  reporter: [
    ["list"],
    ["json", { outputFile: "./docs/user-guide/test-results/playwright-results.json" }],
  ],
  use: {
    ...devices["Desktop Chrome"],
    channel: "chrome",
    baseURL: "http://localhost:5174",
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
    video: {
      mode: "on",
      size: { width: 1920, height: 1080 },
    },
    screenshot: "only-on-failure",
    trace: "off",
  },
});
