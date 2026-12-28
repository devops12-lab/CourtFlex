import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./client";
import {
  advanceTournamentOffline,
  clearOfflineStart,
  isOfflineFeatureEnabled,
  connectivityManager,
  isOfflineSyncEnabled,
  listCachedRecords,
  localMatchView,
  readOfflineMatchDetail,
  readOfflineMatches,
  recordOfflineResult,
  recordOfflineStart,
  recordOfflineTap,
  withOfflineQueryCache,
} from "./offline";
import type { MatchDetail, MatchInput, MatchSummary, PlayerStats, ScoreEventView } from "./match-types";
import type { Side } from "./scoring";
import { z } from "zod";
import {
  matchDetailSchema,
  matchSummarySchema,
  playerStatsSchema,
  scoreEventViewSchema,
} from "./match-schemas";

export const matchKeys = {
  all: ["matches"] as const,
  mine: ["matches", "mine"] as const,
  venue: (clubId: string) => ["matches", "venue", clubId] as const,
  one: (id: string) => ["matches", "one", id] as const,
  events: (id: string) => ["matches", "events", id] as const,
};

/** The signed-in player's matches: live, upcoming and recent. */
export function useMyMatches() {
  return useQuery({
    queryKey: matchKeys.mine,
    queryFn: async () => {
      if (isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline()) {
        return readOfflineMatches();
      }
      try {
        return await withOfflineQueryCache(
          isOfflineSyncEnabled(),
          "cached_matches",
          "matches:mine",
          () => api<MatchSummary[]>("/player/matches", { schema: z.array(matchSummarySchema) }),
          (err) => err instanceof ApiError && err.kind === "network",
        );
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          return readOfflineMatches();
        }
        throw err;
      }
    },
  });
}

/** Matches on a venue's courts, for its staff. */
export function useVenueMatches(clubId: string) {
  return useQuery({
    queryKey: matchKeys.venue(clubId),
    queryFn: async () => {
      if (isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline()) {
        return readOfflineMatches(clubId);
      }
      try {
        return await withOfflineQueryCache(
          isOfflineSyncEnabled(),
          "cached_matches",
          `matches:venue:${clubId}`,
          () => api<MatchSummary[]>(`/clubs/${clubId}/matches`, { schema: z.array(matchSummarySchema) }),
          (err) => err instanceof ApiError && err.kind === "network",
        );
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          return readOfflineMatches(clubId);
        }
        throw err;
      }
    },
    refetchInterval: 10_000,
  });
}

/**
 * One match. While it's being played, it checks for new points every second:
 * the server's score is the official one (the real backend pushes instead).
 */
/** One match: from the server, or offline from this device with the taps not sent yet. */
async function loadMatch(id: string): Promise<MatchDetail> {
  if (isOfflineSyncEnabled() && (!connectivityManager.isBrowserOnline() || id.startsWith("tmp_"))) {
    const local = await readOfflineMatchDetail(id);
    if (local) return local;
  }
  try {
    const fresh = await withOfflineQueryCache(
      isOfflineSyncEnabled(),
      "cached_matches",
      `match:${id}`,
      () => api<MatchDetail>(`/matches/${id}`, { schema: matchDetailSchema }),
      (err) => err instanceof ApiError && err.kind === "network",
    );
    if (!isOfflineSyncEnabled()) return fresh;
    if (fresh.status !== "scheduled") void clearOfflineStart(id);
    // Taps made offline that are still on their way: keep them on screen, so the score never jumps back.
    return await localMatchView(fresh);
  } catch (err) {
    if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
      const local = await readOfflineMatchDetail(id);
      if (local) return local;
    }
    throw err;
  }
}

/**
 * Saves these matches' full details on this device (with every tap, for whoever scores),
 * so they open and can be scored offline. Returns how many couldn't be saved.
 */
export async function prefetchMatchesForOffline(
  qc: ReturnType<typeof useQueryClient>,
  ids: string[],
): Promise<{ failed: number }> {
  const results = await Promise.allSettled(
    ids.map((id) =>
      qc.fetchQuery({ queryKey: matchKeys.one(id), queryFn: () => loadMatch(id), staleTime: 0 }),
    ),
  );
  return { failed: results.filter((r) => r.status === "rejected").length };
}

export function useMatch(id: string | undefined) {
  return useQuery({
    queryKey: matchKeys.one(id ?? ""),
    queryFn: () => {
      if (!id) throw new Error("Missing match ID.");
      return loadMatch(id);
    },
    enabled: !!id,
    refetchInterval: (q) => (q.state.data?.status === "in_progress" ? 1_000 : 10_000),
    refetchIntervalInBackground: false,
  });
}

export function useMatchEvents(id: string, enabled: boolean) {
  return useQuery({
    queryKey: matchKeys.events(id),
    queryFn: async () => {
      if (isOfflineSyncEnabled() && (!connectivityManager.isBrowserOnline() || id.startsWith("tmp_"))) {
        const rows = await listCachedRecords<Record<string, unknown>>("cached_scores");
        return rows
          .map((r) => r.data)
          .filter((e) => String(e.match_id ?? "") === id)
          .sort((a, b) => Number(a.seq ?? 0) - Number(b.seq ?? 0))
          .map((e, idx): ScoreEventView => ({
            seq: Number(e.seq ?? idx + 1),
            type: e.type === "undo" ? "undo" : "rally",
            winner: e.winner === 0 || e.winner === 1 ? e.winner : null,
            game: 1,
            called_after: "",
            scorer: { id: String(e.scorer_id ?? ""), name: "You" },
            at: String(e.created_at ?? new Date().toISOString()),
          }));
      }
      return api<ScoreEventView[]>(`/matches/${id}/events`, { schema: z.array(scoreEventViewSchema) });
    },
    enabled,
  });
}

export function useCreateMatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: MatchInput) =>
      api<MatchDetail>("/matches", { method: "POST", body: input, schema: matchDetailSchema }),
    onSuccess: (m) => {
      qc.setQueryData(matchKeys.one(m.id), m);
      void qc.invalidateQueries({ queryKey: matchKeys.all });
    },
  });
}

/** A fresh id per tap, so a retry after a dropped connection never adds the point twice. */
export const newEventId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

/**
 * Changes a match on the server. Scores and results are never kept on the phone
 * for later: other people act on them right away, so the scorer has to know
 * whether they arrived.
 */
export function postMatch(id: string, path: string, body: unknown): Promise<MatchDetail> {
  if (id.startsWith("tmp_"))
    return Promise.reject(new Error("This match is still uploading from your phone. Try again in a moment."));
  return api<MatchDetail>(`/matches/${id}/${path}`, { method: "POST", body, schema: matchDetailSchema });
}

function useMatchAction<T>(id: string, path: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: T) => postMatch(id, path, body),
    onSuccess: (m) => {
      qc.setQueryData(matchKeys.one(id), m);
      void qc.invalidateQueries({ queryKey: matchKeys.events(id) });
      void qc.invalidateQueries({ queryKey: matchKeys.mine });
      void qc.invalidateQueries({ queryKey: [...matchKeys.all, "stats"] });
    },
  });
}

/** Scoring keeps working offline when the app's offline mode is on and the match is on this device. */
export function canScoreOffline(m: Pick<MatchDetail, "events"> | undefined): boolean {
  return isOfflineFeatureEnabled("scoring") && !!m?.events;
}

/**
 * Online, sends the change; offline (or when the connection drops mid-send), saves it on this
 * device and queues it with the same id, so a change that did arrive is never applied twice.
 */
async function sendOrKeep(
  qc: ReturnType<typeof useQueryClient>,
  id: string,
  send: () => Promise<MatchDetail>,
  keep: (base: MatchDetail) => Promise<MatchDetail>,
): Promise<MatchDetail> {
  const base = qc.getQueryData<MatchDetail>(matchKeys.one(id));
  const offlineReady = canScoreOffline(base);
  const offline = !connectivityManager.isBrowserOnline();
  if (offlineReady && (offline || id.startsWith("tmp_"))) return keep(base!);
  try {
    return await send();
  } catch (err) {
    if (offlineReady && err instanceof ApiError && err.kind === "network") return keep(base!);
    throw err;
  }
}

export function useStartMatch(id: string) {
  const qc = useQueryClient();
  return useMutation({
    // Runs offline too: it keeps the change on this device instead of waiting for a connection.
    networkMode: "always",
    mutationFn: (_body: Record<string, never> = {}) =>
      sendOrKeep(
        qc,
        id,
        () => postMatch(id, "start", {}),
        (base) => recordOfflineStart(base),
      ),
    onSuccess: (m) => {
      qc.setQueryData(matchKeys.one(id), m);
      void qc.invalidateQueries({ queryKey: matchKeys.mine });
    },
  });
}

/** One rally won by `winner`. `event_uuid` makes it safe to retry, online or from the offline queue. */
export function useScorePoint(id: string) {
  const qc = useQueryClient();
  return useMutation({
    // Runs offline too: it keeps the change on this device instead of waiting for a connection.
    networkMode: "always",
    mutationFn: (body: { event_uuid: string; winner: Side }) =>
      sendOrKeep(
        qc,
        id,
        () => postMatch(id, "score-events", body),
        (base) => recordOfflineTap({ base, eventUuid: body.event_uuid, type: "rally", winner: body.winner }),
      ),
    onSuccess: (m) => {
      qc.setQueryData(matchKeys.one(id), m);
      void qc.invalidateQueries({ queryKey: matchKeys.events(id) });
    },
  });
}

export function useUndoPoint(id: string) {
  const qc = useQueryClient();
  return useMutation({
    // Runs offline too: it keeps the change on this device instead of waiting for a connection.
    networkMode: "always",
    mutationFn: (body: { event_uuid: string }) =>
      sendOrKeep(
        qc,
        id,
        () => postMatch(id, "undo", body),
        (base) => recordOfflineTap({ base, eventUuid: body.event_uuid, type: "undo" }),
      ),
    onSuccess: (m) => {
      qc.setQueryData(matchKeys.one(id), m);
      void qc.invalidateQueries({ queryKey: matchKeys.events(id) });
    },
  });
}

export function useSubmitResult(id: string) {
  const qc = useQueryClient();
  return useMutation({
    // Runs offline too: it keeps the change on this device instead of waiting for a connection.
    networkMode: "always",
    mutationFn: (body: { winner?: Side; score?: string }) =>
      sendOrKeep(
        qc,
        id,
        () => postMatch(id, "submit-result", body),
        async (base) => {
          const saved = await recordOfflineResult({ base, winner: body.winner, score: body.score });
          // On the device running a knockout draw, the winner's next match is set up here too.
          await advanceTournamentOffline(saved).catch(() => null);
          return saved;
        },
      ),
    onSuccess: (m) => {
      qc.setQueryData(matchKeys.one(id), m);
      if (m.tournament) void qc.invalidateQueries({ queryKey: ["tournaments"] });
      void qc.invalidateQueries({ queryKey: matchKeys.mine });
      void qc.invalidateQueries({ queryKey: [...matchKeys.all, "stats"] });
    },
  });
}
/** Tells the host of an open play session that the recorded result is wrong. */
export function useReportResult(id: string, report: MatchDetail["report"] | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      api<unknown>(`/open-play/${report?.session_id}/matches/${report?.match_id}/correction-requests`, {
        method: "POST",
        body,
      }),
    onSettled: () => qc.invalidateQueries({ queryKey: matchKeys.one(id) }),
  });
}
export const useVoidMatch = (id: string) => useMatchAction<{ reason: string }>(id, "void");
export const useChangeScorer = (id: string) => useMatchAction<{ scorer_id: string }>(id, "scorer");

// ── Results and statistics (M2) ───────────────────────────

/** The other side agrees with the result: it's official and rated. */
export const useConfirmResult = (id: string) => useMatchAction<Record<string, never>>(id, "confirm-result");
/** A player says the result is wrong: it doesn't count until an organizer decides. */
export const useDisputeResult = (id: string) => useMatchAction<{ reason: string }>(id, "dispute");
/** An organizer who isn't playing (or the Super Admin) makes the result official. */
export const useVerifyResult = (id: string) => useMatchAction<Record<string, never>>(id, "verify");

/** A player's ratings, record and recent matches. `"me"` for the signed-in player. */
export function usePlayerStats(playerId: string | undefined) {
  return useQuery({
    queryKey: [...matchKeys.all, "stats", playerId],
    queryFn: () => api<PlayerStats>(`/players/${playerId}/stats`, { schema: playerStatsSchema }),
    enabled: !!playerId,
  });
}
