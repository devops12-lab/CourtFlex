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

test("Admin Portal User Guide — Smooth SPA Navigation & Narration", async ({ page }, testInfo) => {
  const creds = loadDemoCredentials();
  const admin = creds.admin;

  const report: RoleExplorationReport = {
    role: "Admin",
    generatedAt: new Date().toISOString(),
    accountName: admin.name,
    accountEmail: admin.email,
    pages: [],
    workflows: [],
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
  };
  attachMonitors(page, report);
  const narrator = new NarrationRecorder();

  await page.goto("/admin/login", { waitUntil: "domcontentloaded" });
  await waitForSettle(page, 600);
  await narrator.say(
    page,
    "Step 1: Sign in via /admin/login using your Super Admin account",
    "Welcome to the CourtFlex Super Admin Portal guide. Navigating to slash admin slash login brings you to the unified sign-in screen, and signing in with an administrator account opens the platform dashboard.",
    { waitAfter: false },
  );
  await signInAs(page, admin, { entryUrl: "/admin/login" });
  await page.waitForTimeout(2200);

  await narrator.say(
    page,
    "Step 2: Admin Dashboard — Platform-wide KPIs, venues, users, and billing health",
    "Here on the Admin Dashboard, you get a complete platform overview—active venues, registered players, pending organizer requests, and subscription revenue metrics.",
  );

  // SPA click -> Venues
  await clickNavLink(page, /^Venues$/i);
  await narrator.say(
    page,
    "Step 3: Click 'Venues' to monitor all registered pickleball facilities",
    "Click Venues in the sidebar to inspect every court facility on CourtFlex, check their plan status, or click into any venue for detailed tenant controls.",
  );
  const venueRow = page.locator('a[href^="/admin/venues/"]').first();
  if (await venueRow.isVisible().catch(() => false)) {
    await friendlyClick(page, venueRow);
    await page.waitForTimeout(900);
  }

  // SPA click -> Clubs
  await clickNavLink(page, /^Clubs$/i);
  await narrator.say(
    page,
    "Step 4: Click 'Clubs' to oversee player communities across the platform",
    "Under Clubs, administrators can review all community clubs, member counts, and hosted activity.",
  );

  // SPA click -> Users
  await clickNavLink(page, /^Users$/i);
  await narrator.say(
    page,
    "Step 5: Click 'Users' to search and manage player, owner, staff, and admin accounts",
    "Click Users to search across all accounts on the platform, verify account status, and review user roles.",
  );

  // SPA click -> Organizers
  await clickNavLink(page, /^Organizers$/i);
  await narrator.say(
    page,
    "Step 6: Click 'Organizers' to review and approve organizer applications",
    "In Organizers, you can review incoming organizer applications and approve qualified community leaders to host sessions and tournaments.",
  );

  // SPA click -> Billing
  await clickNavLink(page, /^Billing$/i);
  await narrator.say(
    page,
    "Step 7: Click 'Billing' to manage facility, organizer, and player subscription plans",
    "Next, click Billing to configure subscription tiers and track overall platform billing.",
  );

  // SPA click -> Subscription payments
  await clickNavLink(page, /Subscription payments/i);
  await narrator.say(
    page,
    "Step 8: Click 'Subscription payments' to verify submitted invoice payment proofs",
    "Under Subscription Payments, administrators review incoming payment proofs and verify invoices cleanly.",
  );

  // SPA click -> Payment channels
  await clickNavLink(page, /Payment channels/i);
  await narrator.say(
    page,
    "Step 9: Click 'Payment channels' to inspect e-wallets, bank accounts, and QRPH setup",
    "Click Payment Channels to view your configured e-wallets, bank accounts, and QRPH receiving details.",
  );

  // SPA click -> Competition
  await clickNavLink(page, /^Competition$/i);
  await narrator.say(
    page,
    "Step 10: Click 'Competition' to oversee platform tournaments, matches, and rankings",
    "In Competition, monitor active tournaments, match activity, and leaderboard integrity across the platform.",
  );

  // SPA click -> Advertisements
  await clickNavLink(page, /^Advertisements$/i);
  await narrator.say(
    page,
    "Step 11: Click 'Advertisements' to manage promotional banners and placements",
    "Click Advertisements to manage promotional banners displayed to players across CourtFlex.",
  );

  // SPA click -> Announcements
  await clickNavLink(page, /^Announcements$/i);
  await narrator.say(
    page,
    "Step 12: Click 'Announcements' to publish system-wide notices to users",
    "Under Announcements, broadcast important maintenance updates or platform news to all portals.",
  );

  // SPA click -> Backups
  await clickNavLink(page, /^Backups$/i);
  await narrator.say(
    page,
    "Step 13: Click 'Backups' to inspect scheduled database backups and history",
    "Click Backups to verify automated daily, weekly, and monthly database backups. Always exercise caution before running any restore operation.",
  );

  // SPA click -> Audit log
  await clickNavLink(page, /Audit log/i);
  await narrator.say(
    page,
    "Step 14: Click 'Audit log' to review the security and administrative activity trail",
    "The Audit Log keeps a transparent record of administrative actions for accountability and security.",
  );

  // SPA click -> Settings
  await clickNavLink(page, /^Settings$/i);
  await narrator.say(
    page,
    "Step 15: Click 'Settings' to configure SMTP email delivery and platform preferences",
    "Finally, under Settings, Super Admins configure SMTP email delivery, toggle email verification, and maintain official platform information. That completes our Super Admin walkthrough!",
  );

  narrator.save("admin");
  await saveRoleVideo(page, "admin", "06-admin-user-guide", testInfo);
});
