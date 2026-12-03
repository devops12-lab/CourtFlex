import { defineConfig } from "@playwright/test";

// PWA behaviour only exists in the production build, so these specs run against
// `vite preview` rather than the dev server used by the main e2e config.
export default defineConfig({
  testDir: "./e2e-pwa",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 20_000 },
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:4173",
    channel: "chrome",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command:
        "pnpm --filter @courtflex/player build && pnpm --filter @courtflex/player preview -- --port 4173",
      url: "http://localhost:4173/manifest.webmanifest",
      reuseExistingServer: true,
      timeout: 180_000,
    },
  ],
});
