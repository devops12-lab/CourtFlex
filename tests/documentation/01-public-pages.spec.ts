import { test } from "@playwright/test";
import {
  attachMonitors,
  clickNavLink,
  DOC_DEVICE,
  friendlyClick,
  NarrationRecorder,
  recordStep,
  saveRoleReport,
  saveRoleVideo,
  smoothScroll,
  waitForSettle,
  type RoleExplorationReport,
} from "./doc-helpers";

test("Public Pages User Guide — Multi-Device SPA Navigation & Narration", async ({ page }, testInfo) => {
  const videoRel = `videos/${DOC_DEVICE}/01-public-pages-guide.mp4`;
  const report: RoleExplorationReport = {
    role: "Public",
    device: DOC_DEVICE,
    generatedAt: new Date().toISOString(),
    pages: [],
    workflows: [],
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
  };
  attachMonitors(page, report);
  const narrator = new NarrationRecorder();

  await page.goto("/", { waitUntil: "domcontentloaded" });
  await waitForSettle(page, 800);
  await recordStep(page, report, "public", "01-home.png", {
    feature: "Public Homepage",
    workflowTested: "Load public landing page and inspect booking overview",
    video: videoRel,
  });

  await narrator.say(
    page,
    "Welcome to CourtFlex — Discover courts, open play, and tournaments without signing in",
    "Hey everyone, welcome to CourtFlex! In this quick guide, I'll walk you through everything you can explore as a visitor before you even create an account. Here on the homepage, you can see how booking works in three simple steps: find a court, pick your time, and show your booking code at the venue.",
  );
  await smoothScroll(page, 2, 420);

  // Discover courts
  await clickNavLink(page, /Discover courts|Find courts|Courts/i, "/courts");
  await recordStep(page, report, "public", "02-courts-directory.png", {
    feature: "Court & Venue Discovery",
    workflowTested: "Open public courts directory and browse available pickleball venues",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 1: Open 'Discover courts' to search and filter pickleball venues",
    "To find a place to play, open Discover Courts. From here, you can search by venue name or city, filter by availability, indoor or outdoor surfaces, and switch between list and map views.",
  );

  // Interactive search demonstration
  const searchInput = page
    .locator('input[type="search"], input[placeholder*="Search" i], input[placeholder*="court" i], input[placeholder*="venue" i]')
    .first();
  if (await searchInput.isVisible().catch(() => false)) {
    await friendlyClick(page, searchInput);
    await searchInput.fill("Lapu");
    await waitForSettle(page, 600);
    await recordStep(page, report, "public", "03-courts-search.png", {
      feature: "Venue Search & Filtering",
      workflowTested: "Filter public venues live using the search input",
      video: videoRel,
    });
    await narrator.say(
      page,
      "Type a venue name or city to filter available pickleball facilities instantly",
      "Let's type a venue name in the search bar. CourtFlex filters matching venues right away so you can spot nearby pickleball clubs in seconds.",
    );
    await searchInput.fill("");
    await waitForSettle(page, 500);
  }

  // Open venue card
  const venueLink = page.locator('a[href*="/venues/"]').first();
  if (await venueLink.isVisible().catch(() => false)) {
    await friendlyClick(page, venueLink);
    await recordStep(page, report, "public", "04-venue-detail.png", {
      feature: "Public Venue Profile",
      workflowTested: "Inspect venue profile, address, amenities, and courts list",
      video: videoRel,
    });
    await narrator.say(
      page,
      "Step 2: Open a venue profile to view courts, amenities, and booking options",
      "Tap any venue card to open its public profile. Here you can check the facility address, available amenities like lights, showers, and paddle rentals, and see all courts ready to book.",
    );

    const bookBtn = page.locator('a[href*="/book"]').first();
    if (await bookBtn.isVisible().catch(() => false)) {
      await friendlyClick(page, bookBtn);
      await recordStep(page, report, "public", "05-venue-booking-slots.png", {
        feature: "Live Court Availability Schedule",
        workflowTested: "View real-time court dates and open time slots",
        video: videoRel,
      });
      await narrator.say(
        page,
        "Step 3: Check live court availability and pick a convenient time slot",
        "Opening Book a Court shows the live schedule. You can browse open dates and time slots in real time before locking in your reservation.",
      );
    }
  }

  // Open play
  await clickNavLink(page, /^Open play$/i, "/sessions");
  await recordStep(page, report, "public", "06-open-play.png", {
    feature: "Public Open Play Directory",
    workflowTested: "Browse drop-in open play sessions, skill levels, and open spots",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 4: Open 'Open play' to discover drop-in pickleball games near you",
    "Don't have a full group yet? Visit Open Play to browse drop-in sessions hosted by venues and local clubs, complete with skill levels, fees, and open spots.",
  );

  // Tournaments
  await clickNavLink(page, /^Tournaments$/i, "/tournaments");
  await recordStep(page, report, "public", "07-tournaments.png", {
    feature: "Public Tournaments",
    workflowTested: "Browse upcoming competitions, divisions, and public brackets",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 5: Open 'Tournaments' to browse upcoming competitions and brackets",
    "Ready to compete? Open Tournaments to view upcoming pickleball events, check divisions, and follow public tournament brackets.",
  );

  // Rankings
  await clickNavLink(page, /^Rankings$/i, "/rankings");
  await recordStep(page, report, "public", "08-rankings.png", {
    feature: "Public Player & Club Rankings",
    workflowTested: "Inspect regional pickleball leaderboards and player ratings",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 6: Open 'Rankings' to view player ratings and regional leaderboards",
    "You can also check Rankings to see top players and club standings across your city, province, and country.",
  );

  // View bookings (guest lookup)
  await clickNavLink(page, /View bookings/i, "/find-booking");
  await recordStep(page, report, "public", "09-guest-booking-lookup.png", {
    feature: "Guest Booking Lookup",
    workflowTested: "Open guest booking reference lookup screen",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 7: Open 'View bookings' to look up a guest booking with your reference code",
    "Booked as a guest? Just open View Bookings and enter your booking reference code to check your schedule anytime.",
  );

  // Join CourtFlex
  await clickNavLink(page, /Join CourtFlex|Sign up|Join/i, "/join");
  await recordStep(page, report, "public", "10-join-courtflex.png", {
    feature: "Account Registration Paths",
    workflowTested: "Review registration options for Players, Venue Owners, and Organizers",
    video: videoRel,
  });
  await narrator.say(
    page,
    "Step 8: Open 'Join CourtFlex' to sign up as a Player, Venue Owner, or Organizer",
    "When you're ready to get started, tap Join CourtFlex to choose your path—whether you're a player, a court owner listing your facility, or an organizer hosting events. Thanks for watching!",
  );

  narrator.save("public");
  await saveRoleReport("public", report);
  await saveRoleVideo(page, "public", "01-public-pages-guide", testInfo);
});
