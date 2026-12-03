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

test("Owner Portal User Guide — Smooth SPA Navigation & Narration", async ({ page }, testInfo) => {
  const creds = loadDemoCredentials();
  const owner = creds.owner;

  const report: RoleExplorationReport = {
    role: "Owner",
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

  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await waitForSettle(page, 600);
  await narrator.say(
    page,
    "Step 1: Sign in as a Venue Owner to access the Owner Portal",
    "Welcome to the CourtFlex Owner Portal guide! After signing in with your owner account on the unified login page, CourtFlex takes you straight to your venues.",
    { waitAfter: false },
  );
  await signInAs(page, owner);
  await page.waitForTimeout(2200);

  // Click Metro Pickleball Club card on Venue Picker (pure SPA click!)
  await narrator.say(
    page,
    "Step 2: Choose the facility you want to manage from the Venue Picker",
    "If you operate more than one pickleball facility, you'll land on the Venue Picker. Simply click Metro Pickleball Club to open its operations dashboard.",
  );
  const metroCard = page.getByRole("link", { name: /Metro Pickleball Club/i }).first();
  if (await metroCard.isVisible().catch(() => false)) {
    await friendlyClick(page, metroCard);
  }

  await narrator.say(
    page,
    "Step 3: Today's Court Board — Monitor live courts, walk-ins, and daily collections",
    "This is your Today view. It gives you a real-time Court Board showing which courts are active right now, upcoming bookings, a quick New Walk-in button, and total payments collected today.",
  );

  // SPA click -> Bookings
  await clickNavLink(page, /^Bookings$/i);
  await narrator.say(
    page,
    "Step 4: Click 'Bookings' to manage the calendar, walk-ins, and payment status",
    "Click Bookings in the left sidebar to see your full schedule grid. From here, you can create walk-in reservations, verify customer payments, or cancel bookings in a couple of clicks.",
  );

  // SPA click -> Courts
  await clickNavLink(page, /^Courts$/i);
  await narrator.say(
    page,
    "Step 5: Click 'Courts' to configure court schedules, closures, and hourly rates",
    "Next, click Courts to manage your facility's playing surfaces. Let's open a court to see how operating hours and peak pricing are configured.",
  );
  const courtLink = page.locator('a[href*="/courts/"]').first();
  if (await courtLink.isVisible().catch(() => false)) {
    await friendlyClick(page, courtLink);
    await narrator.say(
      page,
      "Court Detail — Customize weekly operating hours and peak/off-peak price rules",
      "Inside any court's settings, you can adjust weekly operating hours and define custom peak or off-peak pricing rules. CourtFlex automatically calculates exact booking totals on the server.",
    );
  }

  // SPA click -> Open play
  await clickNavLink(page, /^Open play$/i);
  await narrator.say(
    page,
    "Step 6: Click 'Open play' to host and run drop-in sessions at your venue",
    "Click Open Play to schedule venue-hosted sessions, manage player check-ins, and run court rotation queues smoothly.",
  );

  // SPA click -> Payments
  await clickNavLink(page, /^Payments$/i);
  await narrator.say(
    page,
    "Step 7: Click 'Payments' to review daily revenue, payment methods, and balances",
    "Under Payments, you get a complete financial ledger broken down by payment method, collected totals, and any remaining balances due.",
  );

  // SPA click -> Staff
  await clickNavLink(page, /^Staff$/i);
  await narrator.say(
    page,
    "Step 8: Click 'Staff' to add team members and assign Manager or Front Desk roles",
    "Click Staff to invite your team and assign role-based permissions—like Manager or Front Desk—so every staff member only sees the tools they need.",
  );

  // SPA click -> Settings
  await clickNavLink(page, /^Settings$/i);
  await narrator.say(
    page,
    "Step 9: Click 'Settings' to update your facility profile, amenities, and storefront",
    "In Settings, keep your venue name, address, amenities, and public storefront details up to date so players can easily discover your courts.",
  );

  // SPA click -> Plan & billing
  await clickNavLink(page, /Plan & billing/i);
  await narrator.say(
    page,
    "Step 10: Click 'Plan & billing' to check your subscription status and invoices",
    "Finally, click Plan and Billing to review your active CourtFlex facility plan, check billing history, or upgrade as your venue grows. That's the Owner Portal—built to run your whole night from one screen!",
  );

  narrator.save("owner");
  await saveRoleVideo(page, "owner", "03-owner-user-guide", testInfo);
});
