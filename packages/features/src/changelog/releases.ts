export type PatchCategory = "new" | "improved" | "security";

export interface PatchItem {
  category: PatchCategory;
  title: string;
  description: string;
}

export interface PatchRelease {
  version: string;
  date: string;
  headline: string;
  summary: string;
  items: PatchItem[];
}

export const CURRENT_PATCH_VERSION = "2.5.0";

/**
 * User-facing changelog shown in the "What's new" modal across Player, Organizer,
 * Owner/Staff, and Admin portals. Newest patch sits first.
 */
export const PATCH_RELEASES: readonly PatchRelease[] = [
  {
    version: "2.5.0",
    date: "December 2026",
    headline: "Club member directory, read-only organizer profiles, avatars everywhere & session isolation",
    summary:
      "Active club members can now browse their club roster and read-only organizer info, avatars appear across every user screen, and rankings and security got a major upgrade.",
    items: [
      {
        category: "new",
        title: "Club Members Directory & Read-Only Organizer Profiles",
        description:
          "Active members of any role can view fellow active members, club admins, and read-only club organizer info (without player-only stats) directly from the club page, with Clubs → Club → Member breadcrumbs.",
      },
      {
        category: "improved",
        title: "User Avatars Across Every Portal",
        description:
          "Profile photos and avatar frames now display consistently across Admin Users, Club Members, Open-Play sessions and queues, Staff rosters, and Rankings, with clean fallback initials.",
      },
      {
        category: "improved",
        title: "All Active Players in Rankings",
        description:
          "Existing active players are now included in regional and national leaderboards with Provisional badges until they complete their qualifying matches.",
      },
      {
        category: "improved",
        title: "Official CourtFlex App Icon & Advertisement Media",
        description:
          "Updated favicon, mobile header icon, and installable PWA icons across all portals, plus reliable public storage delivery for uploaded advertisement banners.",
      },
      {
        category: "security",
        title: "Isolated Admin & Sysadmin Browser Sessions",
        description:
          "Admin and Sysadmin logins now use separate scoped session cookies so signing in to one portal in the same browser never signs out the other.",
      },
    ],
  },
  {
    version: "2.4.0",
    date: "December 2026",
    headline: "Smoother navigation, avatar frames, rankings upgrade & session memory",
    summary:
      "A major usability and polish release focused on faster navigation, remembering your pages and tabs, richer player profiles, and stronger security across every device.",
    items: [
      {
        category: "new",
        title: "5 Signature Player Avatar Frames",
        description:
          "Customize your player card with Court Classic, Champion Gold, Emerald Ace, Midnight Cobalt, or Holo Prism directly from Profile & games or Edit profile.",
      },
      {
        category: "new",
        title: "CourtFlex Official Image Viewer",
        description:
          "Tap any profile avatar, venue cover, club logo, court photo, or receipt to inspect it full-screen inside the official CourtFlex frame.",
      },
      {
        category: "new",
        title: "Quick Jump (Ctrl+K), Grouped Mobile Menu & Tab Memory",
        description:
          "Jump to any page in seconds with Quick Jump, reach every screen from the upgraded mobile More drawer, and automatically resume the exact page and tab you left off on.",
      },
      {
        category: "improved",
        title: "3-Tier Championship Rankings UI",
        description:
          "Distinct Gold, Silver, and Bronze podium tiers, framed player avatars on every row, win-rate pills, and an unranked match-progress tracker.",
      },
      {
        category: "improved",
        title: "Installable PWA & 7-Day Stay-Signed-In",
        description:
          "Install CourtFlex as a standalone app on iOS, Android, Windows, and macOS from any portal, and stay signed in for up to 7 days of inactivity.",
      },
      {
        category: "security",
        title: "Strict Role Route Isolation & Admin Role Editing",
        description:
          "Every route prefix (/admin, /owner, /staff, /organizer, and player routes) enforces strict role and permission checks, and Admins can update user roles inside Edit details.",
      },
    ],
  },
];
