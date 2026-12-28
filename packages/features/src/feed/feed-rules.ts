import type {
  AdvertisementBanner,
  FeedCategory,
  FeedPost,
  FeedReaction,
  FeedReportReason,
  FeedVisibility,
} from "@courtflex/api";

export const categoryLabels: Record<FeedCategory, string> = {
  community: "Community",
  court_ad: "Court ad",
  open_play: "Open play",
  tournament: "Tournament",
  event: "Event",
  club_update: "Club update",
  promo: "Promotion",
  announcement: "Announcement",
  advertisement: "Advertisement",
  system_advisory: "System advisory",
  featured_club: "Featured club",
};

/** Posts that sell something say so, even when nobody paid to place them. */
export const isPromotion = (category: FeedCategory) =>
  category === "court_ad" || category === "promo" || category === "advertisement";

export const reactionLabels: Record<FeedReaction, string> = {
  like: "Like",
  love: "Love",
  celebrate: "Celebrate",
  support: "Support",
};

export const taggedRoleLabels = { player: "Player", owner: "Venue owner", organizer: "Organizer" } as const;

/** What administrators see on a post that isn't live. */
export function statusNote(post: Pick<FeedPost, "display_status" | "published_at" | "expires_at">): string | null {
  switch (post.display_status) {
    case "draft":
      return "Draft. Only administrators can see it.";
    case "scheduled":
      return `Scheduled for ${exactTime(post.published_at)}.`;
    case "expired":
      return post.expires_at ? `Ended ${exactTime(post.expires_at)}.` : "Ended.";
    case "archived":
      return "Archived. Only administrators can see it.";
    default:
      return null;
  }
}

export const visibilityLabels: Record<FeedVisibility, string> = {
  public: "Everyone",
  members: "People signed in to CourtFlex",
  club: "Club members only",
};

export const reportReasons: Record<FeedReportReason, string> = {
  spam: "Spam or selling",
  abuse: "Insults or harassment",
  inappropriate: "Not suitable for everyone",
  misleading: "False or misleading",
  other: "Something else",
};

export type FeedItem =
  { kind: "post"; key: string; post: FeedPost } | { kind: "ad"; key: string; ad: AdvertisementBanner };

const FIRST_AD_AFTER = 3;
const POSTS_BETWEEN_ADS = 8;

/** Posts with a sponsored slot now and then. Each ad shows once, and never as the first or last card. */
export function withSponsored(posts: FeedPost[], ads: AdvertisementBanner[]): FeedItem[] {
  const items: FeedItem[] = [];
  let next = 0;
  posts.forEach((post, index) => {
    items.push({ kind: "post", key: `post-${post.id}`, post });
    const placed = index + 1;
    const isSlot = placed >= FIRST_AD_AFTER && (placed - FIRST_AD_AFTER) % POSTS_BETWEEN_ADS === 0;
    const ad = ads[next];
    if (isSlot && ad && placed < posts.length) {
      items.push({ kind: "ad", key: `ad-${ad.id}`, ad });
      next += 1;
    }
  });
  return items;
}

const MANILA = "Asia/Manila";
const shortDate = new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", timeZone: MANILA });
const longDate = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: MANILA,
});
const fullMoment = new Intl.DateTimeFormat("en-PH", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: MANILA,
});

export const exactTime = (iso: string) => fullMoment.format(new Date(iso));

/** "Just now", "5 min ago", "3 hr ago", then the date. */
export function postedAt(iso: string, now = Date.now()) {
  const date = new Date(iso);
  const minutes = Math.floor((now - date.getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} hr ago`;
  return minutes < 300 * 24 * 60 ? shortDate.format(date) : longDate.format(date);
}
