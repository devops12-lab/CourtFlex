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

test("Organizer Portal User Guide — Smooth SPA Navigation & Narration", async ({ page }, testInfo) => {
  const creds = loadDemoCredentials();
  const organizer = creds.organizer;

  const report: RoleExplorationReport = {
    role: "Organizer",
    generatedAt: new Date().toISOString(),
    accountName: organizer.name,
    accountEmail: organizer.email,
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
    "Step 1: Sign in as an Organizer to access the Organizer Dashboard",
    "Welcome to the CourtFlex Organizer Portal guide! Once you sign in with your organizer account, CourtFlex opens your dedicated event management hub.",
    { waitAfter: false },
  );
  await signInAs(page, organizer);
  await page.waitForTimeout(2200);

  await narrator.say(
    page,
    "Step 2: Organizer Dashboard — Track your clubs, upcoming sessions, and tournaments",
    "Here on your Organizer Dashboard, you can see a live snapshot of your pickleball communities, upcoming open play sessions, and active tournaments.",
  );

  // SPA click -> Open Play
  await clickNavLink(page, /^Open Play$/i);
  await narrator.say(
    page,
    "Step 3: Click 'Open Play' to view, edit, or host new drop-in sessions",
    "Click Open Play in the navigation menu to manage all of your drop-in sessions. You can check player sign-ups, open the live check-in queue, or host a brand new session.",
  );

  // SPA click -> Host / New session button if visible
  const hostBtn = page.getByRole("link", { name: /host|new session|create/i }).first();
  if (await hostBtn.isVisible().catch(() => false)) {
    await friendlyClick(page, hostBtn);
    await narrator.say(
      page,
      "Host a Session — Pick your venue, date, courts, skill level, and entry fee",
      "Creating a new session is simple: pick your club, choose the venue and court times, set your player cap and entry fee, and publish it so players can join immediately.",
    );
  }

  // SPA click -> Tournaments
  await clickNavLink(page, /^Tournaments$/i);
  await narrator.say(
    page,
    "Step 4: Click 'Tournaments' to organize competitions, brackets, and results",
    "Next, click Tournaments to manage your competitive events. Let's inspect how you can create or run a tournament right from this workspace.",
  );

  const newTourneyLink = page.getByRole("link", { name: /new tournament|create tournament/i }).first();
  if (await newTourneyLink.isVisible().catch(() => false)) {
    await friendlyClick(page, newTourneyLink);
    await narrator.say(
      page,
      "Create Tournament — Configure event details, dates, divisions, and registration",
      "From the Create Tournament form, set your tournament title, schedule, venue, and divisions. Once published, you can manage teams, generate brackets, and score matches all inside CourtFlex.",
    );
  }

  // SPA click -> Clubs
  await clickNavLink(page, /^Clubs$/i);
  await narrator.say(
    page,
    "Step 5: Click 'Clubs' to manage your community clubs and member rosters",
    "Click Clubs to oversee your pickleball communities, approve new members, configure membership plans, or start a new community club.",
  );

  // SPA click -> Payments
  await clickNavLink(page, /^Payments$/i);
  await narrator.say(
    page,
    "Step 6: Click 'Payments' to track session fee collections and revenue",
    "Under Payments, keep an eye on entry fees collected across your sessions and clubs so your accounting stays clean and organized.",
  );

  // SPA click -> Profile
  await clickNavLink(page, /^Profile$/i);
  await narrator.say(
    page,
    "Step 7: Click 'Profile' to manage your organizer details and sign out",
    "Finally, open Profile to update your organizer information or sign out safely. Thanks for organizing with CourtFlex!",
  );

  narrator.save("organizer");
  await saveRoleVideo(page, "organizer", "05-organizer-user-guide", testInfo);
});
