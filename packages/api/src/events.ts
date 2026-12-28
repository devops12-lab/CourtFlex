// What sessions and tournaments share: finding them, who may open them, the
// discussion inside them, and the final report.
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
} from "@tanstack/react-query";
import { z } from "zod";
import { api, ApiError } from "./client";
import {
  connectivityManager,
  isOfflineSyncEnabled,
  readOfflineSessions,
  readOfflineTournaments,
  withOfflineQueryCache,
} from "./offline";
import type { SessionScope } from "./open-play-hooks";
import { sessionSchema } from "./open-play-schemas";
import type { MatchmakingFormat, OpenPlaySession, SkillLevel } from "./open-play-types";
import { tournamentSummarySchema } from "./tournament-schemas";
import type { MatchType } from "./match-types";
import type { TournamentFormat, TournamentStatus, TournamentSummary } from "./tournament-types";
import type { UUID } from "./types";

const iso = z.iso.datetime({ offset: true });

/** How the API names the two kinds of event. */
export type EventType = "open_play" | "tournament";

// ── Finding events ────────────────────────────────────────

export type EventSort = "soonest" | "newest" | "nearest";

export interface EventSearch {
  search?: string;
  /** Days in the Philippines, as 2027-03-12. */
  dateFrom?: string;
  dateTo?: string;
  price?: "" | "free" | "paid";
  openSpots?: boolean;
  level?: SkillLevel | "";
  /** Where the person is, only while they look near them. Never saved. */
  near?: { lat: number; lng: number; radiusKm: number } | null;
  sort?: EventSort;
  page: number;
  perPage?: number;
}

const pageMetaSchema = z.object({
  page: z.number(),
  per_page: z.number(),
  last_page: z.number(),
  total: z.number(),
});
export type EventPageMeta = z.infer<typeof pageMetaSchema>;

const tournamentPageMetaSchema = pageMetaSchema.extend({
  counts: z.object({ registration: z.number(), in_progress: z.number(), completed: z.number() }).optional(),
});

/** Two decimals is about a kilometre: enough for a distance, not for an address. */
const rough = (value: number) => value.toFixed(2);

export function eventSearchQuery(search: EventSearch): Record<string, string | undefined> {
  return {
    search: search.search?.trim() || undefined,
    date_from: search.dateFrom || undefined,
    date_to: search.dateTo || undefined,
    price: search.price || undefined,
    open_spots: search.openSpots ? "1" : undefined,
    level: search.level || undefined,
    lat: search.near ? rough(search.near.lat) : undefined,
    lng: search.near ? rough(search.near.lng) : undefined,
    radius_km: search.near ? String(search.near.radiusKm) : undefined,
    sort: search.near ? "nearest" : search.sort,
    page: String(search.page),
    per_page: String(search.perPage ?? 12),
  };
}

const isOffline = () => isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline();

/** What this device saved, a page at a time, while the server can't be reached. */
async function pageOf<T>(rows: Promise<T[]>, search: EventSearch) {
  const all = await rows;
  const size = search.perPage ?? 12;
  return {
    data: all.slice((search.page - 1) * size, search.page * size),
    meta: {
      page: search.page,
      per_page: size,
      last_page: Math.max(1, Math.ceil(all.length / size)),
      total: all.length,
    },
  };
}

const isNetworkError = (error: unknown) => error instanceof ApiError && error.kind === "network";

/** The first page is kept for when the connection drops, but never a search near someone. */
async function onlineOrSaved<T>(
  store: "cached_open_play" | "cached_tournaments",
  key: string,
  search: EventSearch,
  online: () => Promise<T>,
  saved: () => Promise<T>,
): Promise<T> {
  if (isOffline()) return saved();
  try {
    return search.page === 1 && !search.near
      ? await withOfflineQueryCache(isOfflineSyncEnabled(), store, key, online, isNetworkError)
      : await online();
  } catch (error) {
    if (isOfflineSyncEnabled() && isNetworkError(error)) return saved();
    throw error;
  }
}

export interface SessionSearch extends EventSearch {
  scope: SessionScope;
  format?: MatchmakingFormat | "";
  playMode?: "" | "singles" | "doubles";
}

export interface EventPage<T, M = EventPageMeta> {
  data: T[];
  meta: M;
}

/** Sessions that match, a page at a time. */
export function useSessionDiscovery(search: SessionSearch) {
  return useQuery({
    queryKey: ["op", "discover", search],
    queryFn: () =>
      onlineOrSaved<EventPage<OpenPlaySession>>(
        "cached_open_play",
        `open_play:discover:${JSON.stringify(search)}`,
        search,
        () =>
          api("/open-play", {
            query: {
              ...eventSearchQuery(search),
              scope: search.scope,
              format: search.format || undefined,
              play_mode: search.playMode || undefined,
            },
            schema: z.object({ data: z.array(sessionSchema), meta: pageMetaSchema }),
            paged: true,
          }),
        () => pageOf(readOfflineSessions(search), search),
      ),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
    refetchIntervalInBackground: false,
  });
}

export interface TournamentSearch extends EventSearch {
  status?: TournamentStatus | "";
  format?: TournamentFormat | "";
  matchType?: MatchType | "";
}

/** Tournaments that match, a page at a time, with how many there are at each stage. */
export function useTournamentDiscovery(search: TournamentSearch) {
  return useQuery({
    queryKey: ["tournaments", "discover", search],
    queryFn: () =>
      onlineOrSaved<EventPage<TournamentSummary, z.infer<typeof tournamentPageMetaSchema>>>(
        "cached_tournaments",
        `tournaments:discover:${JSON.stringify(search)}`,
        search,
        () =>
          api("/tournaments", {
            query: {
              ...eventSearchQuery(search),
              status: search.status || undefined,
              format: search.format || undefined,
              match_type: search.matchType || undefined,
            },
            schema: z.object({ data: z.array(tournamentSummarySchema), meta: tournamentPageMetaSchema }),
            paged: true,
          }),
        () => pageOf(readOfflineTournaments(search.status || undefined), search),
      ),
    placeholderData: keepPreviousData,
  });
}

// ── People in an event ────────────────────────────────────

const personSchema = z.object({
  id: z.string(),
  name: z.string(),
  avatar_url: z.string().nullable(),
  avatar_style: z.enum(["male", "female"]).nullable(),
  avatar_frame: z.enum(["classic", "champion", "emerald", "cobalt", "prism"]).nullable().catch(null),
  profile_open: z.boolean(),
});
export type EventPerson = z.infer<typeof personSchema>;

const eventPath = (type: EventType, id: UUID, rest: string) =>
  `/events/${type}/${encodeURIComponent(id)}/${rest}`;

const inviteSchema = z.object({ player: personSchema, joined: z.boolean(), invited_at: iso });
export type EventInvite = z.infer<typeof inviteSchema>;
const invitesSchema = z.array(inviteSchema);

/** Players the host lets into an event that isn't open to everyone. Host only. */
export function useEventInvites(type: EventType, id: UUID, enabled = true) {
  return useQuery({
    queryKey: ["event-invites", type, id],
    queryFn: () => api(eventPath(type, id, "invites"), { schema: invitesSchema }),
    enabled,
  });
}

export function useInviteToEvent(type: EventType, id: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userIds: string[]) =>
      api(eventPath(type, id, "invites"), {
        method: "POST",
        body: { user_ids: userIds.map(Number) },
        schema: invitesSchema,
      }),
    onSuccess: (rows) => qc.setQueryData(["event-invites", type, id], rows),
  });
}

export function useRemoveInvite(type: EventType, id: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) =>
      api(eventPath(type, id, `invites/${userId}`), { method: "DELETE", schema: invitesSchema }),
    onSuccess: (rows) => qc.setQueryData(["event-invites", type, id], rows),
  });
}

// ── Discussion ────────────────────────────────────────────

const messageSchema = z.object({
  id: z.string(),
  kind: z.enum(["message", "announcement", "update"]),
  /** Null once it was removed. */
  body: z.string().nullable(),
  status: z.enum(["visible", "hidden", "deleted"]),
  hidden_reason: z.string().nullable(),
  /** Null for updates CourtFlex wrote. */
  author: personSchema.nullable(),
  is_host: z.boolean(),
  is_mine: z.boolean(),
  is_author_muted: z.boolean(),
  can_remove: z.boolean(),
  at: iso,
});
export type EventMessage = z.infer<typeof messageSchema>;

const messagePageSchema = z.object({
  data: z.array(messageSchema),
  meta: z.object({
    next_before: z.string().nullable(),
    unread: z.number(),
    last_read_id: z.string(),
    can_post: z.boolean(),
    can_announce: z.boolean(),
    blocked_reason: z.string().nullable(),
    is_member: z.boolean(),
  }),
});
export type EventMessagePage = z.infer<typeof messagePageSchema>;

const discussionKey = (type: EventType, id: UUID) => ["event-messages", type, id] as const;

/** Newest first. New messages show up on their own while the page is open. */
export function useEventMessages(type: EventType, id: UUID, enabled = true) {
  return useInfiniteQuery({
    queryKey: discussionKey(type, id),
    queryFn: ({ pageParam }) =>
      api(eventPath(type, id, "messages"), {
        query: { before: pageParam ?? undefined },
        schema: messagePageSchema,
        paged: true,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.meta.next_before,
    enabled,
    refetchInterval: 20_000,
    refetchIntervalInBackground: false,
  });
}

function useDiscussionChange<Input>(type: EventType, id: UUID, send: (input: Input) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: send,
    // Someone else may have changed it first, so a refusal refreshes it too.
    onSettled: () => qc.invalidateQueries({ queryKey: discussionKey(type, id) }),
  });
}

export const usePostEventMessage = (type: EventType, id: UUID) =>
  useDiscussionChange(type, id, (input: { body: string; kind: "message" | "announcement" }) =>
    api(eventPath(type, id, "messages"), { method: "POST", body: input, schema: messageSchema }),
  );

export const useRemoveEventMessage = (type: EventType, id: UUID) =>
  useDiscussionChange(type, id, (input: { id: string; reason?: string }) =>
    api(eventPath(type, id, `messages/${input.id}`), {
      method: "DELETE",
      body: { reason: input.reason?.trim() || null },
    }),
  );

export const useRestoreEventMessage = (type: EventType, id: UUID) =>
  useDiscussionChange(type, id, (messageId: string) =>
    api(eventPath(type, id, `messages/${messageId}/restore`), { method: "POST" }),
  );

export const useMuteInEvent = (type: EventType, id: UUID) =>
  useDiscussionChange(type, id, (input: { userId: string; muted: boolean }) =>
    api(eventPath(type, id, `muted/${input.userId}`), { method: input.muted ? "PUT" : "DELETE" }),
  );

/** The unread count drops at once; the server keeps it for the person's other devices. */
export function useReadEventMessages(type: EventType, id: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (messageId: string) =>
      api(eventPath(type, id, "messages/read"), {
        method: "POST",
        body: { message_id: Number(messageId) },
      }),
    onSuccess: () =>
      qc.setQueryData<InfiniteData<EventMessagePage>>(
        discussionKey(type, id),
        (old) =>
          old && {
            ...old,
            pages: old.pages.map((page) => ({ ...page, meta: { ...page.meta, unread: 0 } })),
          },
      ),
  });
}

// ── Ending a session, and the final report ────────────────

const completionCheckSchema = z.object({
  key: z.string(),
  ok: z.boolean(),
  /** Stops the session from ending. */
  blocks: z.boolean(),
  /** The host may end the session anyway. */
  can_skip: z.boolean(),
  message: z.string(),
});
export type CompletionCheck = z.infer<typeof completionCheckSchema>;

export function useCompletionChecks(sessionId: UUID, enabled: boolean) {
  return useQuery({
    queryKey: ["op", "completion", sessionId],
    queryFn: () => api(`/open-play/${sessionId}/completion`, { schema: z.array(completionCheckSchema) }),
    enabled,
    staleTime: 0,
  });
}

const reportStatsSchema = z.object({
  /** Places in `people`; empty for tournament entries, which have a name. */
  ids: z.array(z.string()),
  name: z.string().nullable(),
  games: z.number(),
  wins: z.number(),
  losses: z.number(),
  win_pct: z.number(),
  points_for: z.number(),
  points_against: z.number(),
  point_diff: z.number(),
});
export type ReportStats = z.infer<typeof reportStatsSchema>;

const reportSideSchema = z.object({ ids: z.array(z.string()), name: z.string().nullable() });
export type ReportSide = z.infer<typeof reportSideSchema>;

const reportMatchSchema = z.object({
  id: z.string(),
  round: z.number().nullable(),
  label: z.string().nullable(),
  group: z.string().nullable(),
  court_id: z.string().nullable(),
  sides: z.array(reportSideSchema),
  score: z.string().nullable(),
  winner_side: z.number().nullable(),
  started_at: iso.nullable(),
  ended_at: iso.nullable(),
});
export type ReportMatch = z.infer<typeof reportMatchSchema>;

const reportSchema = z.object({
  event_type: z.enum(["open_play", "tournament"]),
  event_id: z.string(),
  name: z.string(),
  link: z.string(),
  version: z.number(),
  generated_at: iso,
  corrected_at: iso.nullable(),
  can_manage: z.boolean(),
  summary: z.object({
    started_at: iso.nullable(),
    ended_at: iso.nullable(),
    duration_minutes: z.number().nullable(),
    participants: z.number(),
    entries: z.number().optional(),
    checked_in: z.number().nullable(),
    no_shows: z.number().nullable(),
    matches: z.number(),
    cancelled_matches: z.number(),
    rounds: z.number(),
    groups: z.array(z.string()),
    is_ranked: z.boolean(),
  }),
  people: z.record(z.string(), personSchema.extend({ group: z.string().nullable(), is_guest: z.boolean() })),
  winners: z.array(
    reportSideSchema.extend({ place: z.number(), label: z.string(), group: z.string().nullable() }),
  ),
  standings: z.array(z.object({ name: z.string().nullable(), rows: z.array(reportStatsSchema) })),
  player_stats: z.array(reportStatsSchema),
  matches: z.array(reportMatchSchema),
  courts: z.array(z.object({ id: z.string(), name: z.string(), matches: z.number(), minutes: z.number() })),
  /** Only for whoever handles the event's money. */
  payments: z
    .object({
      collected: z.string(),
      refunded: z.string(),
      waiting: z.string(),
      waiting_count: z.number(),
    })
    .nullable(),
});
export type EventReport = z.infer<typeof reportSchema>;

/** The final report of a finished event. Whoever can open the event can read it. */
export function useEventReport(type: EventType, id: UUID | undefined, token?: string | null) {
  return useQuery({
    queryKey: ["event-report", type, id, token ?? null],
    queryFn: () =>
      api(eventPath(type, id!, "report"), { query: { token: token ?? undefined }, schema: reportSchema }),
    enabled: !!id,
  });
}
