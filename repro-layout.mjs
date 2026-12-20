// Temporary repro: screenshots the owner-portal open-play session page with a
// fully stubbed API so the layout can be inspected without real credentials.
import { chromium } from "@playwright/test";

const iso = (h, offsetDays = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  d.setHours(h, 0, 0, 0);
  // Manila offset, matching z.iso.datetime({ offset: true }).
  return new Date(d.getTime() - 8 * 3600_000).toISOString().replace("Z", "+08:00");
};

const person = (id, name) => ({ id, name });
const avatarPerson = (id, name) => ({ id, name, avatar_url: null });

const names = [
  ["u-101", "Marco Dela Cruz"], ["u-102", "Trisha Lim"], ["u-103", "Jun Pascual"],
  ["u-104", "Nikki Salazar"], ["u-105", "Ramon Aguilar"], ["u-106", "Celine Tan"],
  ["u-107", "Gab Ocampo"], ["u-108", "Ivy Manalo"], ["u-109", "Paulo Rivera"],
  ["u-110", "Mika Javier"], ["u-111", "Dennis Yap"], ["u-112", "Aira Soriano"],
];

const rosterStatus = ["checked_in", "checked_in", "checked_in", "checked_in", "checked_in", "checked_in",
  "checked_in", "checked_in", "checked_in", "checked_in", "registered", "registered"];

const participants = names.map(([id, name], i) => ({
  id: `pt-${i + 1}`,
  player: { id, name, skill_level: "intermediate" },
  status: rosterStatus[i],
  queue_state: i < 4 ? "playing" : i === 10 || i === 11 ? null : "waiting",
  waitlist_position: null,
  is_member: false,
  registered_at: iso(9, -1),
  checked_in_at: rosterStatus[i] === "checked_in" ? iso(12) : null,
  fee_due: "0.00",
  fee_paid: "0.00",
  fee_status: "free",
  payment_method: null,
  payment_reference: null,
  receipt_url: null,
  games_played: i < 4 ? 2 : i < 10 ? 1 : 0,
}));

const session = {
  id: "2",
  organizer: { type: "venue", id: "2", slug: "test-venue", name: "Test Venue", logo_url: null },
  venue: { id: "2", slug: "test-venue", name: "Test Venue", city: "Test City" },
  host: person("6", "Mharaxz"),
  title: "Test Open Play — 12 Players",
  description: "Rotating doubles on two courts.",
  session_type: "open_play",
  skill_level: "all",
  starts_at: iso(15, 0),
  ends_at: iso(18, 0),
  registration_deadline: iso(13, 0),
  courts: [
    { id: "10", name: "Court 1" },
    { id: "11", name: "Court 2" },
  ],
  capacity: 12,
  registered_count: 12,
  waitlist_count: 0,
  checked_in_count: 10,
  fee: "0.00",
  member_fee: "0.00",
  currency: "PHP",
  members_only: false,
  status: "live",
  status_reason: null,
  court_fee: "0.00",
  court_fee_paid: "0.00",
  my_registration: null,
  can_manage: true,
  play_mode: "doubles",
  team_mode: "ad_hoc",
  lifecycle_stage: null,
  payment_channels: [],
  cancellation_hours: 12,
  roster: names.map(([id, name], i) => ({
    player: avatarPerson(id, name),
    status: rosterStatus[i],
    waitlist_position: null,
  })),
  participants,
};

const queue = {
  session_id: "2",
  version: 1,
  courts: [
    {
      court_id: "10",
      court_name: "Court 1",
      game: {
        id: "g-1",
        court_id: "10",
        started_at: iso(15, 0),
        team_a: [avatarPerson(names[0][0], names[0][1]), avatarPerson(names[1][0], names[1][1])],
        team_b: [avatarPerson(names[2][0], names[2][1]), avatarPerson(names[3][0], names[3][1])],
        match: null,
      },
    },
    { court_id: "11", court_name: "Court 2", game: null },
  ],
  waiting: names.slice(4, 10).map(([id, name], i) => ({
    participant_id: `pt-${i + 5}`,
    player: avatarPerson(id, name),
    position: i + 1,
    games_played: 1,
    waiting_since: iso(15, 0),
  })),
  resting: [{ participant_id: "pt-11", player: avatarPerson(names[10][0], names[10][1]), games_played: 0 }],
  recent_games: [
    {
      id: "g-0",
      court_id: "11",
      started_at: iso(14, 0),
      team_a: [avatarPerson(names[8][0], names[8][1]), avatarPerson(names[9][0], names[9][1])],
      team_b: [avatarPerson(names[10][0], names[10][1]), avatarPerson(names[11][0], names[11][1])],
      ended_at: iso(15, 0),
      winner: "a",
      match: null,
    },
  ],
};

const allPermissions = [
  "viewClub", "updateClub", "manageCourts", "manageCourtSchedules", "viewBookings",
  "createWalkInBooking", "recordOnsitePayment", "adjustOnsitePayment", "cancelBooking",
  "manageOpenPlay", "approvePlayerOpenPlay", "checkInOpenPlay", "manageClubMembers",
  "manageClubStaff", "viewClubReports", "manageClubSubscription",
];

const fixtures = [
  ["**/api/v1/me", {
    id: "6", name: "Mharaxz", email: "mharaxz18@gmail.com", phone: null, avatar_url: null,
    global_roles: [], is_organizer: true, can_start_club: true, can_organize: true,
    has_player_profile: true, email_verified: true, needs_onboarding: false,
    memberships: [{ club_id: "2", club_slug: "test-venue", club_name: "Test Venue", role_key: "owner", permissions: allPermissions }],
  }],
  ["**/api/v1/clubs/2", {
    id: "2", slug: "test-venue", name: "Test Venue", tagline: "Test venue.",
    description: "A venue for testing.", rules: "", logo_url: null, cover_url: null,
    contact_phone: "+63 917 000 0000", contact_email: "test@venue.test", address: "1 Test St",
    city: "Test City", province: "Test Province", timezone: "Asia/Manila", status: "active",
    subscription_status: "active", read_only: false,
    settings: {
      allow_walk_ins: true, allow_partial_payments: false, default_slot_minutes: 60,
      booking_window_days: 14, allow_player_open_play: true, require_open_play_approval: false,
      member_join_policy: "open", open_play_cancellation_hours: 12, cancellation_policy: "",
      player_cancellation_hours: 12, allow_online_booking: true,
      booking_payments: { pay_at_court: true, gcash: null, maya: null, require_prepayment: false },
      allow_guest_booking: false, payment_instructions: "",
    },
  }],
  ["**/api/v1/open-play/2/queue", queue],
  ["**/api/v1/open-play/2", session],
  ["**/api/v1/platform/settings", {
    trial_days: 14, trial_max_courts: 4, booking_hold_minutes: 2, max_player_clubs: 3,
    venue_signups_open: true, support_email: "support@courtflex.test",
    support_phone: "0917 555 0100", support_facebook_url: "", google_auth_enabled: false,
  }],
  ["**/api/v1/notifications*", { items: [], unread: 0 }],
  ["**/sanctum/csrf-cookie", null],
];

const browser = await chromium.launch({ channel: "chrome", headless: true });

for (const [label, viewport] of [
  ["phone", { width: 375, height: 812 }],
  ["desktop", { width: 1280, height: 860 }],
]) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  const page = await context.newPage();
  await page.route("**/api/v1/**", (route) => {
    const url = route.request().url();
    const hit = fixtures.find(([pattern]) => {
      const re = new RegExp(pattern.replace(/\*\*/g, ".*").replace(/\*/g, "[^/]*"));
      return re.test(url);
    });
    if (hit && hit[1] === null) return route.fulfill({ status: 204 });
    if (hit) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ data: hit[1] }) });
    return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ message: "Not found." }) });
  });

  await page.goto("http://127.0.0.1:5174/owner/v/test-venue/open-play/2", { waitUntil: "networkidle" });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `C:/Users/ec.40021031/AppData/Local/Temp/opencode/op-session-${label}.png`, fullPage: true });
  // The Players tab on the phone, since that is the other dense view.
  if (label === "phone") {
    await page.getByRole("tab", { name: /Players/ }).click().catch(() => {});
    await page.waitForTimeout(1200);
    await page.screenshot({ path: "C:/Users/ec.40021031/AppData/Local/Temp/opencode/op-session-phone-players.png", fullPage: true });
  }
  await context.close();
}

await browser.close();
console.log("screenshots written");
