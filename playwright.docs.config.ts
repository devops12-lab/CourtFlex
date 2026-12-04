import { defineConfig, devices } from "@playwright/test";

export type DocDeviceKey = "desktop" | "mobile" | "tablet" | "laptop";

const DEVICE_PROFILES: Record<
  DocDeviceKey,
  {
    viewport: { width: number; height: number };
    isMobile: boolean;
    hasTouch: boolean;
    userAgent?: string;
  }
> = {
  desktop: {
    viewport: { width: 1920, height: 1080 },
    isMobile: false,
    hasTouch: false,
  },
  laptop: {
    viewport: { width: 1280, height: 800 },
    isMobile: false,
    hasTouch: false,
  },
  tablet: {
    viewport: { width: 820, height: 1180 },
    isMobile: false,
    hasTouch: true,
    userAgent:
      "Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  },
  mobile: {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  },
};

const rawDevice = (process.env.DOC_DEVICE || "desktop").toLowerCase();
const deviceKey: DocDeviceKey =
  rawDevice === "mobile" || rawDevice === "tablet" || rawDevice === "laptop" ? rawDevice : "desktop";
const profile = DEVICE_PROFILES[deviceKey];

export default defineConfig({
  testDir: "./tests/documentation",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 300_000,
  expect: { timeout: 15_000 },
  outputDir: `./docs/user-guide/test-results/${deviceKey}/artifacts`,
  reporter: [
    ["list"],
    ["json", { outputFile: `./docs/user-guide/test-results/${deviceKey}/playwright-results.json` }],
  ],
  use: {
    ...devices["Desktop Chrome"],
    channel: "chrome",
    baseURL: process.env.DOC_BASE_URL || "http://localhost:5174",
    viewport: profile.viewport,
    isMobile: profile.isMobile,
    hasTouch: profile.hasTouch,
    ...(profile.userAgent ? { userAgent: profile.userAgent } : {}),
    deviceScaleFactor: 1,
    video: {
      mode: "on",
      size: profile.viewport,
    },
    screenshot: "only-on-failure",
    trace: "off",
  },
});
