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

test("Staff Portal User Guide — Smooth SPA Navigation & Narration", async ({ page }, testInfo) => {
  const creds = loadDemoCredentials();
  const staff = creds.staff;

  const report: RoleExplorationReport = {
    role: "Staff",
    generatedAt: new Date().toISOString(),
    accountName: staff.name,
    accountEmail: staff.email,
    pages: [],
    workflows: [],
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
  };
  attachMonitors(page, report);
  const narrator = new NarrationRecorder();

  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await waitForSettle(page, 600);
  await narrator.say(
    page,
    "Step 1: Sign in with your Staff account to open the Front Desk Portal",
    "Hey! Welcome to the CourtFlex Staff Portal guide. When you sign in as a Front Desk team member, CourtFlex automatically routes you to the Staff workspace so you can focus on daily court operations.",
    { waitAfter: false },
  );
  await signInAs(page, staff);
  await page.waitForTimeout(2200);

  await narrator.say(
    page,
    "Step 2: Select your assigned venue from the Staff Venue Picker",
    "Pick the venue you're working at today—let's click Metro Pickleball Club to open your front-desk dashboard.",
  );
  const metroCard = page.getByRole("link", { name: /Metro Pickleball Club/i }).first();
  if (await metroCard.isVisible().catch(() => false)) {
    await friendlyClick(page, metroCard);
  }

  await narrator.say(
    page,
    "Step 3: Notice the focused Staff sidebar — Only your authorized front-desk tools appear",
    "Notice the left sidebar. As Front Desk staff, you have clean access to Today, Bookings, Open Play, Matches, Tournaments, and Profile—while owner-only tools like court pricing, staff management, settings, and billing are safely hidden.",
  );

  // SPA click -> Bookings
  await clickNavLink(page, /^Bookings$/i);
  await narrator.say(
    page,
    "Step 4: Click 'Bookings' to book walk-in players, verify arrivals, and take on-site payments",
    "Click Bookings to view today's schedule. You can quickly book walk-in players, check in arriving guests, and record on-site cash or digital payments right at the counter.",
  );

  // SPA click -> Open play
  await clickNavLink(page, /^Open play$/i);
  await narrator.say(
    page,
    "Step 5: Click 'Open play' to approve players and manage session check-ins",
    "Under Open Play, you can see active drop-in sessions, approve player requests, and check participants in as they arrive at the facility.",
  );

  // SPA click -> Matches
  await clickNavLink(page, /^Matches$/i);
  await narrator.say(
    page,
    "Step 6: Click 'Matches' to view and record live match scores",
    "Need to help score a game? Click Matches to open live court matchups and record scores accurately.",
  );

  // SPA click -> Tournaments
  await clickNavLink(page, /^Tournaments$/i);
  await narrator.say(
    page,
    "Step 7: Click 'Tournaments' to check active venue tournament schedules",
    "Click Tournaments to keep track of ongoing facility tournaments and direct players to the right courts.",
  );

  // SPA click -> Profile
  await clickNavLink(page, /^Profile$/i);
  await narrator.say(
    page,
    "Step 8: Click 'Profile' to manage your account and sign out at the end of your shift",
    "At the end of your shift, open your Profile to review your account details and make sure you sign out—especially on a shared front-desk computer. You're all set to run the desk smoothly!",
  );

  narrator.save("staff");
  await saveRoleVideo(page, "staff", "04-staff-user-guide", testInfo);
});
