// The community feed: posts, reactions, comments, reports and moderation.
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import { z } from "zod";
import { api } from "./client";

const iso = z.iso.datetime({ offset: true });

export const feedCategories = [
  "community",
  "court_ad",
  "open_play",
  "tournament",
  "event",
  "club_update",
  "promo",
  "announcement",
  "advertisement",
  "system_advisory",
  "featured_club",
] as const;
export type FeedCategory = (typeof feedCategories)[number];
export const feedReactions = ["like", "love", "celebrate", "support"] as const;
export type FeedReaction = (typeof feedReactions)[number];
export const feedShareChannels = ["copy_link", "native", "facebook", "messenger", "x", "whatsapp", "email"] as const;
export type FeedShareChannel = (typeof feedShareChannels)[number];
/** Stored status: scheduled and expired posts are `published` with dates. */
export type FeedPostStatus = "draft" | "published" | "hidden" | "archived";
/** What administrators see, with scheduled and expired spelled out. */
export type FeedDisplayStatus = FeedPostStatus | "scheduled" | "expired";
export type FeedAuthorType = "user" | "venue" | "club" | "platform";
export type FeedVisibility = "public" | "members" | "club";
export type FeedReportReason = "spam" | "abuse" | "inappropriate" | "misleading" | "other";

const personShape = {
  id: z.string(),
  name: z.string(),
  avatar_url: z.string().nullable(),
  avatar_style: z.enum(["male", "female"]).nullable(),
  avatar_frame: z.enum(["classic", "champion", "emerald", "cobalt", "prism"]).nullable().catch(null),
  profile_open: z.boolean(),
};

/** A tagged player, venue owner or organizer: no email, phone or location. */
export const taggedPersonSchema = z.object({
  ...personShape,
  role: z.enum(["player", "owner", "organizer"]),
  affiliation: z.string().nullable(),
  link: z.string().nullable(),
});
export type FeedTaggedPerson = z.infer<typeof taggedPersonSchema>;

const reactionCountsSchema = z.object({
  like: z.number().int().nonnegative(),
  love: z.number().int().nonnegative(),
  celebrate: z.number().int().nonnegative(),
  support: z.number().int().nonnegative(),
});
export type FeedReactionCounts = z.infer<typeof reactionCountsSchema>;
const noReactions: FeedReactionCounts = { like: 0, love: 0, celebrate: 0, support: 0 };

const feedEventSchema = z.object({
  type: z.enum(["open_play", "tournament"]),
  id: z.string(),
  slug: z.string(),
  title: z.string(),
  starts_at: iso.nullable(),
  has_ended: z.boolean(),
});
export type FeedEvent = z.infer<typeof feedEventSchema>;

export const feedPostSchema = z.object({
  id: z.string(),
  author: z.object({
    ...personShape,
    type: z.enum(["user", "venue", "club", "platform"]),
    slug: z.string().nullable(),
    /** CourtFlex itself: shown with the app icon, never the Admin behind it. */
    is_official: z.boolean().optional(),
  }),
  // A type this app doesn't know yet still shows, as a community post.
  category: z.enum(feedCategories).catch("community"),
  title: z.string().nullish(),
  body: z.string(),
  advertiser: z.string().nullish(),
  images: z.array(z.object({ url: z.string(), width: z.number(), height: z.number() })),
  visibility: z.enum(["public", "members", "club"]),
  status: z.enum(["draft", "published", "hidden", "archived"]).catch("published"),
  display_status: z
    .enum(["draft", "published", "hidden", "archived", "scheduled", "expired"])
    .optional()
    .catch(undefined),
  hidden_reason: z.string().nullable(),
  venue: z.object({ slug: z.string(), name: z.string() }).nullable(),
  court: z.object({ id: z.string(), name: z.string() }).nullable(),
  event: feedEventSchema.nullable(),
  published_at: iso,
  expires_at: iso.nullish(),
  edited_at: iso.nullable(),
  cta: z.object({ label: z.string(), url: z.string() }).nullish(),
  is_sponsored: z.boolean().default(false),
  is_pinned: z.boolean().default(false),
  priority: z.number().int().default(0),
  tags: z.array(taggedPersonSchema).default([]),
  reactions_count: z.number().int().nonnegative(),
  reaction_counts: reactionCountsSchema.default(noReactions),
  comments_count: z.number().int().nonnegative(),
  shares_count: z.number().int().nonnegative().default(0),
  my_reaction: z.string().nullable(),
  can_manage: z.boolean(),
});
export type FeedPost = z.infer<typeof feedPostSchema>;

const replySchema = z.object({
  id: z.string(),
  parent_id: z.string().nullable(),
  /** Null once the comment was removed. */
  author: z.object({ ...personShape, is_official: z.boolean().optional() }).nullable(),
  body: z.string(),
  status: z.enum(["visible", "hidden", "deleted"]),
  created_at: iso,
  edited_at: iso.nullable(),
  is_mine: z.boolean(),
});
const feedCommentSchema = replySchema.extend({ replies: z.array(replySchema) });
export type FeedReply = z.infer<typeof replySchema>;
export type FeedComment = z.infer<typeof feedCommentSchema>;

const feedOptionsSchema = z.object({
  identities: z.array(
    z.object({
      type: z.enum(["user", "venue", "club", "platform"]),
      id: z.string(),
      name: z.string(),
      logo_url: z.string().nullable(),
      categories: z.array(z.enum(feedCategories)),
      events: z.array(feedEventSchema),
      courts: z.array(z.object({ id: z.string(), name: z.string() })),
    }),
  ),
  can_write: z.boolean(),
  blocked_reason: z.string().nullable(),
});
export type FeedOptions = z.infer<typeof feedOptionsSchema>;
export type FeedIdentity = FeedOptions["identities"][number];

/** Only CourtFlex administrators post, always as CourtFlex. */
export interface FeedPostInput {
  /** Older screens send these; the server always posts as CourtFlex. */
  author_type?: FeedAuthorType;
  author_id?: string;
  category: FeedCategory;
  title?: string;
  body: string;
  visibility: FeedVisibility;
  /** Draft or published. With `publish_at` in the future a published post is scheduled. */
  status?: "draft" | "published";
  publish_at?: string | null;
  expires_at?: string | null;
  is_pinned?: boolean;
  priority?: number;
  is_sponsored?: boolean;
  cta_label?: string | null;
  cta_url?: string | null;
  /** User ids of tagged players, venue owners and organizers. */
  tags?: string[];
  event?: Pick<FeedEvent, "type" | "id"> | null;
  court_id?: string | null;
  images: File[];
}

/** An edit: only what is sent changes. `tags` replaces the list when sent. */
export type FeedPostEdit = Partial<Omit<FeedPostInput, "images" | "author_type" | "author_id" | "status">> & {
  status?: "draft" | "published" | "archived";
};

const cursorMeta = z.object({ next_cursor: z.string().nullable() });
const feedPageSchema = z.object({ data: z.array(feedPostSchema), meta: cursorMeta });
const commentPageSchema = z.object({ data: z.array(feedCommentSchema), meta: cursorMeta });
export type FeedPage = z.infer<typeof feedPageSchema>;

export interface FeedFilter {
  category?: FeedCategory;
  mine?: boolean;
}

const F = ["feed"] as const;
export const feedKeys = {
  all: F,
  lists: [...F, "list"] as const,
  list: (filter: FeedFilter) => [...F, "list", filter.category ?? "all", !!filter.mine] as const,
  post: (id: string) => [...F, "post", id] as const,
  comments: (postId: string) => [...F, "comments", postId] as const,
  options: [...F, "options"] as const,
  unread: [...F, "unread"] as const,
};

// ── Reading ───────────────────────────────────────────────

export function useFeed(filter: FeedFilter = {}) {
  return useInfiniteQuery({
    queryKey: feedKeys.list(filter),
    queryFn: ({ pageParam }) =>
      api<FeedPage>("/feed", {
        query: { category: filter.category, mine: filter.mine ? "1" : undefined, before: pageParam },
        schema: feedPageSchema,
        paged: true,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.meta.next_cursor ?? undefined,
    staleTime: 30_000,
  });
}

export function useFeedPost(id: string) {
  return useQuery({
    queryKey: feedKeys.post(id),
    queryFn: () => api<FeedPost>(`/feed/${id}`, { schema: feedPostSchema }),
    enabled: id !== "",
  });
}

const feedUnreadSchema = z.object({ count: z.number().int().nonnegative(), max: z.number().int().positive() });
export type FeedUnread = z.infer<typeof feedUnreadSchema>;

/**
 * How many posts and ads went live since this person last opened the feed,
 * for the badge on the Feed tab. Checks every minute while the app is open.
 */
export function useFeedUnreadCount(enabled: boolean) {
  return useQuery({
    queryKey: feedKeys.unread,
    queryFn: () => api<FeedUnread>("/feed/unread-count", { schema: feedUnreadSchema }),
    enabled,
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    staleTime: 30_000,
  });
}

/** The person opened the feed: the badge clears at once and stays clear on every device. */
export function useMarkFeedSeen() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<FeedUnread>("/feed/seen", { method: "POST", schema: feedUnreadSchema }),
    onMutate: () => {
      qc.setQueryData<FeedUnread>(feedKeys.unread, (old) => (old ? { ...old, count: 0 } : old));
    },
    onSuccess: (data) => qc.setQueryData(feedKeys.unread, data),
  });
}

/** The badge text: "99+" past the server's cap, nothing when there's nothing new. */
export function feedUnreadLabel(unread: FeedUnread | undefined): string | undefined {
  if (!unread || unread.count === 0) return undefined;
  return unread.count > unread.max ? `${unread.max}+` : String(unread.count);
}

/** Who the signed-in person may post as, and what they can link. */
export function useFeedOptions(enabled: boolean) {
  return useQuery({
    queryKey: feedKeys.options,
    queryFn: () => api<FeedOptions>("/feed/options", { schema: feedOptionsSchema }),
    enabled,
    staleTime: 60_000,
  });
}

export function useFeedComments(postId: string, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: feedKeys.comments(postId),
    queryFn: ({ pageParam }) =>
      api(`/feed/${postId}/comments`, {
        query: { after: pageParam },
        schema: commentPageSchema,
        paged: true,
      }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => page.meta.next_cursor ?? undefined,
    enabled,
  });
}

// ── Changing what is on screen ────────────────────────────

/** Change one post everywhere it is on screen: every list, and its own page. */
export function patchFeedPost(qc: QueryClient, id: string, change: (post: FeedPost) => FeedPost) {
  qc.setQueriesData<InfiniteData<FeedPage>>(
    { queryKey: feedKeys.lists },
    (old) =>
      old && {
        ...old,
        pages: old.pages.map((page) => ({
          ...page,
          data: page.data.map((post) => (post.id === id ? change(post) : post)),
        })),
      },
  );
  qc.setQueryData<FeedPost>(feedKeys.post(id), (old) => old && change(old));
}

/** The post as it looks once this person's like is on or off. Doing it twice changes nothing. */
export function withLike(post: FeedPost, liked: boolean): FeedPost {
  if ((post.my_reaction !== null) === liked) return post;
  return {
    ...post,
    my_reaction: liked ? "like" : null,
    reactions_count: Math.max(0, post.reactions_count + (liked ? 1 : -1)),
  };
}

const reactionSchema = z.object({
  id: z.string(),
  reactions_count: z.number().int(),
  my_reaction: z.string().nullable(),
});

/** Shows the like at once, and takes it back if the server says no. */
export function useLikePost(id: string) {
  const qc = useQueryClient();
  const mutationKey = [...F, "like", id];
  return useMutation({
    mutationKey,
    // Quick taps are sent one at a time, so the last one wins.
    scope: { id: `feed-like-${id}` },
    mutationFn: (liked: boolean) =>
      api(`/feed/${id}/reaction`, { method: liked ? "PUT" : "DELETE", schema: reactionSchema }),
    onMutate: async (liked) => {
      await qc.cancelQueries({ queryKey: feedKeys.lists });
      await qc.cancelQueries({ queryKey: feedKeys.post(id) });
      patchFeedPost(qc, id, (post) => withLike(post, liked));
    },
    onError: (_error, liked) => patchFeedPost(qc, id, (post) => withLike(post, !liked)),
    onSuccess: ({ reactions_count, my_reaction }) => {
      // A newer tap is still on its way; its answer will have the final count.
      if (qc.isMutating({ mutationKey }) > 1) return;
      patchFeedPost(qc, id, (post) => ({ ...post, reactions_count, my_reaction }));
    },
  });
}

export function useCreatePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: FeedPostInput) => {
      const form = new FormData();
      form.append("category", input.category);
      if (input.title) form.append("title", input.title);
      form.append("body", input.body);
      form.append("visibility", input.visibility);
      if (input.status) form.append("status", input.status);
      if (input.publish_at) form.append("publish_at", input.publish_at);
      if (input.expires_at) form.append("expires_at", input.expires_at);
      if (input.is_pinned !== undefined) form.append("is_pinned", input.is_pinned ? "1" : "0");
      if (input.priority !== undefined) form.append("priority", String(input.priority));
      if (input.is_sponsored !== undefined) form.append("is_sponsored", input.is_sponsored ? "1" : "0");
      if (input.cta_url) {
        form.append("cta_url", input.cta_url);
        if (input.cta_label) form.append("cta_label", input.cta_label);
      }
      input.tags?.forEach((id) => form.append("tags[]", id));
      if (input.event) {
        form.append("event_type", input.event.type);
        form.append("event_id", input.event.id);
      }
      if (input.court_id) form.append("court_id", input.court_id);
      input.images.forEach((image) => form.append("images[]", image));
      return api<FeedPost>("/feed", { method: "POST", body: form, schema: feedPostSchema });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: feedKeys.lists }),
  });
}

export function useEditPost(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: string | FeedPostEdit) => {
      const { event, ...rest } = typeof input === "string" ? { body: input } : input;
      const body =
        event === undefined
          ? rest
          : { ...rest, event_type: event?.type ?? null, event_id: event?.id ?? null };
      return api<FeedPost>(`/feed/${id}`, { method: "PATCH", body, schema: feedPostSchema });
    },
    onSuccess: (saved) => {
      patchFeedPost(qc, id, () => saved);
      // A draft that is now live, or a live post now archived, moves between lists.
      void qc.invalidateQueries({ queryKey: feedKeys.lists });
      void qc.invalidateQueries({ queryKey: ["admin", "feed"] });
    },
  });
}

/** The post with this person's reaction set to `type`, or taken off. */
export function withReaction(post: FeedPost, type: FeedReaction | null): FeedPost {
  const before = (feedReactions as readonly string[]).includes(post.my_reaction ?? "")
    ? (post.my_reaction as FeedReaction)
    : null;
  if (before === type) return post;
  const counts = { ...post.reaction_counts };
  if (before) counts[before] = Math.max(0, counts[before] - 1);
  if (type) counts[type] += 1;
  const added = (type ? 1 : 0) - (post.my_reaction !== null ? 1 : 0);
  return {
    ...post,
    my_reaction: type,
    reaction_counts: counts,
    reactions_count: Math.max(0, post.reactions_count + added),
  };
}

const reactionResultSchema = z.object({
  id: z.string(),
  reactions_count: z.number().int(),
  reaction_counts: reactionCountsSchema.optional(),
  my_reaction: z.string().nullable(),
});

/** Shows the reaction at once, and puts the old one back if the server says no. */
export function useReactToPost(id: string) {
  const qc = useQueryClient();
  const mutationKey = [...F, "react", id];
  return useMutation({
    mutationKey,
    scope: { id: `feed-like-${id}` },
    mutationFn: (type: FeedReaction | null) =>
      api(`/feed/${id}/reaction`, {
        method: type ? "PUT" : "DELETE",
        body: type ? { type } : undefined,
        schema: reactionResultSchema,
      }),
    onMutate: async (type) => {
      await qc.cancelQueries({ queryKey: feedKeys.lists });
      await qc.cancelQueries({ queryKey: feedKeys.post(id) });
      const previous =
        qc.getQueryData<FeedPost>(feedKeys.post(id))?.my_reaction ??
        qc
          .getQueriesData<InfiniteData<FeedPage>>({ queryKey: feedKeys.lists })
          .flatMap(([, data]) => data?.pages.flatMap((page) => page.data) ?? [])
          .find((post) => post.id === id)?.my_reaction ??
        null;
      patchFeedPost(qc, id, (post) => withReaction(post, type));
      return { previous: previous as FeedReaction | null };
    },
    onError: (_error, _type, context) =>
      patchFeedPost(qc, id, (post) => withReaction(post, context?.previous ?? null)),
    onSuccess: ({ reactions_count, reaction_counts, my_reaction }) => {
      if (qc.isMutating({ mutationKey }) > 1) return;
      patchFeedPost(qc, id, (post) => ({
        ...post,
        reactions_count,
        my_reaction,
        reaction_counts: reaction_counts ?? post.reaction_counts,
      }));
    },
  });
}

/** Counts a share. Sharing again from the same account counts once. */
export function useSharePost(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (channel: FeedShareChannel) =>
      api(`/feed/${id}/shares`, {
        method: "POST",
        body: { channel },
        schema: z.object({ id: z.string(), shares_count: z.number().int() }),
      }),
    onSuccess: ({ shares_count }) => patchFeedPost(qc, id, (post) => ({ ...post, shares_count })),
  });
}

/** Players, venue owners and organizers an administrator can tag. */
export function useTagSearch(q: string) {
  const term = q.trim();
  return useQuery({
    queryKey: [...F, "people", term],
    queryFn: () => api(`/feed/people`, { query: { q: term }, schema: z.array(taggedPersonSchema) }),
    enabled: term.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

export function useDeletePost(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api(`/feed/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: feedKeys.lists }),
  });
}

function useCommentRefresh(postId: string) {
  const qc = useQueryClient();
  return (countChange: number) => {
    if (countChange !== 0) {
      patchFeedPost(qc, postId, (post) => ({
        ...post,
        comments_count: Math.max(0, post.comments_count + countChange),
      }));
    }
    return qc.invalidateQueries({ queryKey: feedKeys.comments(postId) });
  };
}

export function useAddComment(postId: string) {
  const refresh = useCommentRefresh(postId);
  return useMutation({
    mutationFn: (input: { body: string; reply_to?: string }) =>
      api(`/feed/${postId}/comments`, { method: "POST", body: input }),
    onSuccess: () => refresh(1),
  });
}

export function useEditComment(postId: string) {
  const refresh = useCommentRefresh(postId);
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) =>
      api(`/feed/comments/${id}`, { method: "PATCH", body: { body } }),
    onSuccess: () => refresh(0),
  });
}

export function useDeleteComment(postId: string) {
  const refresh = useCommentRefresh(postId);
  return useMutation({
    mutationFn: (id: string) => api(`/feed/comments/${id}`, { method: "DELETE" }),
    onSuccess: () => refresh(-1),
  });
}

export function useReportFeed() {
  return useMutation({
    mutationFn: (input: {
      subject_type: "post" | "comment";
      subject_id: string;
      reason: FeedReportReason;
      details?: string;
    }) => api("/feed/reports", { method: "POST", body: input }),
  });
}

// ── Moderation (Super Admin) ──────────────────────────────

const personRef = z.object({ id: z.string(), name: z.string() });
const pageMeta = z.object({ page: z.number(), pages: z.number(), total: z.number() });

const moderatedSubjectSchema = z.object({
  type: z.enum(["post", "comment"]),
  id: z.string(),
  post_id: z.string(),
  title: z.string().nullish(),
  category: z.enum(feedCategories).nullish().catch(null),
  body: z.string(),
  status: z.enum(["published", "hidden", "deleted", "draft", "archived"]),
  display_status: z
    .enum(["published", "hidden", "deleted", "draft", "archived", "scheduled", "expired"])
    .optional()
    .catch(undefined),
  is_pinned: z.boolean().optional(),
  published_at: iso.nullish(),
  expires_at: iso.nullish(),
  tags_count: z.number().int().optional(),
  reactions_count: z.number().int().optional(),
  comments_count: z.number().int().optional(),
  shares_count: z.number().int().optional(),
  hidden_reason: z.string().nullable(),
  /** The venue, club or CourtFlex it was posted for, when that isn't the person. */
  posted_as: z.string().nullable(),
  author: personRef.nullable(),
  images: z.array(z.string()),
  created_at: iso.nullable(),
});
export type ModeratedSubject = z.infer<typeof moderatedSubjectSchema>;

const reportedSchema = z.object({
  subject: moderatedSubjectSchema,
  reports_count: z.number(),
  last_reported_at: iso,
  reports: z.array(
    z.object({
      id: z.string(),
      reason: z.enum(["spam", "abuse", "inappropriate", "misleading", "other"]),
      details: z.string().nullable(),
      status: z.enum(["open", "dismissed", "upheld", "removed"]),
      reporter: personRef,
    }),
  ),
});
export type ReportedSubject = z.infer<typeof reportedSchema>;

const restrictionSchema = z.object({
  id: z.string(),
  user: personRef,
  reason: z.string(),
  ends_at: iso.nullable(),
  created_at: iso,
  created_by: z.string(),
});
export type FeedRestriction = z.infer<typeof restrictionSchema>;

const historySchema = z.object({
  id: z.string(),
  at: iso,
  by: z.string(),
  summary: z.string(),
  about: z.string(),
  reason: z.string().nullable(),
});

const M = ["admin", "feed"] as const;

function useModerationList<T>(path: string, item: z.ZodType<T>, query: Record<string, string | undefined>) {
  return useQuery({
    queryKey: [...M, path, query],
    queryFn: () =>
      api(`/admin/feed/${path}`, {
        query,
        schema: z.object({ data: z.array(item), meta: pageMeta }),
        paged: true,
      }),
    placeholderData: keepPreviousData,
  });
}

export const useFeedReports = (status: "open" | "resolved", page: number) =>
  useModerationList("reports", reportedSchema, { status, page: String(page) });
export const useModeratedPosts = (q: string, status: string, page: number) =>
  useModerationList("posts", moderatedSubjectSchema, { q, status, page: String(page) });
export const useFeedRestrictions = (page: number) =>
  useModerationList("restrictions", restrictionSchema, { page: String(page) });
export const useFeedHistory = (page: number) =>
  useModerationList("history", historySchema, { page: String(page) });

function useModeration<Input>(send: (input: Input) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: send,
    // Someone else may have handled it first, so a refusal refreshes the list too.
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: M });
      void qc.invalidateQueries({ queryKey: F });
    },
  });
}

export const useModerateFeed = () =>
  useModeration(
    ({
      type,
      id,
      ...body
    }: {
      type: "post" | "comment";
      id: string;
      action: "hide" | "restore";
      reason?: string;
    }) => api(`/admin/feed/${type}s/${id}/moderate`, { method: "POST", body }),
  );
export const useDismissReports = () =>
  useModeration((body: { subject_type: "post" | "comment"; subject_id: string }) =>
    api("/admin/feed/reports/dismiss", { method: "POST", body }),
  );
export const useRestrictFromFeed = () =>
  useModeration((body: { user_id: string; reason: string; days?: number }) =>
    api("/admin/feed/restrictions", { method: "POST", body }),
  );
export const useLiftFeedRestriction = () =>
  useModeration((id: string) => api(`/admin/feed/restrictions/${id}/lift`, { method: "POST" }));
