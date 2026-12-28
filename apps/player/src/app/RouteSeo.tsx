import { useLocation } from "react-router";
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_TITLE,
  LANDING_FAQS,
  breadcrumbSchema,
  faqPageSchema,
  organizationSchema,
  softwareApplicationSchema,
  useSeo,
  webPageSchema,
  websiteSchema,
  type SeoConfig,
} from "@courtflex/features";

export function resolveRouteSeo(pathname: string): SeoConfig {
  const path = pathname.replace(/\/+$/, "") || "/";

  if (path === "/") {
    return {
      title: DEFAULT_TITLE,
      rawTitle: true,
      description: DEFAULT_DESCRIPTION,
      canonicalPath: "/",
      jsonLd: [
        organizationSchema(),
        websiteSchema(),
        softwareApplicationSchema(),
        faqPageSchema(LANDING_FAQS),
      ],
    };
  }

  if (path === "/courts") {
    const desc =
      "Browse public pickleball venues and courts across the Philippines. Filter by city, indoor or outdoor surface, operating hours, and book available time slots online.";
    return {
      title: "Find Pickleball Courts",
      description: desc,
      canonicalPath: "/courts",
      jsonLd: [
        webPageSchema({ name: "Find Pickleball Courts | CourtFlex", description: desc, path: "/courts", type: "CollectionPage" }),
        breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Courts", path: "/courts" },
        ]),
      ],
    };
  }

  if (path === "/sessions") {
    const desc =
      "Join upcoming pickleball open play sessions near you. Filter by skill level and venue, register online, and play in managed rotation queues on CourtFlex.";
    return {
      title: "Pickleball Open Play Sessions",
      description: desc,
      canonicalPath: "/sessions",
      jsonLd: [
        webPageSchema({ name: "Pickleball Open Play Sessions | CourtFlex", description: desc, path: "/sessions", type: "CollectionPage" }),
        breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Open Play", path: "/sessions" },
        ]),
      ],
    };
  }

  if (path === "/tournaments") {
    const desc =
      "Explore public pickleball tournaments on CourtFlex. Follow single-elimination, round-robin, and pool-knockout draws, schedules, and live results.";
    return {
      title: "Pickleball Tournaments",
      description: desc,
      canonicalPath: "/tournaments",
      jsonLd: [
        webPageSchema({ name: "Pickleball Tournaments | CourtFlex", description: desc, path: "/tournaments", type: "CollectionPage" }),
        breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Tournaments", path: "/tournaments" },
        ]),
      ],
    };
  }

  if (path === "/rankings") {
    const desc =
      "View official CourtFlex pickleball rankings for singles and doubles across barangay, city, province, and Philippines leaderboards.";
    return {
      title: "Pickleball Rankings & Leaderboards",
      description: desc,
      canonicalPath: "/rankings",
      jsonLd: [
        webPageSchema({ name: "Pickleball Rankings & Leaderboards | CourtFlex", description: desc, path: "/rankings", type: "CollectionPage" }),
        breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Rankings", path: "/rankings" },
        ]),
      ],
    };
  }

  if (path === "/feed") {
    const desc =
      "News, open play, tournaments and court offers from pickleball players, clubs and venues across the Philippines.";
    return {
      title: "Pickleball Community Feed",
      description: desc,
      canonicalPath: "/feed",
      jsonLd: [
        webPageSchema({ name: "Pickleball Community Feed | CourtFlex", description: desc, path: "/feed", type: "CollectionPage" }),
        breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Community feed", path: "/feed" },
        ]),
      ],
    };
  }

  if (path === "/join") {
    const desc =
      "Bring your pickleball venue or community club to CourtFlex. Manage online court bookings, open play queues, club memberships, and tournaments.";
    return {
      title: "For Court Owners & Organizers",
      description: desc,
      canonicalPath: "/join",
      jsonLd: [
        webPageSchema({ name: "For Court Owners & Organizers | CourtFlex", description: desc, path: "/join" }),
        breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Join CourtFlex", path: "/join" },
        ]),
      ],
    };
  }

  if (path === "/join/owner") {
    const desc =
      "Register your pickleball venue on CourtFlex to list courts, manage schedules and pricing, accept online payments, and coordinate facility staff.";
    return {
      title: "Register Your Pickleball Venue",
      description: desc,
      canonicalPath: "/join/owner",
      jsonLd: [
        webPageSchema({ name: "Register Your Pickleball Venue | CourtFlex", description: desc, path: "/join/owner" }),
        breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Join CourtFlex", path: "/join" },
          { name: "Register Venue", path: "/join/owner" },
        ]),
      ],
    };
  }

  if (path === "/join/organizer") {
    const desc =
      "Apply as a CourtFlex organizer to create community pickleball clubs, host open play sessions with live queues, and run tournaments.";
    return {
      title: "Become a Pickleball Organizer",
      description: desc,
      canonicalPath: "/join/organizer",
      jsonLd: [
        webPageSchema({ name: "Become a Pickleball Organizer | CourtFlex", description: desc, path: "/join/organizer" }),
        breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Join CourtFlex", path: "/join" },
          { name: "Become an Organizer", path: "/join/organizer" },
        ]),
      ],
    };
  }

  if (path === "/privacy-policy" || path === "/terms-and-conditions") {
    const title = path === "/privacy-policy" ? "Privacy Policy" : "Terms & Conditions";
    const desc =
      path === "/privacy-policy"
        ? "How CourtFlex collects, uses and protects the information of players, venues and organizers."
        : "The terms for using CourtFlex to book courts, join open play and enter tournaments.";
    return {
      title,
      description: desc,
      canonicalPath: path,
      jsonLd: [webPageSchema({ name: `${title} | CourtFlex`, description: desc, path })],
    };
  }

  // Dynamic public routes: provide an indexable baseline until the page fetches its entity.
  if (
    /^\/venues\/[^/]+$/.test(path) ||
    /^\/courts\/[^/]+$/.test(path) ||
    /^\/sessions\/[^/]+$/.test(path) ||
    /^\/tournaments\/[^/]+$/.test(path)
  ) {
    return {
      title: DEFAULT_TITLE,
      rawTitle: true,
      description: DEFAULT_DESCRIPTION,
      canonicalPath: path,
    };
  }

  // Auth, transactional, protected player/organizer dashboards, and 404 routes are never indexed.
  if (path === "/login") return { title: "Sign In", canonicalPath: "/login", noIndex: true };
  if (path === "/register") return { title: "Create Account", canonicalPath: "/register", noIndex: true };
  if (path === "/forgot-password") return { title: "Forgot Password", canonicalPath: "/forgot-password", noIndex: true };
  if (path === "/reset-password") return { title: "Reset Password", canonicalPath: "/reset-password", noIndex: true };
  if (path === "/find-booking") return { title: "Find a Booking", canonicalPath: "/find-booking", noIndex: true };
  if (path.startsWith("/organizer")) return { title: "Organizer Workspace", canonicalPath: path, noIndex: true };
  if (path === "/home") return { canonicalPath: "/home", noIndex: true };
  if (path.startsWith("/bookings")) return { title: "My Bookings", canonicalPath: path, noIndex: true };
  if (path.startsWith("/clubs")) return { title: "Clubs", canonicalPath: path, noIndex: true };
  if (path.startsWith("/matches")) return { title: "Matches", canonicalPath: path, noIndex: true };
  if (path.startsWith("/players")) return { title: "Player Profile", canonicalPath: path, noIndex: true };
  if (path === "/verify") return { title: "Verify Your Email", canonicalPath: path, noIndex: true };
  if (path === "/onboarding" || path.startsWith("/welcome")) {
    return { title: "Set Up Your Profile", canonicalPath: path, noIndex: true };
  }
  // People can take a post down, so search engines keep the feed and not each post.
  if (path.startsWith("/feed/")) return { title: "Community Post", canonicalPath: path, noIndex: true };
  if (path === "/umpire") return { title: "Umpire", canonicalPath: path, noIndex: true };
  if (path.endsWith("/bracket")) return { title: "Tournament Bracket", canonicalPath: path, noIndex: true };
  if (path.startsWith("/open-play/")) return { title: "Open Play", canonicalPath: path, noIndex: true };
  if (path.startsWith("/live/")) return { title: "Live Board", canonicalPath: path, noIndex: true };
  if (path.endsWith("/book")) return { title: "Book a Court", canonicalPath: path, noIndex: true };
  if (path.startsWith("/me")) return { title: "Profile", canonicalPath: path, noIndex: true };

  return {
    title: "Page Not Found",
    canonicalPath: path,
    noIndex: true,
  };
}

/**
 * Sets baseline SEO metadata and noindex protections on every route transition.
 * Dynamic public pages (venues, courts, sessions, tournaments) override this with
 * entity-specific titles, descriptions, OG images, and Schema.org JSON-LD.
 */
export function RouteSeo() {
  const { pathname } = useLocation();
  useSeo(resolveRouteSeo(pathname));
  return null;
}
