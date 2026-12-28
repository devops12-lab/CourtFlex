import { describe, expect, it } from "vitest";
import type { AdvertisementBanner, FeedPost } from "@courtflex/api";
import { postedAt, withSponsored } from "../../../../packages/features/src/feed/feed-rules";

const posts = (count: number) => Array.from({ length: count }, (_, i) => ({ id: String(i + 1) }) as FeedPost);
const ads = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: String(i + 1) }) as AdvertisementBanner);
const adPositions = (postCount: number, adCount: number) =>
  withSponsored(posts(postCount), ads(adCount)).flatMap((item, index) => (item.kind === "ad" ? [index] : []));

describe("sponsored cards in the feed", () => {
  it("shows the first after three posts and the next eight posts later", () => {
    expect(adPositions(12, 5)).toEqual([3, 12]);
  });

  it("shows each ad once, however long the feed is", () => {
    expect(adPositions(60, 1)).toEqual([3]);
  });

  it("never ends the feed with an ad, or fills an empty one", () => {
    expect(adPositions(3, 2)).toEqual([]);
    expect(adPositions(0, 2)).toEqual([]);
  });

  it("keeps every post, in order", () => {
    const kept = withSponsored(posts(20), ads(3)).flatMap((item) =>
      item.kind === "post" ? [item.post.id] : [],
    );
    expect(kept).toEqual(posts(20).map((post) => post.id));
  });
});

describe("postedAt", () => {
  const now = Date.parse("2026-12-23T08:00:00Z");
  it.each([
    ["2026-12-23T07:59:40Z", "Just now"],
    ["2026-12-23T07:01:00Z", "59 min ago"],
    ["2026-12-22T08:01:00Z", "23 hr ago"],
    // Already 21 December in Manila.
    ["2026-12-20T17:00:00Z", "Dec 21"],
    ["2025-12-20T02:00:00Z", "Dec 20, 2025"],
  ])("shows %s as %s", (iso, shown) => {
    expect(postedAt(iso, now)).toBe(shown);
  });
});
