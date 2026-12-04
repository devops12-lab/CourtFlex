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

test("Player Portal User Guide — Multi-Device SPA Navigation & Narration", async ({ page }, testInfo) => {
  const creds = loadDemoCredentials();
  const player = creds.player;
  const videoRel = `videos/${DOC_DEVICE}/02-player-user-guide.mp4`;

  const report: RoleExplorationReport = {
    role: "Player",
    device: DOC_DEVICE,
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

  // Always start on the CourtFlex Landing Page (/) first
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await waitForSettle(page, 900);
  await recordStep(page, report, "player", "00-landing-page.png", {
    feature: "Landing Page Entry (Sign In or Join CourtFlex)",
    workflowTested: "Start on the CourtFlex landing page and click Sign in or Join CourtFlex",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 1: Start on the CourtFlex Landing Page and tap 'Sign in' or 'Join CourtFlex'",
    "Hey there! Welcome to the CourtFlex Player Portal guide. Always start from the CourtFlex landing page. If you're new, tap Join CourtFlex to create a player account—or if you already have an account, tap Sign In to open the login screen.",
  );
  await navigateLandingToLogin(page, { preferJoinOnCompact: true });
  await recordStep(page, report, "player", "01-login.png", {
    feature: "Unified Player Sign-In",
    workflowTested: "Enter player email and password on the unified login screen",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 2: Enter your email and password to sign in to the Player Portal",
    "Now enter your registered email address and password, then tap Sign In. CourtFlex automatically takes you straight to your Player Home dashboard.",
    { waitAfter: false },
  );
  await signInAs(page, player);
  await page.waitForTimeout(2000);

  await recordStep(page, report, "player", "02-player-home.png", {
    feature: "Player Home Dashboard",
    workflowTested: "Inspect upcoming games, quick actions, and followed clubs",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 2: Your Player Home Dashboard — Quick actions, next games, and clubs",
    "Welcome to your Player Home screen! At a glance, you can see your upcoming matches, quick shortcuts to book a court or join open play, and the clubs you follow.",
  );

  // Find courts
  await clickNavLink(page, /Find courts|Courts/i, "/courts");
  await recordStep(page, report, "player", "03-find-courts.png", {
    feature: "Find Courts",
    workflowTested: "Browse nearby pickleball venues from the Player Portal",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 3: Open 'Find courts' to discover venues and reserve a court",
    "To book a court, tap Find Courts in your navigation menu. You can browse nearby venues, check amenities, and open a venue to reserve a time slot.",
  );

  // Venue -> Book
  const venueLink = page.locator('a[href*="/venues/"]').first();
  if (await venueLink.isVisible().catch(() => false)) {
    await friendlyClick(page, venueLink);
    const bookLink = page.locator('a[href*="/book"]').first();
    if (await bookLink.isVisible().catch(() => false)) {
      await friendlyClick(page, bookLink);
      await recordStep(page, report, "player", "04-book-court-slots.png", {
        feature: "Court Booking Slot Selection",
        workflowTested: "Select date, court, and open time slot on venue booking page",
        video: videoRel,
      });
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
        await page.waitForTimeout(700);
      }
    }
  }

  // My bookings
  await clickNavLink(page, /My bookings|Bookings/i, "/bookings");
  await recordStep(page, report, "player", "05-my-bookings.png", {
    feature: "My Bookings",
    workflowTested: "Review upcoming and past court reservations and check-in codes",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 5: Open 'My bookings' to track booking codes, schedules, and payments",
    "Open My Bookings anytime to view your upcoming and past reservations. Tapping any booking shows your check-in code, payment status, and cancellation options.",
  );

  // Open play
  await clickNavLink(page, /Open play/i, "/open-play");
  await recordStep(page, report, "player", "06-open-play.png", {
    feature: "Open Play Sessions",
    workflowTested: "Browse drop-in pickleball sessions and check available spots",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 6: Open 'Open play' to join drop-in pickleball sessions",
    "Want to meet new players? Open Open Play to browse upcoming social and competitive sessions, see remaining spots, and join with a single tap.",
  );

  // Clubs
  await clickNavLink(page, /^Clubs$/i, "/clubs");
  await recordStep(page, report, "player", "07-clubs.png", {
    feature: "Community Clubs",
    workflowTested: "Explore local pickleball communities and club memberships",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 7: Open 'Clubs' to explore and join local pickleball communities",
    "Under Clubs, you can discover local pickleball communities, view club schedules, and manage your memberships.",
  );

  // Matches
  await clickNavLink(page, /^Matches$/i, "/matches");
  await recordStep(page, report, "player", "08-matches.png", {
    feature: "Match History & Live Scoring",
    workflowTested: "Inspect singles/doubles match history and scoring controls",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 8: Open 'Matches' to review match history and log live scores",
    "Open Matches to track your singles and doubles match history, check verified scores, or start logging a new game.",
  );

  // Rankings
  await clickNavLink(page, /^Rankings$/i, "/rankings");
  await recordStep(page, report, "player", "09-rankings.png", {
    feature: "Regional Leaderboards",
    workflowTested: "Filter player rankings across city, province, country, and clubs",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 9: Open 'Rankings' to check your standing on the leaderboard",
    "In Rankings, you can filter leaderboards across your city, province, country, and clubs to see where you stand.",
  );

  // Tournaments
  await clickNavLink(page, /^Tournaments$/i, "/tournaments");
  await recordStep(page, report, "player", "10-tournaments.png", {
    feature: "Player Tournaments",
    workflowTested: "Browse upcoming tournaments, divisions, and registration options",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 10: Open 'Tournaments' to browse events and register",
    "Under Tournaments, you can explore upcoming competitions, inspect divisions, and sign up to compete.",
  );

  // Profile
  await clickNavLink(page, /Profile|^Me$/i, "/me");
  await recordStep(page, report, "player", "11-profile.png", {
    feature: "Player Profile & Sign Out",
    workflowTested: "Inspect player stats, account settings, and sign-out controls",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 11: Open 'Profile' to update your details, skill level, or sign out",
    "Finally, open your Profile to review your player stats, edit your bio and home location, and safely sign out when you're finished on a shared device. Have a great game on CourtFlex!",
  );

  narrator.save("player");
  await saveRoleReport("player", report);
  await saveRoleVideo(page, "player", "02-player-user-guide", testInfo);
});
