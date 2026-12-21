import { expect, test } from "@playwright/test";

const ORGANIZER_EMAIL = process.env.E2E_ORGANIZER_EMAIL ?? "tourney.organizer@demo.courtflex.test";
const ORGANIZER_PASSWORD = process.env.E2E_ORGANIZER_PASSWORD ?? "Password123!";

test.describe("100-player Singles & Doubles tournaments", () => {
  test("organizer can open and start 100-player singles and doubles tournaments without 500 errors", async ({
    page,
  }) => {
    const serverErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("response", (res) => {
      if (res.url().includes("/api/") && res.status() >= 500) {
        serverErrors.push(`${res.status()} ${res.request().method()} ${res.url()}`);
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    // 1. Sign in as Organizer
    await page.goto("/login");
    await page.getByLabel(/email/i).fill(ORGANIZER_EMAIL);
    await page.getByLabel(/password/i).fill(ORGANIZER_PASSWORD);
    await page.getByRole("button", { name: /sign in/i }).click();
    await page.waitForURL(/\/(organizer|home)/, { timeout: 20_000 });

    // 2. Test both 100-player Singles and 100-player (50-pair) Doubles tournaments
    for (const slug of [
      "courtflex-grand-singles-open-100",
      "courtflex-grand-doubles-classic-100",
    ]) {
      await page.goto(`/organizer/tournaments/${slug}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 20_000 });

      const startBtn = page.getByRole("button", { name: /start tournament|make the draw|start draw/i }).first();
      if (await startBtn.isVisible({ timeout: 4_000 }).catch(() => false)) {
        const startResponsePromise = page.waitForResponse(
          (res) => res.url().includes("/tournaments/") && res.url().endsWith("/start"),
          { timeout: 30_000 },
        );
        await startBtn.click();

        // Confirm dialog if present
        const confirmBtn = page
          .getByRole("dialog")
          .getByRole("button", { name: /start|confirm|make/i })
          .first();
        if (await confirmBtn.isVisible({ timeout: 2_000 }).catch(() => false)) {
          await confirmBtn.click();
        }

        const startRes = await startResponsePromise;
        expect(startRes.status(), `POST /start for ${slug} returned ${startRes.status()}`).toBe(200);
      }

      // Verify bracket/draw or active tournament content is rendered cleanly
      await expect(page.locator("main")).toBeVisible();
    }

    expect(serverErrors, `Unexpected 5xx responses: ${serverErrors.join(", ")}`).toEqual([]);
    expect(pageErrors, `Uncaught page errors: ${pageErrors.join(", ")}`).toEqual([]);
  });
});
