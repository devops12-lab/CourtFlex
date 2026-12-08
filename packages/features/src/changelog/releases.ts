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

export const CURRENT_PATCH_VERSION = "2.4.0";

/**
 * User-facing changelog shown in the "What's new" modal across Player, Organizer,
 * Owner/Staff, and Admin portals. Newest patch sits first.
 */
export const PATCH_RELEASES: readonly PatchRelease[] = [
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
