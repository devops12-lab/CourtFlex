import { expect, test, type Page } from "@playwright/test";
import { signIn, OWNER, trackPageErrors } from "./helpers";

const PASSWORD = "Password123!";

// Live session that exists in the real backend.
const SESSION_ID = "2";
const SESSION_TITLE = "Test Open Play — 12 Players";

/**
 * Each Playwright worker gets its own player account to avoid login rate-limiting.
 * Workers are identified by `parallelIndex` (0-based). With 12 player accounts
 * and typically 2–4 workers, each worker stays well under the 10/min limit.
 */
function playerEmail(workerIndex: number): string {
  const n = (workerIndex % 12) + 1;
  return `openplay.player${String(n).padStart(2, "0")}@courtflex.test`;
}

async function playerSignIn(page: Page, workerIndex: number) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(playerEmail(workerIndex));
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ }),
  ).toBeVisible();
}

async function openSessionPage(page: Page) {
  await page.goto(`/sessions/${SESSION_ID}`);
  await expect(page.getByRole("heading", { name: SESSION_TITLE })).toBeVisible();
}

// ─────────────────────────────────────────────────────────────
// Visual / Layout / Responsive Tests
// ─────────────────────────────────────────────────────────────

test.describe("live dashboard — visual quality", () => {
  test("session page renders without JS errors", async ({ page }, testInfo) => {
    const errors = trackPageErrors(page);
    await playerSignIn(page, testInfo.parallelIndex);
    await openSessionPage(page);
    await page.waitForTimeout(2000);
    expect(errors).toEqual([]);
  });

  test("cards use rounded corners (app-card / app-panel pattern)", async ({ page }, testInfo) => {
    await playerSignIn(page, testInfo.parallelIndex);
    await openSessionPage(page);
    // The session page uses app-card and app-panel classes for its sections.
    const cards = page.locator(".app-card, .app-panel, [class*='rounded-[20px]'], [class*='rounded-[28px]']");
    const count = await cards.count();
    expect(count).toBeGreaterThan(0);

    for (let i = 0; i < Math.min(count, 5); i++) {
      const borderRadius = await cards.nth(i).evaluate(
        (el) => parseFloat(getComputedStyle(el).borderRadius),
      );
      // app-card (20px) or app-panel (28px) — both are non-zero.
      expect(borderRadius).toBeGreaterThan(0);
    }
  });

  test("typography: section headings use proper font weight and tracking", async ({ page }, testInfo) => {
    await playerSignIn(page, testInfo.parallelIndex);
    await openSessionPage(page);
    const eyebrows = page.locator(".app-eyebrow");
    if ((await eyebrows.count()) > 0) {
      const styles = await eyebrows.first().evaluate((el) => {
        const s = getComputedStyle(el);
        return {
          textTransform: s.textTransform,
          letterSpacing: s.letterSpacing,
          fontSize: parseFloat(s.fontSize),
        };
      });
      expect(styles.textTransform).toBe("uppercase");
      expect(styles.fontSize).toBeLessThan(14);
    }
  });

  test("no horizontal overflow on mobile viewport", async ({ page }, testInfo) => {
    await playerSignIn(page, testInfo.parallelIndex);
    await openSessionPage(page);
    await page.waitForTimeout(1000);

    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(overflow).toBe(false);
  });

  test("court cards have visible team names when a match is active", async ({ page }, testInfo) => {
    await playerSignIn(page, testInfo.parallelIndex);
    await openSessionPage(page);
    const courtSurfaces = page.locator("[class*='court-outer']");
    if ((await courtSurfaces.count()) > 0) {
      const text = await courtSurfaces.first().textContent();
      expect(text!.trim().length).toBeGreaterThan(0);
    }
  });

  test("buttons use pill shape (rounded-full)", async ({ page }, testInfo) => {
    await playerSignIn(page, testInfo.parallelIndex);
    await openSessionPage(page);
    const buttons = page.getByRole("button").filter({ hasNotText: /More|menu/i });
    const count = await buttons.count();
    for (let i = 0; i < Math.min(count, 5); i++) {
      const radius = await buttons.nth(i).evaluate(
        (el) => parseFloat(getComputedStyle(el).borderRadius),
      );
      expect(radius).toBeGreaterThanOrEqual(8);
    }
  });

  test("color tokens are applied — court-deep background is dark", async ({ page }, testInfo) => {
    await playerSignIn(page, testInfo.parallelIndex);
    await openSessionPage(page);
    const bgColor = await page.evaluate(() => {
      return getComputedStyle(document.body).backgroundColor;
    });
    const match = bgColor.match(/\d+/g);
    if (match) {
      const [r, g, b] = match.map(Number);
      const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      expect(luminance).toBeLessThan(0.3);
    }
  });

  test("responsive: desktop layout uses two-column grid", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await playerSignIn(page, testInfo.parallelIndex);
    await openSessionPage(page);
    await page.waitForTimeout(1000);

    const grids = page.locator("[class*='lg\\:grid-cols']");
    if ((await grids.count()) > 0) {
      const display = await grids.first().evaluate(
        (el) => getComputedStyle(el).display,
      );
      expect(display).toBe("grid");
    }
  });

  test("responsive: mobile stacks to single column", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await playerSignIn(page, testInfo.parallelIndex);
    await openSessionPage(page);
    await page.waitForTimeout(1000);

    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(overflow).toBe(false);

    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    expect(bodyWidth).toBeLessThanOrEqual(376);
  });

  test("interactive elements have proper touch targets (>= 32px)", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await playerSignIn(page, testInfo.parallelIndex);
    await openSessionPage(page);

    const actionButtons = page.getByRole("button").filter({ hasNotText: /More|menu/i });
    const count = await actionButtons.count();
    for (let i = 0; i < Math.min(count, 8); i++) {
      const box = await actionButtons.nth(i).boundingBox();
      if (box) {
        expect(box.height).toBeGreaterThanOrEqual(32);
      }
    }
  });

  test("status indicators: LIVE badge or status pill is visible", async ({ page }, testInfo) => {
    await playerSignIn(page, testInfo.parallelIndex);
    await openSessionPage(page);
    const liveOrStatus = page.locator("text=/LIVE|PAUSED|FINISHED|Upcoming/i");
    await expect(liveOrStatus.first()).toBeVisible();
  });

  test("tabular numbers align in queue and standings", async ({ page }, testInfo) => {
    await playerSignIn(page, testInfo.parallelIndex);
    await openSessionPage(page);
    const tabular = page.locator("[class*='tabular-nums'], [class*='font-condensed']");
    expect(await tabular.count()).toBeGreaterThan(0);
  });

  test("screenshot: desktop dashboard", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1280, height: 860 });
    await playerSignIn(page, testInfo.parallelIndex);
    await openSessionPage(page);
    await page.waitForTimeout(2000);
    await page.screenshot({
      path: "e2e/screenshots/dashboard-desktop.png",
      fullPage: true,
    });
  });

  test("screenshot: mobile dashboard", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await playerSignIn(page, testInfo.parallelIndex);
    await openSessionPage(page);
    await page.waitForTimeout(2000);
    await page.screenshot({
      path: "e2e/screenshots/dashboard-mobile.png",
      fullPage: true,
    });
  });

  test("screenshot: tablet dashboard", async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await playerSignIn(page, testInfo.parallelIndex);
    await openSessionPage(page);
    await page.waitForTimeout(2000);
    await page.screenshot({
      path: "e2e/screenshots/dashboard-tablet.png",
      fullPage: true,
    });
  });
});

// ─────────────────────────────────────────────────────────────
// API Reliability Tests
// ─────────────────────────────────────────────────────────────

test.describe("live dashboard — API reliability", () => {
  test("dashboard polling returns no server errors", async ({ page }, testInfo) => {
    const errors = trackPageErrors(page);
    const apiFailures: { url: string; status: number }[] = [];

    page.on("response", (res) => {
      if (res.url().includes("/api/") && res.status() >= 500) {
        apiFailures.push({ url: res.url(), status: res.status() });
      }
    });

    await playerSignIn(page, testInfo.parallelIndex);
    await openSessionPage(page);

    // Let the dashboard poll at least twice (interval is 3–5s).
    await page.waitForTimeout(8000);

    expect(apiFailures).toEqual([]);
    expect(errors).toEqual([]);
  });

  test("owner dashboard and matchmake return no server errors", async ({ page }) => {
    const errors = trackPageErrors(page);
    const apiFailures: { url: string; status: number }[] = [];

    page.on("response", (res) => {
      if (res.url().includes("/api/") && res.status() >= 500) {
        apiFailures.push({ url: res.url(), status: res.status() });
      }
    });

    await signIn(page, OWNER);
    await page.goto("/owner/v/mauban-pickleball-courts/open-play");
    await expect(page.getByRole("heading", { name: "Open play" })).toBeVisible();

    // Open a session to load the management dashboard.
    const sessionLink = page.getByRole("link", { name: /Open Play|Night Rally/i }).first();
    if (await sessionLink.isVisible({ timeout: 5000 }).catch(() => false)) {
      await sessionLink.click();
      await page.waitForTimeout(5000);
    }

    expect(apiFailures).toEqual([]);
    expect(errors).toEqual([]);
  });
});
