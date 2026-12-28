import { QueryClient, type InfiniteData } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import {
  feedKeys,
  feedPostSchema,
  feedUnreadLabel,
  patchFeedPost,
  withLike,
  withReaction,
  type FeedPage,
  type FeedPost,
} from "./feed";

const post = (over: Partial<FeedPost> = {}): FeedPost => ({
  id: "1",
  author: {
    id: "7",
    type: "user",
    slug: null,
    name: "Ben",
    avatar_url: null,
    avatar_style: "male",
    avatar_frame: null,
    profile_open: true,
  },
  category: "community",
  body: "Hello",
  images: [],
  visibility: "public",
  status: "published",
  hidden_reason: null,
  venue: null,
  court: null,
  event: null,
  published_at: "2026-12-23T08:00:00Z",
  edited_at: null,
  is_sponsored: false,
  is_pinned: false,
  priority: 0,
  tags: [],
  reactions_count: 2,
  reaction_counts: { like: 2, love: 0, celebrate: 0, support: 0 },
  comments_count: 0,
  shares_count: 0,
  my_reaction: null,
  can_manage: false,
  ...over,
});

const page = (...data: FeedPost[]): FeedPage => ({ data, meta: { next_cursor: null } });

describe("withLike", () => {
  it("adds one like, and taking it back restores the post exactly", () => {
    const before = post();
    const liked = withLike(before, true);
    expect(liked).toMatchObject({ my_reaction: "like", reactions_count: 3 });
    expect(withLike(liked, false)).toEqual(before);
  });

  it("does not count the same like twice", () => {
    const liked = withLike(post(), true);
    expect(withLike(liked, true).reactions_count).toBe(3);
  });

  it("never shows fewer than zero likes", () => {
    expect(withLike(post({ my_reaction: "like", reactions_count: 0 }), false).reactions_count).toBe(0);
  });
});

describe("patchFeedPost", () => {
  it("changes the post in every list and on its own page, and leaves the others alone", () => {
    const qc = new QueryClient();
    const other = post({ id: "2" });
    const list = (...pages: FeedPage[]): InfiniteData<FeedPage> => ({
      pages,
      pageParams: pages.map(() => undefined),
    });
    qc.setQueryData(feedKeys.list({}), list(page(other), page(post())));
    qc.setQueryData(feedKeys.list({ category: "community" }), list(page(post())));
    qc.setQueryData(feedKeys.post("1"), post());

    patchFeedPost(qc, "1", (row) => withLike(row, true));

    const all = qc.getQueryData<InfiniteData<FeedPage>>(feedKeys.list({}))!;
    expect(all.pages[0]!.data[0]).toEqual(other);
    expect(all.pages[1]!.data[0]!.reactions_count).toBe(3);
    const filtered = qc.getQueryData<InfiniteData<FeedPage>>(feedKeys.list({ category: "community" }))!;
    expect(filtered.pages[0]!.data[0]!.my_reaction).toBe("like");
    expect(qc.getQueryData<FeedPost>(feedKeys.post("1"))!.reactions_count).toBe(3);
  });
});

it("still shows a post when the author has a ring design this version doesn't know", () => {
  const raw = post();
  const parsed = feedPostSchema.parse({ ...raw, author: { ...raw.author, avatar_frame: "new-ring" } });
  expect(parsed.author.avatar_frame).toBeNull();
});

describe("withReaction", () => {
  it("switching reactions moves the count between types without adding one", () => {
    const loved = withReaction(post(), "love");
    expect(loved).toMatchObject({ my_reaction: "love", reactions_count: 3 });
    expect(loved.reaction_counts).toEqual({ like: 2, love: 1, celebrate: 0, support: 0 });

    const supported = withReaction(loved, "support");
    expect(supported).toMatchObject({ my_reaction: "support", reactions_count: 3 });
    expect(supported.reaction_counts).toEqual({ like: 2, love: 0, celebrate: 0, support: 1 });

    expect(withReaction(supported, null)).toMatchObject({ my_reaction: null, reactions_count: 2 });
    expect(withReaction(supported, "support")).toBe(supported);
  });

  it("an older server's post still reads, with no tags, pins or shares", () => {
    const { tags, is_pinned, shares_count, reaction_counts, ...older } = post();
    void tags;
    void is_pinned;
    void shares_count;
    void reaction_counts;
    const parsed = feedPostSchema.parse({ ...older, category: "something_new" });
    expect(parsed).toMatchObject({ category: "community", tags: [], is_pinned: false, shares_count: 0 });
  });
});

describe("feedUnreadLabel", () => {
  it("shows nothing when there's nothing new, the count up to the cap, then cap+", () => {
    expect(feedUnreadLabel(undefined)).toBeUndefined();
    expect(feedUnreadLabel({ count: 0, max: 99 })).toBeUndefined();
    expect(feedUnreadLabel({ count: 7, max: 99 })).toBe("7");
    expect(feedUnreadLabel({ count: 99, max: 99 })).toBe("99");
    expect(feedUnreadLabel({ count: 100, max: 99 })).toBe("99+");
  });
});
