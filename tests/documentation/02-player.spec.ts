import { test } from "@playwright/test";
import {
  attachMonitors,
  clickNavLink,
  friendlyClick,
  loadDemoCredentials,
  NarrationRecorder,
  saveRoleVideo,
  signInAs,
  waitForSettle,
  type RoleExplorationReport,
} from "./doc-helpers";

test("Player Portal User Guide — Smooth SPA Navigation & Narration", async ({ page }, testInfo) => {
  const creds = loadDemoCredentials();
  const player = creds.player;

  const report: RoleExplorationReport = {
    role: "Player",
    generatedAt: new Date().toISOString(),
    accountName: player.name,
    accountEmail: player.email,
    pages: [],
    workflows: [],
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
  };
  attachMonitors(page, report);
  const narrator = new NarrationRecorder();

  // Sign in (only initial load; everything after login is pure SPA click navigation)
  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await waitForSettle(page, 600);
  await narrator.say(
    page,
    "Step 1: Sign in on the unified CourtFlex login page",
    "Hey there! Let's walk through how to use the CourtFlex Player Portal. Start by entering your email and password on the sign-in page, then click Sign In. CourtFlex automatically takes you straight to your player dashboard.",
    { waitAfter: false },
  );
  await signInAs(page, player);
  await page.waitForTimeout(2500);

  await narrator.say(
    page,
    "Step 2: Your Player Home Dashboard — Quick actions, next games, and clubs",
    "Welcome to your Player Home screen! At a glance, you can see your upcoming matches, quick shortcuts to book a court or join open play, and the clubs you follow.",
  );

  // SPA click -> Find courts
  await clickNavLink(page, /Find courts/i);
  await narrator.say(
    page,
    "Step 3: Click 'Find courts' to discover venues and reserve a court",
    "To book a court, click Find Courts in your navigation menu. You can browse nearby venues, check amenities, and click directly into a venue to reserve a time slot.",
  );

  // SPA click -> Venue -> Book
  const venueLink = page.locator('a[href*="/venues/"]').first();
  if (await venueLink.isVisible().catch(() => false)) {
    await friendlyClick(page, venueLink);
    const bookLink = page.locator('a[href*="/book"]').first();
    if (await bookLink.isVisible().catch(() => false)) {
      await friendlyClick(page, bookLink);
      await narrator.say(
        page,
        "Step 4: Select your date, court, and open time slot to book",
        "Here on the booking screen, choose your preferred date, pick an available court, and tap an open time slot. Once you confirm, your reservation and payment status appear immediately under My Bookings.",
      );
      const slotBtn = page
        .locator("button:not([disabled])")
        .filter({ hasText: /\b\d{1,2}:\d{2}\s*(AM|PM)?\b/i })
        .first();
      if (await slotBtn.isVisible().catch(() => false)) {
        await friendlyClick(page, slotBtn);
        await page.waitForTimeout(800);
      }
    }
  }

  // SPA click -> My bookings
  await clickNavLink(page, /My bookings/i);
  await narrator.say(
    page,
    "Step 5: Click 'My bookings' to track booking codes, schedules, and payments",
    "Click My Bookings anytime to view your upcoming and past reservations. Clicking any booking shows your check-in code, payment status, and cancellation options.",
  );

  // SPA click -> Open play
  await clickNavLink(page, /Open play/i);
  await narrator.say(
    page,
    "Step 6: Click 'Open play' to join drop-in pickleball sessions",
    "Want to meet new players? Click Open Play to browse upcoming social and competitive sessions, see remaining spots, and join with a single click.",
  );

  // SPA click -> Clubs
  await clickNavLink(page, /^Clubs$/i);
  await narrator.say(
    page,
    "Step 7: Click 'Clubs' to explore and join local pickleball communities",
    "Under Clubs, you can discover local pickleball communities, view club schedules, and manage your memberships.",
  );

  // SPA click -> Matches
  await clickNavLink(page, /^Matches$/i);
  await narrator.say(
    page,
    "Step 8: Click 'Matches' to review match history and log live scores",
    "Click Matches to track your singles and doubles match history, check verified scores, or start logging a new game.",
  );

  // SPA click -> Rankings
  await clickNavLink(page, /^Rankings$/i);
  await narrator.say(
    page,
    "Step 9: Click 'Rankings' to check your standing on the leaderboard",
    "In Rankings, you can filter leaderboards across your city, province, country, and clubs to see where you stand.",
  );

  // SPA click -> Tournaments
  await clickNavLink(page, /^Tournaments$/i);
  await narrator.say(
    page,
    "Step 10: Click 'Tournaments' to browse events and register",
    "Under Tournaments, you can explore upcoming competitions, inspect divisions, and sign up to compete.",
  );

  // SPA click -> Profile & games
  await clickNavLink(page, /Profile/i);
  await narrator.say(
    page,
    "Step 11: Click 'Profile' to update your details, skill level, or sign out",
    "Finally, open your Profile to review your player stats, edit your bio and home location, and safely sign out when you're finished on a shared device. Have a great game on CourtFlex!",
  );

  narrator.save("player");
  await saveRoleVideo(page, "player", "02-player-user-guide", testInfo);
});
