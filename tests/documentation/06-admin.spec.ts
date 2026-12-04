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

test("Admin Portal User Guide — Multi-Device SPA Navigation & Narration", async ({ page }, testInfo) => {
  const creds = loadDemoCredentials();
  const admin = creds.admin;
  const videoRel = `videos/${DOC_DEVICE}/06-admin-user-guide.mp4`;

  const report: RoleExplorationReport = {
    role: "Admin",
    device: DOC_DEVICE,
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

  // Always start on the CourtFlex Landing Page (/) first
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await waitForSettle(page, 900);
  await recordStep(page, report, "admin", "00-landing-page.png", {
    feature: "Landing Page Entry to Admin Sign-In",
    workflowTested: "Start on the CourtFlex landing page and open the unified Sign In screen",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 1: Start on the CourtFlex Landing Page and open 'Sign in'",
    "Welcome to the CourtFlex Super Admin Portal guide. Start from the CourtFlex landing page and tap Sign In—or go directly to slash admin slash login—to open the unified sign-in screen.",
  );
  await navigateLandingToLogin(page);
  await narrator.say(
    page,
    "Sign in with your Super Admin account to open the Platform Dashboard",
    "Enter your Super Admin email and password, then tap Sign In. CourtFlex automatically routes administrators straight into the platform governance dashboard.",
    { waitAfter: false },
  );
  await signInAs(page, admin);
  await page.waitForTimeout(2000);

  await recordStep(page, report, "admin", "01-admin-dashboard.png", {
    feature: "Admin Platform Dashboard",
    workflowTested: "Review platform KPIs, venues, users, and subscription revenue metrics",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 2: Admin Dashboard — Platform-wide KPIs, venues, users, and billing health",
    "Here on the Admin Dashboard, you get a complete platform overview—active venues, registered players, pending organizer requests, and subscription revenue metrics.",
  );

  // Venues
  await clickNavLink(page, /^Venues$/i, "/admin/venues");
  await recordStep(page, report, "admin", "02-admin-venues.png", {
    feature: "Platform Venues Oversight",
    workflowTested: "Inspect all registered pickleball facilities and tenant statuses",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 3: Open 'Venues' to monitor all registered pickleball facilities",
    "Open Venues to inspect every court facility on CourtFlex, check their plan status, or tap into any venue for detailed tenant controls.",
  );
  const venueRow = page.locator('a[href^="/admin/venues/"]').first();
  if (await venueRow.isVisible().catch(() => false)) {
    await friendlyClick(page, venueRow);
    await recordStep(page, report, "admin", "03-admin-venue-detail.png", {
      feature: "Venue Tenant Detail",
      workflowTested: "Inspect tenant details, subscription, and administrative actions (read-only)",
      video: videoRel,
    });
    await page.waitForTimeout(600);
  }

  // Clubs
  await clickNavLink(page, /^Clubs$/i, "/admin/clubs");
  await recordStep(page, report, "admin", "04-admin-clubs.png", {
    feature: "Community Clubs Administration",
    workflowTested: "Review all platform community clubs and member counts",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 4: Open 'Clubs' to oversee player communities across the platform",
    "Under Clubs, administrators can review all community clubs, member counts, and hosted activity.",
  );

  // Users
  await clickNavLink(page, /^Users$/i, "/admin/users");
  await recordStep(page, report, "admin", "05-admin-users.png", {
    feature: "Platform User Management",
    workflowTested: "Search and review player, owner, staff, and organizer accounts (read-only)",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 5: Open 'Users' to search and manage player, owner, staff, and organizer accounts",
    "Open Users to search across all accounts on the platform, verify account status, and review user roles.",
  );

  // Organizers
  await clickNavLink(page, /^Organizers$/i, "/admin/organizers");
  await recordStep(page, report, "admin", "06-admin-organizers.png", {
    feature: "Organizer Application Approvals",
    workflowTested: "Inspect organizer applications queue and approval workflow",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 6: Open 'Organizers' to review and approve organizer applications",
    "In Organizers, you can review incoming organizer applications and approve qualified community leaders to host sessions and tournaments.",
  );

  // Billing
  await clickNavLink(page, /^Billing$/i, "/admin/billing");
  await recordStep(page, report, "admin", "07-admin-billing.png", {
    feature: "Platform Billing & Plans",
    workflowTested: "Review subscription tiers and platform billing overview",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 7: Open 'Billing' to manage facility, organizer, and player subscription plans",
    "Next, open Billing to configure subscription tiers and track overall platform billing.",
  );

  // Subscription payments
  await clickNavLink(page, /Subscription payments/i, "/admin/billing?tab=payments");
  await recordStep(page, report, "admin", "08-admin-subscription-payments.png", {
    feature: "Subscription Invoice Verification",
    workflowTested: "Inspect submitted subscription invoice payment proofs",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 8: Open 'Subscription payments' to verify submitted invoice payment proofs",
    "Under Subscription Payments, administrators review incoming payment proofs and verify invoices cleanly.",
  );

  // Payment channels
  await clickNavLink(page, /Payment channels/i, "/admin/payment-channels");
  await recordStep(page, report, "admin", "09-admin-payment-channels.png", {
    feature: "Platform Payment Channels",
    workflowTested: "Inspect e-wallet, bank account, and QRPH receiving configuration (read-only)",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 9: Open 'Payment channels' to inspect e-wallets, bank accounts, and QRPH setup",
    "Open Payment Channels to view your configured e-wallets, bank accounts, and QRPH receiving details.",
  );

  // Competition
  await clickNavLink(page, /^Competition$/i, "/admin/competition");
  await recordStep(page, report, "admin", "10-admin-competition.png", {
    feature: "Competition Governance",
    workflowTested: "Monitor platform tournaments, matches, and leaderboard integrity",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 10: Open 'Competition' to oversee platform tournaments, matches, and rankings",
    "In Competition, monitor active tournaments, match activity, and leaderboard integrity across the platform.",
  );

  // Advertisements
  await clickNavLink(page, /^Advertisements$/i, "/admin/advertisements");
  await recordStep(page, report, "admin", "11-admin-advertisements.png", {
    feature: "Advertisements Management",
    workflowTested: "Inspect promotional banners and placement schedules",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 11: Open 'Advertisements' to manage promotional banners and placements",
    "Open Advertisements to manage promotional banners displayed to players across CourtFlex.",
  );

  // Announcements
  await clickNavLink(page, /^Announcements$/i, "/admin/announcements");
  await recordStep(page, report, "admin", "12-admin-announcements.png", {
    feature: "System Announcements",
    workflowTested: "Inspect platform-wide announcement composer and active notices",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 12: Open 'Announcements' to publish system-wide notices to users",
    "Under Announcements, broadcast important maintenance updates or platform news to all portals.",
  );

  // Backups
  await clickNavLink(page, /^Backups$/i, "/admin/backups");
  await recordStep(page, report, "admin", "13-admin-backups.png", {
    feature: "Database Backups & Schedules",
    workflowTested: "Inspect automated backup schedules and backup history (read-only)",
    video: videoRel,
    notes: "Inspected read-only by policy to protect live data.",
  });
  await narrator.say(
    page,
    "Step 13: Open 'Backups' to inspect scheduled database backups and history",
    "Open Backups to verify automated daily, weekly, and monthly database backups. Always exercise caution before running any restore operation.",
  );

  // Audit log
  await clickNavLink(page, /Audit log/i, "/admin/audit");
  await recordStep(page, report, "admin", "14-admin-audit-log.png", {
    feature: "Security Audit Log",
    workflowTested: "Inspect administrative activity and security audit trail",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 14: Open 'Audit log' to review the security and administrative activity trail",
    "The Audit Log keeps a transparent record of administrative actions for accountability and security.",
  );

  // Settings
  await clickNavLink(page, /^Settings$/i, "/admin/settings");
  await recordStep(page, report, "admin", "15-admin-settings.png", {
    feature: "Platform & SMTP Settings",
    workflowTested: "Inspect system preferences and email delivery settings (read-only)",
    video: videoRel,
    notes: "Inspected read-only by policy.",
  });
  await narrator.say(
    page,
    "Step 15: Open 'Settings' to configure SMTP email delivery and platform preferences",
    "Finally, under Settings, Super Admins configure SMTP email delivery, toggle email verification, and maintain official platform information. That completes our Super Admin walkthrough!",
  );

  narrator.save("admin");
  await saveRoleReport("admin", report);
  await saveRoleVideo(page, "admin", "06-admin-user-guide", testInfo);
});
