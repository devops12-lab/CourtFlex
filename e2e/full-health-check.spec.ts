import { expect, test } from "@playwright/test";

const ORGANIZER_EMAIL = process.env.E2E_ORGANIZER_EMAIL ?? "tourney.organizer@demo.courtflex.test";
const ORGANIZER_PASSWORD = process.env.E2E_ORGANIZER_PASSWORD ?? "Password123!";

test.describe("Full Frontend & Backend Health Check", () => {
  test("verifies sidebar, Open Play, scorer endpoints, tournament leaderboard, call players, and zero 500/page errors", async ({
    page,
    context,
  }) => {
    const serverErrors: string[] = [];
    const clientApiErrors: string[] = [];
    const pageErrors: string[] = [];
    const consoleErrors: string[] = [];

    page.on("response", (res) => {
      if (res.url().includes("/api/")) {
        if (res.status() >= 500) {
          serverErrors.push(`${res.status()} ${res.request().method()} ${res.url()}`);
        } else if (res.status() >= 400 && !res.url().includes("/auth/me")) {
          clientApiErrors.push(`${res.status()} ${res.request().method()} ${res.url()}`);
        }
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    // 1. Login as Organizer
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/login");
    await page.getByLabel(/email/i).fill(ORGANIZER_EMAIL);
    await page.getByLabel(/password/i).fill(ORGANIZER_PASSWORD);
    await page.getByRole("button", { name: /sign in/i }).click();
    await page.waitForURL(/\/(organizer|home)/, { timeout: 20_000 });

    // 2. Verify redesigned collapsible sidebar on desktop
    const sidebar = page.locator("aside[data-collapsed]").first();
    await expect(sidebar).toBeVisible({ timeout: 15_000 });
    const collapseBtn = page.getByRole("button", { name: /collapse sidebar/i });
    if (await collapseBtn.isVisible()) {
      await collapseBtn.click();
      await expect(sidebar).toHaveAttribute("data-collapsed", "true");
      await page.getByRole("button", { name: /expand sidebar/i }).click();
      await expect(sidebar).toHaveAttribute("data-collapsed", "false");
    }

    // 3. Verify Sync API status & bootstrap health
    const syncHealth = await page.evaluate(async () => {
      const statusRes = await fetch("/api/v1/sync/status?device_id=pw-health-check", {
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      const bootRes = await fetch("/api/v1/sync/bootstrap?device_id=pw-health-check&platform=web", {
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      return {
        statusCode: statusRes.status,
        bootCode: bootRes.status,
      };
    });
    expect(syncHealth.statusCode, "GET /api/v1/sync/status failed").toBe(200);
    expect(syncHealth.bootCode, "GET /api/v1/sync/bootstrap failed").toBe(200);

    // 4. Verify Open Play list & Create Session page
    await page.goto("/organizer/sessions");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 15_000 });

    await page.goto("/organizer/sessions/new");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 15_000 });

    // Check eligible-scorers endpoint on any existing open play session
    const sessionCheck = await page.evaluate(async () => {
      const listRes = await fetch("/api/v1/open-play?scope=upcoming", {
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      if (!listRes.ok) return { listStatus: listRes.status, sessionId: null, scorersStatus: null };
      const json = (await listRes.json()) as { data?: Array<{ id: string }> };
      const firstId = json.data?.[0]?.id ?? null;
      if (!firstId) return { listStatus: listRes.status, sessionId: null, scorersStatus: null };
      const scorersRes = await fetch(`/api/v1/open-play/${firstId}/eligible-scorers`, {
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      return { listStatus: listRes.status, sessionId: firstId, scorersStatus: scorersRes.status };
    });
    expect(sessionCheck.listStatus).toBe(200);
    if (sessionCheck.scorersStatus !== null) {
      expect([200, 403]).toContain(sessionCheck.scorersStatus);
    }

    // 5. Verify Tournament detail, Leaderboard tab, and Call players button
    await page.goto("/organizer/tournaments/courtflex-grand-singles-open-100");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 20_000 });

    const leaderboardTab = page.getByRole("tab", { name: /leaderboard/i });
    await expect(leaderboardTab).toBeVisible({ timeout: 15_000 });
    await leaderboardTab.click();
    await expect(page.getByRole("heading", { name: /tournament leaderboard/i })).toBeVisible({
      timeout: 10_000,
    });

    // Switch back to Draw and open a match sheet to verify Call players button
    await page.getByRole("tab", { name: /draw/i }).click();
    const matchBtn = page.locator('[aria-label*="Open match details"]').first();
    if (await matchBtn.isVisible({ timeout: 5_000 }).catch(() => false)) {
      await matchBtn.click();
      await expect(page.getByRole("button", { name: /^(open match|view match)$/i })).toBeVisible({
        timeout: 10_000,
      });
      await expect(page.getByRole("button", { name: /^call players$/i })).toBeVisible({
        timeout: 10_000,
      });
    }

    // 6. Quick offline navigation smoke test (must not crash with uncaught pageerror)
    await context.setOffline(true);
    await page.goto("/organizer/tournaments").catch(() => undefined);
    await context.setOffline(false);

    // Log diagnostics if any warnings occurred
    if (clientApiErrors.length > 0) {
      console.log("Client 4xx API responses:", clientApiErrors);
    }
    if (consoleErrors.length > 0) {
      console.log("Console errors:", consoleErrors);
    }

    expect(serverErrors, `Backend 5xx errors: ${serverErrors.join("; ")}`).toEqual([]);
    expect(pageErrors, `Uncaught frontend page errors: ${pageErrors.join("; ")}`).toEqual([]);
  });
});
