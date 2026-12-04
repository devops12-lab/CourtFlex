import { test } from "@playwright/test";
import {
  attachMonitors,
  clickNavLink,
  DOC_DEVICE,
  friendlyClick,
  loadDemoCredentials,
  NarrationRecorder,
  navigateLandingToLogin,
  recordStep,
  saveRoleReport,
  saveRoleVideo,
  signInAs,
  waitForSettle,
  type RoleExplorationReport,
} from "./doc-helpers";

test("Organizer Portal User Guide — Multi-Device SPA Navigation & Narration", async ({ page }, testInfo) => {
  const creds = loadDemoCredentials();
  const organizer = creds.organizer;
  const videoRel = `videos/${DOC_DEVICE}/05-organizer-user-guide.mp4`;

  const report: RoleExplorationReport = {
    role: "Organizer",
    device: DOC_DEVICE,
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

  // Always start on the CourtFlex Landing Page (/) first
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await waitForSettle(page, 900);
  await recordStep(page, report, "organizer", "00-landing-page.png", {
    feature: "Landing Page Entry to Organizer Sign-In",
    workflowTested: "Start on the CourtFlex landing page and open the unified Sign In screen",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 1: Start on the CourtFlex Landing Page and open 'Sign in'",
    "Welcome to the CourtFlex Organizer Portal guide! Start from the CourtFlex landing page and tap Sign In to reach the unified login screen.",
  );
  await navigateLandingToLogin(page);
  await narrator.say(
    page,
    "Sign in with your Organizer account to open the Organizer Dashboard",
    "Sign in with your approved organizer credentials, and CourtFlex automatically opens your dedicated event management hub.",
    { waitAfter: false },
  );
  await signInAs(page, organizer);
  await page.waitForTimeout(2000);

  await recordStep(page, report, "organizer", "01-organizer-dashboard.png", {
    feature: "Organizer Dashboard",
    workflowTested: "Review managed clubs, upcoming open play sessions, and tournaments",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 2: Organizer Dashboard — Track your clubs, upcoming sessions, and tournaments",
    "Here on your Organizer Dashboard, you can see a live snapshot of your pickleball communities, upcoming open play sessions, and active tournaments.",
  );

  // Open Play
  await clickNavLink(page, /^Open Play$/i, "/organizer/open-play");
  await recordStep(page, report, "organizer", "02-organizer-open-play.png", {
    feature: "Organizer Open Play Management",
    workflowTested: "View hosted open play sessions and participant queues",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 3: Open 'Open Play' to view, edit, or host new drop-in sessions",
    "Open Open Play in the navigation menu to manage all of your drop-in sessions. You can check player sign-ups, open the live check-in queue, or host a brand new session.",
  );

  const hostBtn = page.getByRole("link", { name: /host|new session|create/i }).first();
  if (await hostBtn.isVisible().catch(() => false)) {
    await friendlyClick(page, hostBtn);
    await recordStep(page, report, "organizer", "03-host-session-form.png", {
      feature: "Host New Open Play Session",
      workflowTested: "Inspect session creation form (venue, courts, skill level, entry fee)",
      video: videoRel,
    });
    await narrator.say(
      page,
      "Host a Session — Pick your venue, date, courts, skill level, and entry fee",
      "Creating a new session is simple: pick your club, choose the venue and court times, set your player cap and entry fee, and publish it so players can join immediately.",
    );
  }

  // Tournaments
  await clickNavLink(page, /^Tournaments$/i, "/organizer/tournaments");
  await recordStep(page, report, "organizer", "04-organizer-tournaments.png", {
    feature: "Organizer Tournaments",
    workflowTested: "View organized pickleball tournaments and management tools",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 4: Open 'Tournaments' to organize competitions, brackets, and results",
    "Next, open Tournaments to manage your competitive events. Let's inspect how you can create or run a tournament right from this workspace.",
  );

  const newTourneyLink = page.getByRole("link", { name: /new tournament|create tournament/i }).first();
  if (await newTourneyLink.isVisible().catch(() => false)) {
    await friendlyClick(page, newTourneyLink);
    await recordStep(page, report, "organizer", "05-create-tournament.png", {
      feature: "Create Tournament Form",
      workflowTested: "Inspect tournament setup form (title, schedule, venue, divisions)",
      video: videoRel,
    });
    await narrator.say(
      page,
      "Create Tournament — Configure event details, dates, divisions, and registration",
      "From the Create Tournament form, set your tournament title, schedule, venue, and divisions. Once published, you can manage teams, generate brackets, and score matches all inside CourtFlex.",
    );
  }

  // Clubs
  await clickNavLink(page, /^Clubs$/i, "/organizer/clubs");
  await recordStep(page, report, "organizer", "06-organizer-clubs.png", {
    feature: "Community Clubs & Roster",
    workflowTested: "Oversee managed community clubs, memberships, and plans",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 5: Open 'Clubs' to manage your community clubs and member rosters",
    "Open Clubs to oversee your pickleball communities, approve new members, configure membership plans, or start a new community club.",
  );

  // Payments
  await clickNavLink(page, /^Payments$/i, "/organizer/payments");
  await recordStep(page, report, "organizer", "07-organizer-payments.png", {
    feature: "Organizer Payments & Collections",
    workflowTested: "Track session entry fee collections and club payment records",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 6: Open 'Payments' to track session fee collections and revenue",
    "Under Payments, keep an eye on entry fees collected across your sessions and clubs so your accounting stays clean and organized.",
  );

  // Profile
  await clickNavLink(page, /^Profile$/i, "/organizer/profile");
  await recordStep(page, report, "organizer", "08-organizer-profile.png", {
    feature: "Organizer Profile & Sign Out",
    workflowTested: "Review organizer profile settings and sign-out controls",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 7: Open 'Profile' to manage your organizer details and sign out",
    "Finally, open Profile to update your organizer information or sign out safely. Thanks for organizing with CourtFlex!",
  );

  narrator.save("organizer");
  await saveRoleReport("organizer", report);
  await saveRoleVideo(page, "organizer", "05-organizer-user-guide", testInfo);
});
