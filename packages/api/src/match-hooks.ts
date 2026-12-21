import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./client";
import {
  connectivityManager,
  isOfflineSyncEnabled,
  listCachedRecords,
  offlineManager,
  queueOfflineMatchCreate,
  queueOfflineMatchResult,
  queueOfflineScoreEvent,
  readOfflineMatchDetail,
  readOfflineMatches,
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
export function useMatch(id: string | undefined) {
  return useQuery({
    queryKey: matchKeys.one(id ?? ""),
    queryFn: async () => {
      if (!id) throw new Error("Missing match ID.");
      if (isOfflineSyncEnabled() && (!connectivityManager.isBrowserOnline() || id.startsWith("tmp_"))) {
        const local = await readOfflineMatchDetail(id);
        if (local) return local;
      }
      try {
        return await withOfflineQueryCache(
          isOfflineSyncEnabled(),
          "cached_matches",
          `match:${id}`,
          () => api<MatchDetail>(`/matches/${id}`, { schema: matchDetailSchema }),
          (err) => err instanceof ApiError && err.kind === "network",
        );
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          const local = await readOfflineMatchDetail(id);
          if (local) return local;
        }
        throw err;
      }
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
    mutationFn: async (input: MatchInput) => {
      const createOffline = async (): Promise<MatchDetail> => {
        const me = await offlineManager.getCachedAuthenticatedUser<{ id: string; name?: string }>();
        const players = await listCachedRecords<Record<string, unknown>>("cached_players");
        const byId = new Map<string, string>();
        if (me?.id && me?.name) byId.set(me.id, me.name);
        for (const p of players) {
          if (p.data && typeof p.data === "object" && "id" in p.data) {
            byId.set(String(p.data.id), String(p.data.name ?? "Player"));
          }
        }
        const teams: [Array<{ id: string; name: string }>, Array<{ id: string; name: string }>] = [
          input.team_a.map((pid) => ({ id: pid, name: byId.get(pid) ?? "Player" })),
          input.team_b.map((pid) => ({ id: pid, name: byId.get(pid) ?? "Player" })),
        ];
        const created = await queueOfflineMatchCreate({
          userId: me?.id ?? "offline_user",
          clubId: null,
          courtId: input.court_id ?? null,
          matchType: input.match_type,
          category: input.category,
          teams,
          format: input.format as unknown as Record<string, unknown>,
          firstServing: input.first_serving,
          scorerId: input.scorer_id ?? me?.id ?? null,
        });
        const detail = await readOfflineMatchDetail(created.localId);
        if (detail) return detail;
        throw new Error("Could not load locally saved match.");
      };

      if (isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline()) {
        return createOffline();
      }
      try {
        return await api<MatchDetail>("/matches", {
          method: "POST",
          body: input,
          schema: matchDetailSchema,
        });
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          return createOffline();
        }
        throw err;
      }
    },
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

function useMatchAction<T>(id: string, path: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: T) =>
      api<MatchDetail>(`/matches/${id}/${path}`, { method: "POST", body, schema: matchDetailSchema }),
    onSuccess: (m) => {
      qc.setQueryData(matchKeys.one(id), m);
      void qc.invalidateQueries({ queryKey: matchKeys.events(id) });
      void qc.invalidateQueries({ queryKey: matchKeys.mine });
      void qc.invalidateQueries({ queryKey: [...matchKeys.all, "stats"] });
    },
  });
}

export const useStartMatch = (id: string) => useMatchAction<Record<string, never>>(id, "start");
/** One rally won by `winner`. `event_uuid` makes it safe to retry and persists offline in IndexedDB. */
export function useScorePoint(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { event_uuid: string; winner: Side }) => {
      const scoreOffline = async (): Promise<MatchDetail> => {
        const me = await offlineManager.getCachedAuthenticatedUser<{ id: string }>();
        const existing = await listCachedRecords<Record<string, unknown>>("cached_scores");
        const maxSeq = existing
          .map((r) => r.data)
          .filter((e) => String(e.match_id ?? "") === id)
          .reduce((m, e) => Math.max(m, Number(e.seq ?? 0)), 0);
        await queueOfflineScoreEvent({
          userId: me?.id ?? "offline_user",
          matchId: id,
          eventUuid: body.event_uuid,
          type: "rally",
          winner: body.winner,
          seq: maxSeq + 1,
          baseVersion: 1,
        });
        const detail = await readOfflineMatchDetail(id);
        if (detail) return detail;
        throw new Error("Could not replay local match state.");
      };

      if (isOfflineSyncEnabled() && (!connectivityManager.isBrowserOnline() || id.startsWith("tmp_"))) {
        return scoreOffline();
      }
      try {
        return await api<MatchDetail>(`/matches/${id}/score-events`, {
          method: "POST",
          body,
          schema: matchDetailSchema,
        });
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          return scoreOffline();
        }
        throw err;
      }
    },
    onSuccess: (m) => {
      qc.setQueryData(matchKeys.one(id), m);
      void qc.invalidateQueries({ queryKey: matchKeys.events(id) });
    },
  });
}

export function useUndoPoint(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { event_uuid: string }) => {
      const undoOffline = async (): Promise<MatchDetail> => {
        const me = await offlineManager.getCachedAuthenticatedUser<{ id: string }>();
        const existing = await listCachedRecords<Record<string, unknown>>("cached_scores");
        const maxSeq = existing
          .map((r) => r.data)
          .filter((e) => String(e.match_id ?? "") === id)
          .reduce((m, e) => Math.max(m, Number(e.seq ?? 0)), 0);
        await queueOfflineScoreEvent({
          userId: me?.id ?? "offline_user",
          matchId: id,
          eventUuid: body.event_uuid,
          type: "undo",
          winner: null,
          seq: maxSeq + 1,
          baseVersion: 1,
        });
        const detail = await readOfflineMatchDetail(id);
        if (detail) return detail;
        throw new Error("Could not replay local match state.");
      };

      if (isOfflineSyncEnabled() && (!connectivityManager.isBrowserOnline() || id.startsWith("tmp_"))) {
        return undoOffline();
      }
      try {
        return await api<MatchDetail>(`/matches/${id}/undo`, {
          method: "POST",
          body,
          schema: matchDetailSchema,
        });
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          return undoOffline();
        }
        throw err;
      }
    },
    onSuccess: (m) => {
      qc.setQueryData(matchKeys.one(id), m);
      void qc.invalidateQueries({ queryKey: matchKeys.events(id) });
    },
  });
}

export function useSubmitResult(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { winner?: Side; score?: string }) => {
      const submitOffline = async (): Promise<MatchDetail> => {
        const me = await offlineManager.getCachedAuthenticatedUser<{ id: string }>();
        await queueOfflineMatchResult({
          userId: me?.id ?? "offline_user",
          matchId: id,
          winner: body.winner,
          score: body.score,
        });
        const detail = await readOfflineMatchDetail(id);
        if (detail) {
          return {
            ...detail,
            status: "completed",
            winner: body.winner ?? detail.state.winner,
            score: body.score ?? detail.score,
          };
        }
        throw new Error("Could not load local match.");
      };

      if (isOfflineSyncEnabled() && (!connectivityManager.isBrowserOnline() || id.startsWith("tmp_"))) {
        return submitOffline();
      }
      try {
        return await api<MatchDetail>(`/matches/${id}/submit-result`, {
          method: "POST",
          body,
          schema: matchDetailSchema,
        });
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          return submitOffline();
        }
        throw err;
      }
    },
    onSuccess: (m) => {
      qc.setQueryData(matchKeys.one(id), m);
      void qc.invalidateQueries({ queryKey: matchKeys.mine });
      void qc.invalidateQueries({ queryKey: [...matchKeys.all, "stats"] });
    },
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
