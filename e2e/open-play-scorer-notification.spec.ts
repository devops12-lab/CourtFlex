import { expect, test } from "@playwright/test";

const HOST_EMAIL = "tourney.organizer@demo.courtflex.test";
const REFEREE_EMAIL = "tourney.player001@demo.courtflex.test";
const PASSWORD = "Password123!";

async function login(page: import("@playwright/test").Page, email: string, password: string) {
  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/(organizer|home)/, { timeout: 25_000, waitUntil: "commit" });
}

test.describe("Open Play Referee/Scorer Notification & Auto-Record Flow", () => {
  test("host assigns referee, starts match without redirect, referee clicks notification -> live scorer -> submits -> leaderboard auto-records", async ({
    browser,
  }) => {
    test.setTimeout(240_000);
    const serverErrors: string[] = [];
    const pageErrors: string[] = [];

    const hostCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const refCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });

    const hostPage = await hostCtx.newPage();
    const refPage = await refCtx.newPage();

    for (const p of [hostPage, refPage]) {
      p.on("response", (res) => {
        if (res.url().includes("/api/") && res.status() >= 500) {
          serverErrors.push(`${res.status()} ${res.request().method()} ${res.url()}`);
        }
      });
      p.on("pageerror", (err) => pageErrors.push(err.message));
    }

    try {
      // 1. Login Host & Referee in parallel
      await Promise.all([
        login(hostPage, HOST_EMAIL, PASSWORD),
        login(refPage, REFEREE_EMAIL, PASSWORD),
      ]);

      // Fetch Referee's user id + name from their own session
      const refMe = await refPage.evaluate(async () => {
        const res = await fetch("/api/v1/me", { credentials: "include", headers: { Accept: "application/json" } });
        const json = (await res.json()) as { data?: { id: string; name: string } };
        return json.data!;
      });
      expect(refMe.id).toBeTruthy();

      // 2. Host creates a fresh singles Open Play session, adds 2 players, checks them in, and starts the session
      const setup = await hostPage.evaluate(async (refUserId: string) => {
        const xsrfCookie = document.cookie
          .split("; ")
          .find((c) => c.startsWith("XSRF-TOKEN="))
          ?.split("=")[1];
        const headers: Record<string, string> = {
          Accept: "application/json",
          "Content-Type": "application/json",
          ...(xsrfCookie ? { "X-XSRF-TOKEN": decodeURIComponent(xsrfCookie) } : {}),
        };

        // Pick an organizer club or personal host + first active venue with courts
        const clubsRes = await fetch("/api/v1/discovery/clubs?type=venue", { credentials: "include", headers });
        const clubsJson = (await clubsRes.json()) as { data?: Array<{ id: string; accepts_community_sessions?: boolean }> };
        const venue = clubsJson.data?.find((c) => c.accepts_community_sessions !== false) ?? clubsJson.data?.[0];
        if (!venue) throw new Error("No active venue found");

        const start = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
        start.setUTCHours(10, 0, 0, 0);
        const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);

        const courtsRes = await fetch(
          `/api/v1/venues/${venue.id}/court-options?starts_at=${encodeURIComponent(start.toISOString())}&ends_at=${encodeURIComponent(end.toISOString())}`,
          { credentials: "include", headers },
        );
        const courtsJson = (await courtsRes.json()) as { data?: Array<{ id: string; available: boolean }> };
        const court = courtsJson.data?.find((c) => c.available) ?? courtsJson.data?.[0];
        if (!court) throw new Error("No available court found");

        const meRes = await fetch("/api/v1/me", { credentials: "include", headers });
        const meJson = (await meRes.json()) as { data?: { id: string } };

        const createRes = await fetch("/api/v1/open-play", {
          method: "POST",
          credentials: "include",
          headers,
          body: JSON.stringify({
            organizer_type: "personal",
            organizer_id: meJson.data!.id,
            venue_id: venue.id,
            court_ids: [court.id],
            title: `PW Scorer E2E ${Date.now().toString().slice(-5)}`,
            description: "Playwright referee notification & auto-record test",
            session_type: "open_play",
            skill_level: "all",
            starts_at: start.toISOString(),
            ends_at: end.toISOString(),
            registration_deadline: start.toISOString(),
            capacity: 8,
            fee: "0",
            member_fee: "0",
            members_only: false,
            play_mode: "singles",
            team_mode: "ad_hoc",
          }),
        });
        const createdJson = (await createRes.json()) as { data?: { id: string } };
        if (!createRes.ok || !createdJson.data?.id) {
          throw new Error(`Create session failed: ${createRes.status} ${JSON.stringify(createdJson)}`);
        }
        const sessionId = createdJson.data.id;

        // Find 2 players (excluding referee and host) to play the match
        const playersRes = await fetch(`/api/v1/open-play/${sessionId}/eligible-scorers`, {
          credentials: "include",
          headers,
        });
        const playersJson = (await playersRes.json()) as { data?: Array<{ id: string; name: string }> };
        const twoPlayers = (playersJson.data ?? [])
          .filter((p) => p.id !== refUserId && p.id !== meJson.data!.id)
          .slice(0, 2);
        if (twoPlayers.length < 2) throw new Error("Need at least 2 players for E2E");

        for (const p of twoPlayers) {
          const addRes = await fetch(`/api/v1/open-play/${sessionId}/participants`, {
            method: "POST",
            credentials: "include",
            headers,
            body: JSON.stringify({ player_id: p.id }),
          });
          if (!addRes.ok) {
            throw new Error(`Add participant failed: ${addRes.status} ${await addRes.text()}`);
          }
        }

        // Check in all participants & start session
        await fetch(`/api/v1/open-play/${sessionId}/participants/check-in-all`, {
          method: "POST",
          credentials: "include",
          headers,
        });
        await fetch(`/api/v1/open-play/${sessionId}/start`, {
          method: "POST",
          credentials: "include",
          headers,
        });

        return { sessionId, courtId: court.id, playerNames: twoPlayers.map((p) => p.name) };
      }, refMe.id);

      // 3. Host opens the Run Console
      const runUrl = `/organizer/sessions/${setup.sessionId}/run`;
      await hostPage.goto(runUrl, { waitUntil: "domcontentloaded" });
      await expect(hostPage.getByRole("button", { name: /^assign$/i }).first()).toBeVisible({ timeout: 20_000 });

      // Assign registered Referee user to Court 1 in Live Scorer mode via UI
      await hostPage.getByRole("button", { name: /^assign$/i }).first().click();
      await hostPage.getByPlaceholder(/search by name or email/i).fill(refMe.name.split(" ")[0]!);
      const refOption = hostPage.getByRole("button", { name: new RegExp(refMe.name, "i") }).first();
      await expect(refOption).toBeVisible({ timeout: 15_000 });
      await refOption.click();
      await hostPage.getByRole("button", { name: /save assignment/i }).click();
      await expect(hostPage.getByText(new RegExp(`Live Scorer.*${refMe.name}`, "i")).first()).toBeVisible({
        timeout: 15_000,
      });

      // 3b. Assigned Referee clicks the court-assignment notification BEFORE host starts match
      //     -> lands on /open-play/:sessionId/courts/:courtId/score waiting screen!
      await refPage.reload({ waitUntil: "domcontentloaded" });
      const preBellBtn = refPage.getByRole("button", { name: /notifications/i }).first();
      await expect(preBellBtn).toBeVisible({ timeout: 15_000 });
      await preBellBtn.click();

      const preNotifItem = refPage.getByText(/assigned as referee\/scorer for/i).first();
      await expect(preNotifItem).toBeVisible({ timeout: 15_000 });
      await preNotifItem.click();

      await refPage.waitForURL(new RegExp(`/open-play/${setup.sessionId}/courts/${setup.courtId}/score`), {
        timeout: 15_000,
        waitUntil: "commit",
      });
      await expect(refPage.getByText(/waiting for the host to start the match/i)).toBeVisible({
        timeout: 15_000,
      });

      // 4. Host clicks Start Match -> MUST NOT redirect to Live Scorer; button turns into Live · Playing!
      const startBtn = hostPage.getByRole("button", { name: /^start match$/i }).first();
      await expect(startBtn).toBeVisible({ timeout: 15_000 });
      await startBtn.click();

      // Verify host stays on Run Console (NOT redirected to /matches/...)
      await expect(hostPage.getByText(/Live · Playing/i).first()).toBeVisible({ timeout: 30_000 });
      expect(hostPage.url()).toContain(`/organizer/sessions/${setup.sessionId}/run`);

      // 5. Referee's waiting screen automatically redirects straight to Live Scorer (/matches/:id?session=:sessionId)!
      await refPage.waitForURL(new RegExp(`/matches/\\d+\\?session=${setup.sessionId}`), {
        timeout: 30_000,
        waitUntil: "commit",
      });

      // Also verify clicking the "Match live on ..." notification from the bell navigates to the exact same live scoring match!
      await refPage.goto("/home", { waitUntil: "domcontentloaded" });
      const bellBtn = refPage.getByRole("button", { name: /notifications/i }).first();
      await expect(bellBtn).toBeVisible({ timeout: 20_000 });
      await bellBtn.click();

      const notifItem = refPage.getByText(/match live on/i).first();
      await expect(notifItem).toBeVisible({ timeout: 20_000 });
      await notifItem.click();

      await refPage.waitForURL(new RegExp(`/matches/\\d+\\?session=${setup.sessionId}`), {
        timeout: 20_000,
        waitUntil: "commit",
      });

      // Also verify `/sessions/:id` shows the Assigned as Umpire / Live Scorer banner with Open Live Scorer button
      await refPage.goto(`/sessions/${setup.sessionId}`, { waitUntil: "domcontentloaded" });
      await expect(refPage.getByText(/assigned as umpire \/ live scorer/i)).toBeVisible({ timeout: 20_000 });
      const openScorerLink = refPage.getByRole("link", { name: /open live scorer/i }).first();
      await expect(openScorerLink).toBeVisible({ timeout: 15_000 });
      await openScorerLink.click();

      await refPage.waitForURL(new RegExp(`/matches/\\d+\\?session=${setup.sessionId}`), {
        timeout: 20_000,
        waitUntil: "commit",
      });

      // Verify the assigned referee actually has interactive Live Scorer controls on the match page!
      await expect(refPage.getByRole("button", { name: /undo last rally/i })).toBeVisible({ timeout: 20_000 });
      await expect(refPage.getByText(/end this match early\?/i)).toBeVisible({ timeout: 15_000 });

      // Extract matchId from URL and submit score as the assigned referee
      const matchId = /\/matches\/(\d+)/.exec(refPage.url())?.[1];
      expect(matchId).toBeTruthy();

      const submitStatus = await refPage.evaluate(async (id: string) => {
        const xsrfCookie = document.cookie
          .split("; ")
          .find((c) => c.startsWith("XSRF-TOKEN="))
          ?.split("=")[1];
        const res = await fetch(`/api/v1/matches/${id}/submit-result`, {
          method: "POST",
          credentials: "include",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
            ...(xsrfCookie ? { "X-XSRF-TOKEN": decodeURIComponent(xsrfCookie) } : {}),
          },
          body: JSON.stringify({ winner: 0, score: "11-5" }),
        });
        return res.status;
      }, matchId!);
      expect(submitStatus).toBe(200);

      // 6. Verify leaderboard has NOT recorded yet until Host confirms and clicks "Record Result"!
      const boardBefore = await hostPage.evaluate(async (sid: string) => {
        const res = await fetch(`/api/v1/open-play/${sid}/leaderboard`, {
          credentials: "include",
          headers: { Accept: "application/json" },
        });
        return (await res.json()) as { data?: { entries?: Array<{ wins: number; games: number }> } };
      }, setup.sessionId);
      expect(boardBefore.data?.entries?.[0]?.wins ?? 0, "Win must NOT be recorded before Host clicks Record Result").toBe(0);

      // Host sees submitted score "11-5" on Run Console and clicks "Record Result"
      await expect(hostPage.getByText(/score submitted/i).first()).toBeVisible({ timeout: 20_000 });
      await expect(hostPage.getByText("11-5").first()).toBeVisible({ timeout: 10_000 });
      await hostPage.getByRole("button", { name: /^record result$/i }).first().click();

      // Verify leaderboard NOW records 1 win & 1 game!
      await expect
        .poll(
          async () => {
            const board = await hostPage.evaluate(async (sid: string) => {
              const res = await fetch(`/api/v1/open-play/${sid}/leaderboard`, {
                credentials: "include",
                headers: { Accept: "application/json" },
              });
              return (await res.json()) as { data?: { entries?: Array<{ wins: number; games: number }> } };
            }, setup.sessionId);
            return board.data?.entries?.[0]?.wins ?? 0;
          },
          { timeout: 15_000, message: "Winner should have 1 recorded win after Host clicks Record Result" },
        )
        .toBe(1);

      // 7. Manual scoring flow: Host switches Court 1 to Manual mode with a tag, starts next match,
      //    verifies NO "Won" buttons exist, inputs scores (11 - 8), and clicks "Record Result"!
      await hostPage.getByRole("button", { name: /^assign$/i }).first().click();
      await hostPage.getByRole("button", { name: /manual scoring/i }).click();
      await hostPage.getByPlaceholder(/ref carlo|umpire|tag/i).fill("Ref Carlo");
      await hostPage.getByRole("button", { name: /save assignment/i }).click();
      await expect(hostPage.getByText(/Manual · Ref Carlo/i).first()).toBeVisible({ timeout: 15_000 });

      // Start the auto-generated next match on Court 1 (or assign players if court is open)
      const nextStartBtn = hostPage.getByRole("button", { name: /^start match$/i }).first();
      await expect(nextStartBtn).toBeVisible({ timeout: 20_000 });
      await nextStartBtn.click();

      await expect(hostPage.getByText(/enter final scores/i).first()).toBeVisible({ timeout: 20_000 });
      // Ensure old "Won" quick buttons are NOT shown in manual mode
      await expect(hostPage.getByRole("button", { name: /\bwon$/i })).toHaveCount(0);

      const scoreInputs = hostPage.locator('input[type="number"]');
      await expect(scoreInputs).toHaveCount(2);
      await scoreInputs.nth(0).fill("11");
      await scoreInputs.nth(1).fill("8");
      await hostPage.getByRole("button", { name: /^record result$/i }).first().click();

      // Verify second game is recorded (total games = 2 for top player)
      await expect
        .poll(
          async () => {
            const board = await hostPage.evaluate(async (sid: string) => {
              const res = await fetch(`/api/v1/open-play/${sid}/leaderboard`, {
                credentials: "include",
                headers: { Accept: "application/json" },
              });
              return (await res.json()) as { data?: { entries?: Array<{ wins: number; games: number }> } };
            }, setup.sessionId);
            return board.data?.entries?.[0]?.games ?? 0;
          },
          { timeout: 15_000, message: "Manual 11-8 match should record 2nd game to leaderboard" },
        )
        .toBe(2);

      expect(serverErrors, `Backend 5xx errors: ${serverErrors.join("; ")}`).toEqual([]);
      expect(pageErrors, `Uncaught frontend page errors: ${pageErrors.join("; ")}`).toEqual([]);
    } finally {
      await hostCtx.close();
      await refCtx.close();
    }
  });
});
