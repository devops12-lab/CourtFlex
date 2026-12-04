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

test("Staff Portal User Guide — Multi-Device SPA Navigation & Narration", async ({ page }, testInfo) => {
  const creds = loadDemoCredentials();
  const staff = creds.staff;
  const videoRel = `videos/${DOC_DEVICE}/04-staff-user-guide.mp4`;

  const report: RoleExplorationReport = {
    role: "Staff",
    device: DOC_DEVICE,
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

  // Always start on the CourtFlex Landing Page (/) first
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await waitForSettle(page, 900);
  await recordStep(page, report, "staff", "00-landing-page.png", {
    feature: "Landing Page Entry to Staff Sign-In",
    workflowTested: "Start on the CourtFlex landing page and open the unified Sign In screen",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 1: Start on the CourtFlex Landing Page and open 'Sign in'",
    "Hey! Welcome to the CourtFlex Staff Portal guide. Start on the CourtFlex landing page and tap Sign In to open the unified login page.",
  );
  await navigateLandingToLogin(page);
  await narrator.say(
    page,
    "Sign in with your Staff account to open the Front Desk Portal",
    "Enter your assigned staff email and password. CourtFlex automatically detects your Front Desk role and routes you directly to your venue's Staff workspace.",
    { waitAfter: false },
  );
  await signInAs(page, staff);
  await page.waitForTimeout(2000);

  if (page.url().includes("/staff/venues")) {
    await recordStep(page, report, "staff", "01-staff-venue-picker.png", {
      feature: "Staff Venue Picker",
      workflowTested: "Select assigned venue from the Staff Venue Picker",
      video: videoRel,
    });
    const venueCard = page.locator('a[href*="/staff/v/"]').first();
    if (await venueCard.isVisible().catch(() => false)) {
      await friendlyClick(page, venueCard);
    }
  }

  const venueMatch = page.url().match(/\/staff\/v\/([^/?#]+)/);
  const venueSlug = venueMatch ? venueMatch[1] : "courtflex-demo-club";
  const baseStaff = `/staff/v/${venueSlug}`;

  await recordStep(page, report, "staff", "02-staff-today.png", {
    feature: "Front Desk Today View",
    workflowTested: "Verify role-scoped Staff navigation and Today's Court Board",
    video: videoRel,
    notes: "Owner-only links (Courts pricing, Staff, Settings, Plan & billing) are hidden by RBAC.",
  });
  await narrator.say(
    page,
    "Step 2: Focused Staff Navigation — Only your authorized front-desk tools appear",
    "Notice the clean navigation menu. As Front Desk staff, you have direct access to Today, Bookings, Open Play, Matches, Tournaments, and Profile—while owner-only tools like court pricing, staff management, settings, and billing are safely hidden.",
  );

  // Bookings
  await clickNavLink(page, /^Bookings$/i, `${baseStaff}/bookings`);
  await recordStep(page, report, "staff", "03-staff-bookings.png", {
    feature: "Front Desk Bookings & Walk-ins",
    workflowTested: "Inspect booking list, walk-in creation, check-in, and on-site payment recording",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 3: Open 'Bookings' to book walk-in players, verify arrivals, and take on-site payments",
    "Open Bookings to view today's schedule. You can quickly book walk-in players, check in arriving guests, and record on-site cash or digital payments right at the counter.",
  );

  // Open play
  await clickNavLink(page, /^Open play$/i, `${baseStaff}/open-play`);
  await recordStep(page, report, "staff", "04-staff-open-play.png", {
    feature: "Open Play Check-in Desk",
    workflowTested: "Inspect active drop-in sessions and participant check-in controls",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 4: Open 'Open play' to approve players and manage session check-ins",
    "Under Open Play, you can see active drop-in sessions, approve player requests, and check participants in as they arrive at the facility.",
  );

  // Matches
  await clickNavLink(page, /^Matches$/i, `${baseStaff}/matches`);
  await recordStep(page, report, "staff", "05-staff-matches.png", {
    feature: "Venue Match Scoring",
    workflowTested: "View active court matchups and live match scoring tools",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 5: Open 'Matches' to view and record live match scores",
    "Need to help score a game? Open Matches to inspect live court matchups and record scores accurately.",
  );

  // Tournaments
  await clickNavLink(page, /^Tournaments$/i, `${baseStaff}/tournaments`);
  await recordStep(page, report, "staff", "06-staff-tournaments.png", {
    feature: "Venue Tournament Schedules",
    workflowTested: "Inspect ongoing facility tournament schedules",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 6: Open 'Tournaments' to check active venue tournament schedules",
    "Open Tournaments to keep track of ongoing facility tournaments and direct players to the right courts.",
  );

  // Profile
  await clickNavLink(page, /Profile|Your profile/i, "/staff/profile");
  await recordStep(page, report, "staff", "07-staff-profile.png", {
    feature: "Staff Profile & Shift Sign-Out",
    workflowTested: "Review staff account profile and sign-out controls",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 7: Open 'Profile' to manage your account and sign out at the end of your shift",
    "At the end of your shift, open your Profile to review your account details and make sure you sign out—especially on a shared front-desk device. You're all set to run the desk smoothly!",
  );

  narrator.save("staff");
  await saveRoleReport("staff", report);
  await saveRoleVideo(page, "staff", "04-staff-user-guide", testInfo);
});
