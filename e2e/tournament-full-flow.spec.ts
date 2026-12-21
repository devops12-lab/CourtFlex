import { expect, test } from "@playwright/test";

const ORGANIZER_EMAIL = process.env.E2E_ORGANIZER_EMAIL ?? "tourney.organizer@demo.courtflex.test";
const ORGANIZER_PASSWORD = process.env.E2E_ORGANIZER_PASSWORD ?? "Password123!";

test.describe("Tournament end-to-end flow (create, bracket, score, submit result)", () => {
  test("creates a new tournament and submits a tournament match result with zero 500 errors", async ({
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

    // 2. Create a new tournament via the UI (/organizer/tournaments/new)
    const uniqueName = `Playwright Open ${Date.now().toString().slice(-5)}`;
    await page.goto("/organizer/tournaments/new");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 20_000 });

    // Pick the first available venue from the SearchSelect listbox
    await page.getByRole("button", { name: /venue/i }).click();
    const firstOption = page.locator('[role="listbox"] [role="option"]').first();
    await expect(firstOption).toBeVisible({ timeout: 10_000 });
    await firstOption.click();

    // Select at least one court for the tournament (sr-only input inside custom label)
    const firstCourtCheckbox = page.getByRole("checkbox").first();
    await firstCourtCheckbox.check({ force: true });

    const nameInput = page.getByRole("textbox", { name: /^name$/i }).first();
    await nameInput.fill(uniqueName);

    const createResponsePromise = page.waitForResponse(
      (res) => res.url().includes("/api/v1/tournaments") && res.request().method() === "POST",
      { timeout: 20_000 },
    );

    const submitBtn = page.locator('button[type="submit"]').first();
    await submitBtn.click();

    const createRes = await createResponsePromise;
    expect([200, 201], `POST /tournaments returned ${createRes.status()}`).toContain(createRes.status());
    await page.waitForURL(/\/organizer\/tournaments\/.+/, { timeout: 20_000 });
    await expect(page.getByRole("heading", { name: uniqueName })).toBeVisible({ timeout: 15_000 });

    // 3. Open the active 100-player Singles tournament, find an open match, score it, and submit result
    await page.goto("/organizer/tournaments/courtflex-grand-singles-open-100");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 20_000 });

    // Fetch a scheduled match_id from the active 100-player Singles tournament via the authenticated API
    const matchId = await page.evaluate(async () => {
      const res = await fetch("/api/v1/tournaments/courtflex-grand-singles-open-100", {
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      const json = (await res.json()) as {
        data?: {
          matches?: Array<{
            bye?: boolean;
            winner_entry_id?: string | null;
            match?: { id: string; status: string } | null;
          }>;
        };
      };
      const playable = json.data?.matches?.find(
        (m) => m.match?.id && !m.bye && !m.winner_entry_id && m.match.status !== "completed",
      );
      return playable?.match?.id ?? json.data?.matches?.find((m) => m.match?.id)?.match?.id ?? null;
    });

    expect(matchId, "Expected at least one playable match_id in the 100-player tournament").toBeTruthy();

    await page.goto(`/organizer/matches/${matchId}`);
    await expect(page.locator("main")).toBeVisible({ timeout: 15_000 });

    // Submit the tournament match result (same endpoint that previously threw SQLite error 14 / 500)
    const submitStatus = await page.evaluate(async (id: string) => {
      const xsrf = document.cookie
        .split("; ")
        .find((c) => c.startsWith("XSRF-TOKEN="))
        ?.split("=")[1];
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(xsrf ? { "X-XSRF-TOKEN": decodeURIComponent(xsrf) } : {}),
      };

      const res = await fetch(`/api/v1/matches/${id}/submit-result`, {
        method: "POST",
        credentials: "include",
        headers,
        body: JSON.stringify({
          games: [
            { a: 11, b: 4 },
            { a: 11, b: 6 },
          ],
        }),
      });
      return { status: res.status, body: await res.text() };
    }, matchId!);

    expect(
      submitStatus.status,
      `POST /matches/${matchId}/submit-result returned ${submitStatus.status}: ${submitStatus.body}`,
    ).toBeLessThan(500);

    // Reload the match page & tournament bracket to confirm clean render after result submission
    await page.reload();
    await expect(page.locator("main")).toBeVisible();

    await page.goto("/organizer/tournaments/courtflex-grand-singles-open-100");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 20_000 });

    expect(serverErrors, `Unexpected 5xx responses: ${serverErrors.join(", ")}`).toEqual([]);
    expect(pageErrors, `Uncaught page errors: ${pageErrors.join(", ")}`).toEqual([]);
  });
});
