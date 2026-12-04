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

test("Owner Portal User Guide — Multi-Device SPA Navigation & Narration", async ({ page }, testInfo) => {
  const creds = loadDemoCredentials();
  const owner = creds.owner;
  const videoRel = `videos/${DOC_DEVICE}/03-owner-user-guide.mp4`;

  const report: RoleExplorationReport = {
    role: "Owner",
    device: DOC_DEVICE,
    generatedAt: new Date().toISOString(),
    accountName: owner.name,
    accountEmail: owner.email,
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
  await recordStep(page, report, "owner", "00-landing-page.png", {
    feature: "Landing Page Entry to Owner Sign-In",
    workflowTested: "Start on the CourtFlex landing page and open the unified Sign In screen",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 1: Start on the CourtFlex Landing Page and open 'Sign in'",
    "Welcome to the CourtFlex Owner Portal guide! Every session starts on the CourtFlex landing page. Tap Sign In in the top bar—or open the menu on mobile and tablet—to go to the unified sign-in screen.",
  );
  await navigateLandingToLogin(page);
  await narrator.say(
    page,
    "Sign in with your Venue Owner account to open the Owner Portal",
    "Enter your venue owner email and password, then tap Sign In. CourtFlex recognizes your owner role and takes you straight to your facility dashboard.",
    { waitAfter: false },
  );
  await signInAs(page, owner);
  await page.waitForTimeout(2000);

  // If landed on Venue Picker, click into the demo venue
  if (page.url().includes("/owner/venues")) {
    await recordStep(page, report, "owner", "01-venue-picker.png", {
      feature: "Owner Venue Picker",
      workflowTested: "Select a managed pickleball venue from the Venue Picker",
      video: videoRel,
    });
    const venueCard = page.locator('a[href*="/owner/v/"]').first();
    if (await venueCard.isVisible().catch(() => false)) {
      await friendlyClick(page, venueCard);
    }
  }

  const venueMatch = page.url().match(/\/owner\/v\/([^/?#]+)/);
  const venueSlug = venueMatch ? venueMatch[1] : "courtflex-demo-club";
  const baseVenue = `/owner/v/${venueSlug}`;

  await recordStep(page, report, "owner", "02-today-court-board.png", {
    feature: "Today's Court Board",
    workflowTested: "Monitor active courts, upcoming bookings, walk-in shortcut, and daily totals",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 2: Today's Court Board — Monitor live courts, walk-ins, and daily collections",
    "This is your Today view for CourtFlex Demo Club. It gives you a real-time Court Board showing active courts, upcoming bookings, a quick New Walk-in button, and total payments collected today.",
  );

  // Bookings
  await clickNavLink(page, /^Bookings$/i, `${baseVenue}/bookings`);
  await recordStep(page, report, "owner", "03-bookings.png", {
    feature: "Venue Bookings & Walk-ins",
    workflowTested: "Manage facility booking schedule, walk-in reservations, and payment statuses",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 3: Open 'Bookings' to manage the calendar, walk-ins, and payment status",
    "Open Bookings to see your full schedule grid. From here, you can create walk-in reservations, verify customer payments, or cancel bookings in a couple of taps.",
  );

  // Courts
  await clickNavLink(page, /^Courts$/i, `${baseVenue}/courts`);
  await recordStep(page, report, "owner", "04-courts.png", {
    feature: "Court Management",
    workflowTested: "View facility courts, statuses, and schedule configuration",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 4: Open 'Courts' to configure court schedules, closures, and hourly rates",
    "Next, open Courts to manage your facility's playing surfaces. Let's open a court to see how operating hours and peak pricing are configured.",
  );
  const courtLink = page.locator('a[href*="/courts/"]').first();
  if (await courtLink.isVisible().catch(() => false)) {
    await friendlyClick(page, courtLink);
    await recordStep(page, report, "owner", "05-court-detail.png", {
      feature: "Court Operating Hours & Pricing Rules",
      workflowTested: "Inspect weekly operating hours and peak/off-peak hourly pricing rules",
      video: videoRel,
    });
    await narrator.say(
      page,
      "Court Detail — Customize weekly operating hours and peak/off-peak price rules",
      "Inside any court's settings, you can adjust weekly operating hours and define custom peak or off-peak pricing rules. CourtFlex automatically calculates exact booking totals on the server.",
    );
  }

  // Open play
  await clickNavLink(page, /^Open play$/i, `${baseVenue}/open-play`);
  await recordStep(page, report, "owner", "06-open-play.png", {
    feature: "Venue Open Play Management",
    workflowTested: "Schedule and manage drop-in sessions and player check-ins",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 5: Open 'Open play' to host and run drop-in sessions at your venue",
    "Open Open Play to schedule venue-hosted sessions, manage player check-ins, and run court rotation queues smoothly.",
  );

  // Payments
  await clickNavLink(page, /^Payments$/i, `${baseVenue}/payments`);
  await recordStep(page, report, "owner", "07-payments.png", {
    feature: "Payments & Daily Revenue Ledger",
    workflowTested: "Inspect revenue totals, payment methods, and outstanding balances",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 6: Open 'Payments' to review daily revenue, payment methods, and balances",
    "Under Payments, you get a complete financial ledger broken down by payment method, collected totals, and any remaining balances due.",
  );

  // Staff
  await clickNavLink(page, /^Staff$/i, `${baseVenue}/staff`);
  await recordStep(page, report, "owner", "08-staff.png", {
    feature: "Staff & Role Assignments",
    workflowTested: "View team members and role-based permissions for Manager and Front Desk staff",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 7: Open 'Staff' to add team members and assign Manager or Front Desk roles",
    "Open Staff to invite your team and assign role-based permissions—like Manager or Front Desk—so every staff member only sees the tools they need.",
  );

  // Settings
  await clickNavLink(page, /^Settings$/i, `${baseVenue}/settings`);
  await recordStep(page, report, "owner", "09-settings.png", {
    feature: "Venue Storefront Settings",
    workflowTested: "Inspect facility profile, address, amenities, and payment method settings",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 8: Open 'Settings' to update your facility profile, amenities, and storefront",
    "In Settings, keep your venue name, address, amenities, and public storefront details up to date so players can easily discover your courts.",
  );

  // Plan & billing
  await clickNavLink(page, /Plan & billing|Billing|Subscription/i, `${baseVenue}/subscription`);
  await recordStep(page, report, "owner", "10-subscription.png", {
    feature: "Facility Plan & Billing",
    workflowTested: "Review active CourtFlex subscription tier, entitlements, and invoices",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 9: Open 'Plan & billing' to check your subscription status and invoices",
    "Finally, open Plan and Billing to review your active CourtFlex facility plan, check billing history, or upgrade as your venue grows. That's the Owner Portal—built to run your whole venue from any screen!",
  );

  narrator.save("owner");
  await saveRoleReport("owner", report);
  await saveRoleVideo(page, "owner", "03-owner-user-guide", testInfo);
});
