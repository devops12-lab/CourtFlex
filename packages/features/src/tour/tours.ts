import type { StaffRole } from "@courtflex/api";

export type TourRole = "player" | "organizer" | "owner" | "staff" | "admin";

export interface TourStep {
  id: string;
  title: string;
  body: string;
  /** Short practical hint shown below the step description. */
  tip?: string;
  /** Matches `data-tour="<target>"` on a sidebar nav item when visible on desktop. */
  target?: string;
  /** Optional route to jump straight to this section. */
  route?: string;
  actionLabel?: string;
}

export interface RoleTourDefinition {
  roleLabel: string;
  steps: TourStep[];
}

const staffRoleTitle: Record<StaffRole, string> = {
  manager: "Venue Manager",
  frontdesk: "Frontdesk Staff",
  scorer: "Match Scorer",
};

export function getRoleTour(
  role: TourRole,
  options?: { staffRole?: StaffRole | null; clubSlug?: string },
): RoleTourDefinition {
  const clubPrefix = options?.clubSlug ? `/v/${options.clubSlug}` : "";

  switch (role) {
    case "player":
      return {
        roleLabel: "Player Guide",
        steps: [
          {
            id: "player-home",
            title: "Your home dashboard",
            body: "See your upcoming court bookings, open play sessions, and club updates in one place.",
            tip: "Check Home before heading out to grab your booking code quickly.",
            target: "player-home",
            route: "/home",
            actionLabel: "Go to Home",
          },
          {
            id: "player-courts",
            title: "Find and book courts",
            body: "Search nearby venues, filter by indoor or outdoor courts, check live slots, and reserve your time.",
            tip: "Tap any court to see hourly rates and real-time availability.",
            target: "player-courts",
            route: "/courts",
            actionLabel: "Browse courts",
          },
          {
            id: "player-bookings",
            title: "Track bookings and receipts",
            body: "View booking codes, upload GCash or Maya payment receipts, and manage cancellations.",
            tip: "Upload your e-wallet receipt before the hold timer expires so your slot stays locked.",
            target: "player-bookings",
            route: "/bookings",
            actionLabel: "My bookings",
          },
          {
            id: "player-sessions",
            title: "Join open play",
            body: "Browse open play sessions around you, join a queue, and follow court assignments live.",
            tip: "If a session is full, join the waitlist to get promoted automatically when a spot opens.",
            target: "player-sessions",
            route: "/sessions",
            actionLabel: "Explore open play",
          },
          {
            id: "player-compete",
            title: "Matches, rankings, and tournaments",
            body: "Confirm match results, check local player ratings, and register for upcoming tournaments.",
            tip: "Confirming competitive match scores keeps your singles and doubles ratings up to date.",
            target: "player-matches",
            route: "/matches",
            actionLabel: "View matches",
          },
          {
            id: "player-clubs",
            title: "Clubs and your profile",
            body: "Join community clubs, manage your memberships, and update your skill level and profile.",
            tip: "Club members often get discounted open play fees and priority slots.",
            target: "player-clubs",
            route: "/clubs",
            actionLabel: "View clubs",
          },
        ],
      };

    case "organizer":
      return {
        roleLabel: "Organizer Guide",
        steps: [
          {
            id: "org-dashboard",
            title: "Your organizer dashboard",
            body: "Track active clubs, upcoming sessions, pending payment checks, and tournament activity from one hub.",
            tip: "Use the dashboard at the start of each week to spot pending receipts or member requests.",
            target: "org-dashboard",
            route: "/organizer",
            actionLabel: "Open Dashboard",
          },
          {
            id: "org-clubs",
            title: "Manage your clubs",
            body: "Create community clubs, approve member requests, set membership plans, and manage club details.",
            tip: "Switch between open join and approval-based join anytime in your club settings.",
            target: "org-clubs",
            route: "/organizer/clubs",
            actionLabel: "Open Clubs",
          },
          {
            id: "org-sessions",
            title: "Host and run open play",
            body: "Schedule open play sessions, check players in, collect fees, and manage the live court queue.",
            tip: "Open the Run console during play to rotate finishing games straight back into the queue.",
            target: "org-sessions",
            route: "/organizer/sessions",
            actionLabel: "Open Play",
          },
          {
            id: "org-tournaments",
            title: "Run tournaments",
            body: "Set up divisions, review player registrations and entry payments, start draws, and verify results.",
            tip: "Approve entry receipts before starting the draw so brackets include all confirmed players.",
            target: "org-tournaments",
            route: "/organizer/tournaments",
            actionLabel: "Tournaments",
          },
          {
            id: "org-payments",
            title: "Payment channels and reviews",
            body: "Add your GCash, Maya, or bank QR details and approve player payment receipts in one queue.",
            tip: "Upload a clear QR image so players can pay in seconds during registration.",
            target: "org-payments",
            route: "/organizer/payments",
            actionLabel: "Payments",
          },
        ],
      };

    case "owner":
      return {
        roleLabel: "Venue Owner Guide",
        steps: [
          {
            id: "owner-today",
            title: "Today at your venue",
            body: "Monitor today's court timeline, pending receipts, and walk-in activity as soon as you open the portal.",
            tip: "Click any open slot on the timeline to log a walk-in booking on the spot.",
            target: "portal-today",
            route: clubPrefix || undefined,
            actionLabel: "View Today",
          },
          {
            id: "owner-bookings",
            title: "Bookings and receipts",
            body: "Create walk-in bookings, record counter payments, approve e-wallet receipts, and handle adjustments.",
            tip: "Only venue owners can issue payment refunds or adjustments; every change is logged.",
            target: "portal-bookings",
            route: clubPrefix ? `${clubPrefix}/bookings` : undefined,
            actionLabel: "Open Bookings",
          },
          {
            id: "owner-courts",
            title: "Courts, hours, and rates",
            body: "Add courts, upload court photos, configure operating hours, set peak pricing rules, and block closures.",
            tip: "Set peak price rules per court so evening or weekend slots calculate automatically.",
            target: "portal-courts",
            route: clubPrefix ? `${clubPrefix}/courts` : undefined,
            actionLabel: "Manage Courts",
          },
          {
            id: "owner-staff",
            title: "Build your venue team",
            body: "Create staff accounts and assign their shift role as Manager, Frontdesk, or Scorer.",
            tip: "Staff sign in at /login and are routed automatically to the Staff portal.",
            target: "portal-staff",
            route: clubPrefix ? `${clubPrefix}/staff` : undefined,
            actionLabel: "Manage Staff",
          },
          {
            id: "owner-payments",
            title: "Daily reports and payments",
            body: "Review daily collections by payment method, balance due, and court utilization.",
            tip: "Use the daily breakdown at closing time to reconcile cash, GCash, and Maya totals.",
            target: "portal-payments",
            route: clubPrefix ? `${clubPrefix}/payments` : undefined,
            actionLabel: "View Payments",
          },
          {
            id: "owner-settings",
            title: "Venue settings and plan",
            body: "Configure online booking rules, checkout payment channels, cancellation windows, and your CourtFlex subscription.",
            tip: "Add at least one active payment channel so players can pay online when booking.",
            target: "portal-settings",
            route: clubPrefix ? `${clubPrefix}/settings` : undefined,
            actionLabel: "Venue Settings",
          },
        ],
      };

    case "staff": {
      const subLabel = options?.staffRole ? staffRoleTitle[options.staffRole] : "Venue Staff";
      return {
        roleLabel: `${subLabel} Guide`,
        steps: [
          {
            id: "staff-today",
            title: `Welcome, ${subLabel}`,
            body: "Your shift starts on Today: check who is on court right now, upcoming arrivals, and pending tasks.",
            tip: "Keep Today open at the counter to spot incoming bookings and open slots quickly.",
            target: "portal-today",
            route: clubPrefix || undefined,
            actionLabel: "View Today",
          },
          {
            id: "staff-bookings",
            title: "Walk-ins, payments, and receipts",
            body: "Book walk-in players, record cash or e-wallet payments at the desk, and verify uploaded receipts.",
            tip: "Check the reference number on uploaded GCash or Maya receipts before tapping Approve.",
            target: "portal-bookings",
            route: clubPrefix ? `${clubPrefix}/bookings` : undefined,
            actionLabel: "Open Bookings",
          },
          {
            id: "staff-open-play",
            title: "Open play check-ins and queue",
            body: "Check players in, manage session fees, and assign waiting groups to open courts.",
            tip: "Mark players checked in as they arrive so they enter the active court rotation.",
            target: "portal-open-play",
            route: clubPrefix ? `${clubPrefix}/open-play` : undefined,
            actionLabel: "Open Play",
          },
          {
            id: "staff-matches",
            title: "Matches and tournaments",
            body: "Start court matches, enter live point-by-point scores, and help run venue-hosted tournaments.",
            tip: "Use Undo in the Live Scorer if a point was tapped by mistake.",
            target: "portal-matches",
            route: clubPrefix ? `${clubPrefix}/matches` : undefined,
            actionLabel: "Open Matches",
          },
          {
            id: "staff-profile",
            title: "Your staff account",
            body: "Update your contact details or change your password anytime from Profile.",
            tip: "Always sign out at the end of a shared-device shift.",
            target: "portal-profile",
            route: clubPrefix ? `${clubPrefix}/profile` : undefined,
            actionLabel: "My Profile",
          },
        ],
      };
    }

    case "admin":
      return {
        roleLabel: "Admin Guide",
        steps: [
          {
            id: "admin-dashboard",
            title: "Platform overview",
            body: "Monitor active venues, pending reviews, revenue metrics, trials ending soon, and recent audit activity.",
            tip: "Pending venue and club applications surface at the top of the review queue.",
            target: "admin-dashboard",
            route: "/",
            actionLabel: "Dashboard",
          },
          {
            id: "admin-orgs",
            title: "Review venues and clubs",
            body: "Approve, decline, suspend, or reactivate venue and community club applications with audit reasons.",
            tip: "Approving a new venue automatically starts its free trial and makes it discoverable.",
            target: "admin-venues",
            route: "/venues",
            actionLabel: "Venues",
          },
          {
            id: "admin-users",
            title: "Users and organizer requests",
            body: "Search accounts across CourtFlex, create new accounts, review organizer applications, and manage suspensions.",
            tip: "Every suspension or deletion requires a reason and is recorded in the audit log.",
            target: "admin-users",
            route: "/users",
            actionLabel: "Users",
          },
          {
            id: "admin-billing",
            title: "Billing, plans, and channels",
            body: "Manage venue subscriptions, verify subscription payments, configure payment channels, and maintain plans.",
            tip: "Keep active payment channels up to date so venue owners can pay invoices smoothly.",
            target: "admin-billing",
            route: "/billing",
            actionLabel: "Billing",
          },
          {
            id: "admin-competition",
            title: "Competition and ratings",
            body: "Resolve disputed match results, inspect player ratings, and tune platform rating rules.",
            tip: "Disputed matches stay paused from ratings until you choose Keep or Void.",
            target: "admin-competition",
            route: "/competition",
            actionLabel: "Competition",
          },
          {
            id: "admin-platform",
            title: "Announcements, ads, and settings",
            body: "Publish platform announcements, manage home carousel ads, inspect the audit log, and update global settings.",
            tip: "Target announcements to players, venue owners, or everyone with optional start and end times.",
            target: "admin-settings",
            route: "/settings",
            actionLabel: "Settings",
          },
        ],
      };
  }
}
