import { test } from "@playwright/test";
import {
  attachMonitors,
  clickNavLink,
  friendlyClick,
  NarrationRecorder,
  saveRoleVideo,
  smoothScroll,
  waitForSettle,
  type RoleExplorationReport,
} from "./doc-helpers";

test("Public Pages User Guide — Smooth SPA Navigation & Narration", async ({ page }, testInfo) => {
  const report: RoleExplorationReport = {
    role: "Public",
    generatedAt: new Date().toISOString(),
    pages: [],
    workflows: [],
    consoleErrors: [],
    pageErrors: [],
    failedRequests: [],
  };
  attachMonitors(page, report);
  const narrator = new NarrationRecorder();

  // Initial load (only page.goto in the entire public SPA walkthrough)
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await waitForSettle(page, 800);

  await narrator.say(
    page,
    "Welcome to CourtFlex — Discover courts, open play, and tournaments without signing in",
    "Hey everyone, welcome to CourtFlex! In this quick guide, I'll walk you through everything you can explore as a visitor before you even create an account. Here on the homepage, you can see how booking works in three simple steps: find a court, pick your time, and show your booking code at the venue.",
  );
  await smoothScroll(page, 3, 550);

  // SPA click -> Discover courts
  await clickNavLink(page, /Discover courts/i);
  await narrator.say(
    page,
    "Step 1: Click 'Discover courts' to search and filter pickleball venues",
    "To find a place to play, click Discover Courts in the top navigation bar. From here, you can search by venue name or city, filter by availability, indoor or outdoor surfaces, and switch between Grid, List, and Map views.",
  );

  // Interactive search demonstration
  const searchInput = page
    .locator('input[type="search"], input[placeholder*="Search" i], input[placeholder*="court" i], input[placeholder*="venue" i]')
    .first();
  if (await searchInput.isVisible().catch(() => false)) {
    await friendlyClick(page, searchInput);
    await searchInput.fill("Lapu");
    await waitForSettle(page, 600);
    await narrator.say(
      page,
      "Type a venue name or city to filter available pickleball facilities instantly",
      "Let's type Lapu in the search bar. CourtFlex filters matching venues right away so you can spot Lapu-Lapu Pickleball Club in seconds.",
    );
    await searchInput.fill("");
    await waitForSettle(page, 500);
  }

  // SPA click -> Open venue card
  const venueLink = page.locator('a[href*="/venues/"]').first();
  if (await venueLink.isVisible().catch(() => false)) {
    await friendlyClick(page, venueLink);
    await narrator.say(
      page,
      "Step 2: Open a venue profile to view courts, amenities, and booking options",
      "Click on any venue card to open its public profile. Here you can check the facility address, available amenities like lights, showers, and paddle rentals, and see all courts ready to book.",
    );

    const bookBtn = page.locator('a[href*="/book"]').first();
    if (await bookBtn.isVisible().catch(() => false)) {
      await friendlyClick(page, bookBtn);
      await narrator.say(
        page,
        "Step 3: Check live court availability and pick a convenient time slot",
        "Clicking Book a Court opens the live schedule. You can browse open dates and time slots in real time before signing in to lock in your reservation.",
      );
    }
  }

  // SPA click -> Open play
  await clickNavLink(page, /^Open play$/i);
  await narrator.say(
    page,
    "Step 4: Click 'Open play' to discover drop-in pickleball games near you",
    "Don't have a full group yet? Click Open Play in the top menu to browse drop-in sessions hosted by venues and local clubs, complete with skill levels, fees, and open spots.",
  );

  // SPA click -> Tournaments
  await clickNavLink(page, /^Tournaments$/i);
  await narrator.say(
    page,
    "Step 5: Click 'Tournaments' to browse upcoming competitions and brackets",
    "Ready to compete? Click Tournaments to view upcoming pickleball events, check divisions, and follow public tournament brackets.",
  );

  // SPA click -> Rankings
  await clickNavLink(page, /^Rankings$/i);
  await narrator.say(
    page,
    "Step 6: Click 'Rankings' to view player ratings and regional leaderboards",
    "You can also click Rankings to see top players and club standings across your city, province, and country.",
  );

  // SPA click -> View bookings (guest lookup)
  await clickNavLink(page, /View bookings/i);
  await narrator.say(
    page,
    "Step 7: Click 'View bookings' to look up a guest booking with your reference code",
    "Booked as a guest? Just click View Bookings in the header and enter your booking reference code to check your schedule anytime.",
  );

  // SPA click -> Join CourtFlex
  await clickNavLink(page, /Join CourtFlex/i);
  await narrator.say(
    page,
    "Step 8: Click 'Join CourtFlex' to sign up as a Player, Venue Owner, or Organizer",
    "When you're ready to get started, click Join CourtFlex to choose your path—whether you're a player, a court owner listing your facility, or an organizer hosting events. Thanks for watching!",
  );

  narrator.save("public");
  await saveRoleVideo(page, "public", "01-public-pages-guide", testInfo);
});
