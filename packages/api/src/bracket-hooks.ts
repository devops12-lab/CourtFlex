import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./client";
import { getCachedRecord, isOfflineSyncEnabled, offlineManager, upsertCachedRecords } from "./offline";

let runtimeBracketsOverride: boolean | null = null;

export function setBracketsEnabled(enabled: boolean | null): void {
  runtimeBracketsOverride = enabled;
}

/**
 * Production safety kill switch for Functional Brackets & Public Sharing UI.
 * Defaults to `false` unless `VITE_BRACKETS_ENABLED === "true"`.
 */
export function isBracketsEnabled(): boolean {
  if (runtimeBracketsOverride !== null) return runtimeBracketsOverride;
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    return env?.VITE_BRACKETS_ENABLED === "true";
  } catch {
    return false;
  }
}

export type ExtendedTournamentFormat =
  | "single_elimination"
  | "double_elimination"
  | "round_robin"
  | "pool_play"
  | "pool_knockout"
  | "pool_double_elimination";

export type OpenPlayMatchFormat =
  | "random"
  | "round_robin"
  | "winner_stays"
  | "king_of_the_court"
  | "rotating_partners"
  | "rotating_opponents";

export type BracketVisibility = "public" | "unlisted" | "private";

export interface BracketEntryRef {
  id: string;
  name: string;
  seed: number | null;
}

export interface TournamentBracketMatch {
  id: string;
  match_id: string | null;
  stage: "knockout" | "round_robin" | "pool";
  bracket_side: "winners" | "losers" | "grand_final";
  pool: string | null;
  round: number;
  round_name: string;
  match_number: number;
  court: { id: string; name: string } | null;
  scheduled_at: string | null;
  bye: boolean;
  entries: [BracketEntryRef | null, BracketEntryRef | null];
  winner_id: string | null;
  next_match_id: string | null;
  next_side: number | null;
  loser_next_match_id: string | null;
  score: string | null;
  status: string;
  dispute_reason: string | null;
  version: number;
  _provisional?: boolean;
}

export interface TournamentBracketPayload {
  tournament: {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    banner_image: string | null;
    format: ExtendedTournamentFormat;
    match_type: "singles" | "doubles";
    status: string;
    seeding_mode: "rating" | "manual" | "random";
    pools: number | null;
    starts_at: string | null;
    ends_at: string | null;
    venue: { id: string | null; name: string };
    visibility: BracketVisibility;
    published_at: string | null;
    share_url: string;
    share_token: string | null;
    version: number;
  };
  participants: Array<{ id: string; name: string; seed: number | null; status: string }>;
  matches: TournamentBracketMatch[];
  standings: Array<{
    pool: string | null;
    rows: Array<{
      id: string;
      entry: BracketEntryRef | null;
      played: number;
      wins: number;
      losses: number;
      points_for: number;
      points_against: number;
      diff: number;
    }>;
  }>;
  champion: BracketEntryRef | null;
  podium: Array<{ position: number; label: string; entry: BracketEntryRef }>;
  last_updated_at: string;
}

export interface OpenPlayBracketMatch {
  id: string;
  round: number;
  match_number: number;
  court_tier: number;
  court: { id: string; name: string } | null;
  team_a: Array<{ id: string; name: string }>;
  team_b: Array<{ id: string; name: string }>;
  score: string | null;
  winner_side: 0 | 1 | null;
  status: string;
  version: number;
  _provisional?: boolean;
}

export interface OpenPlayBracketPayload {
  session: {
    id: string;
    slug: string;
    title: string;
    description: string | null;
    match_format: OpenPlayMatchFormat;
    play_mode: "singles" | "doubles";
    status: string;
    starts_at: string | null;
    ends_at: string | null;
    max_participants: number;
    venue: { id: string | null; name: string };
    courts: Array<{ id: string; name: string }>;
    visibility: BracketVisibility;
    published_at: string | null;
    share_url: string;
    share_token: string | null;
    queue_version: number;
  };
  waiting_queue: Array<{ id: string; name: string; games_played: number; queue_position: number | null }>;
  participants_count: number;
  matches: OpenPlayBracketMatch[];
  standings: Array<{ participant_id: string; name: string; played: number; wins: number; losses: number }>;
  last_updated_at: string;
}

export const bracketKeys = {
  tournament: (id: string) => ["brackets", "tournament", id] as const,
  publicTournament: (slug: string, token?: string) => ["brackets", "public", "tournament", slug, token ?? ""] as const,
  openPlay: (sessionId: string) => ["brackets", "open-play", sessionId] as const,
  publicOpenPlay: (slug: string, token?: string) => ["brackets", "public", "open-play", slug, token ?? ""] as const,
};

export function useTournamentBracket(tournamentId: string | undefined) {
  return useQuery({
    queryKey: bracketKeys.tournament(tournamentId ?? ""),
    enabled: Boolean(tournamentId) && isBracketsEnabled(),
    queryFn: async () => {
      try {
        const res = await api<TournamentBracketPayload>(`/tournaments/${tournamentId}/bracket`);
        if (isOfflineSyncEnabled()) {
          void upsertCachedRecords("cached_brackets", [
            {
              localId: `t_${res.tournament.id}`,
              serverId: res.tournament.id,
              version: res.tournament.version,
              syncStatus: "synced",
              data: res as unknown as Record<string, unknown>,
              extra: { tournamentId: res.tournament.id },
            },
          ]);
        }
        return res;
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network" && tournamentId) {
          const cached = await getCachedRecord<TournamentBracketPayload>("cached_brackets", `t_${tournamentId}`);
          if (cached) return cached.data;
        }
        throw err;
      }
    },
    refetchInterval: 10_000,
  });
}

export function usePublicTournamentBracket(slug: string | undefined, token?: string) {
  return useQuery({
    queryKey: bracketKeys.publicTournament(slug ?? "", token),
    enabled: Boolean(slug),
    queryFn: () =>
      api<TournamentBracketPayload>(`/public/tournaments/${slug}/bracket`, {
        query: token ? { token } : undefined,
      }),
    refetchInterval: 5_000,
    refetchOnReconnect: true,
  });
}

export function useGenerateTournamentBracket(tournamentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      format?: ExtendedTournamentFormat;
      seeding_mode?: "rating" | "manual" | "random";
      pools?: number;
      confirm_regenerate?: boolean;
      manual_seeds?: Record<string, number>;
    }) =>
      api<TournamentBracketPayload>(`/tournaments/${tournamentId}/bracket/generate`, {
        method: "POST",
        body,
      }),
    onSuccess: (data) => {
      qc.setQueryData(bracketKeys.tournament(tournamentId), data);
    },
  });
}

export function useUpdateTournamentBracketSettings(tournamentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      format?: ExtendedTournamentFormat;
      seeding_mode?: "rating" | "manual" | "random";
      pools?: number;
      visibility?: BracketVisibility;
      manual_seeds?: Record<string, number>;
    }) =>
      api<TournamentBracketPayload>(`/tournaments/${tournamentId}/bracket/settings`, {
        method: "PATCH",
        body,
      }),
    onSuccess: (data) => {
      qc.setQueryData(bracketKeys.tournament(tournamentId), data);
    },
  });
}

export function useSubmitTournamentMatchResult(tournamentId: string, userId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      matchId: string;
      winner_id: number;
      score?: string;
      walkover?: boolean;
      is_correction?: boolean;
      notes?: string;
      baseVersion?: number;
    }) => {
      try {
        return await api<TournamentBracketPayload>(
          `/tournaments/${tournamentId}/matches/${input.matchId}/result`,
          {
            method: "POST",
            body: {
              winner_id: input.winner_id,
              score: input.score,
              walkover: input.walkover,
              is_correction: input.is_correction,
              notes: input.notes,
            },
          },
        );
      } catch (err) {
        if (isOfflineSyncEnabled() && userId && err instanceof ApiError && err.kind === "network") {
          await offlineManager.queueMutation({
            entityType: "tournament_match",
            entityId: input.matchId,
            operation: "UPDATE",
            baseVersion: input.baseVersion ?? 1,
            userId,
            payload: {
              status: input.walkover ? "walkover" : "completed",
              winner_id: input.winner_id,
              score: input.score ?? null,
            },
          });
          return null;
        }
        throw err;
      }
    },
    onSuccess: (data) => {
      if (data) qc.setQueryData(bracketKeys.tournament(tournamentId), data);
    },
  });
}

export function useDisputeTournamentMatch(tournamentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { matchId: string; reason: string }) =>
      api<TournamentBracketPayload>(`/tournaments/${tournamentId}/matches/${input.matchId}/dispute`, {
        method: "POST",
        body: { reason: input.reason },
      }),
    onSuccess: (data) => {
      qc.setQueryData(bracketKeys.tournament(tournamentId), data);
    },
  });
}

export function usePublishTournamentBracket(tournamentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { visibility: "public" | "unlisted" }) =>
      api<TournamentBracketPayload>(`/tournaments/${tournamentId}/publish`, { method: "POST", body }),
    onSuccess: (data) => qc.setQueryData(bracketKeys.tournament(tournamentId), data),
  });
}

export function useUnpublishTournamentBracket(tournamentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api<TournamentBracketPayload>(`/tournaments/${tournamentId}/unpublish`, { method: "POST" }),
    onSuccess: (data) => qc.setQueryData(bracketKeys.tournament(tournamentId), data),
  });
}

// ── Open Play Match Brackets ────────────────────────────────────────────────

export function useOpenPlayBracket(sessionId: string | undefined) {
  return useQuery({
    queryKey: bracketKeys.openPlay(sessionId ?? ""),
    enabled: Boolean(sessionId) && isBracketsEnabled(),
    queryFn: async () => {
      try {
        const res = await api<OpenPlayBracketPayload>(`/open-play/${sessionId}/matches`);
        if (isOfflineSyncEnabled()) {
          void upsertCachedRecords("cached_open_play", [
            {
              localId: `op_${res.session.id}`,
              serverId: res.session.id,
              version: res.session.queue_version,
              syncStatus: "synced",
              data: res as unknown as Record<string, unknown>,
            },
          ]);
        }
        return res;
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network" && sessionId) {
          const cached = await getCachedRecord<OpenPlayBracketPayload>("cached_open_play", `op_${sessionId}`);
          if (cached) return cached.data;
        }
        throw err;
      }
    },
    refetchInterval: 8_000,
  });
}

export function usePublicOpenPlayBracket(slug: string | undefined, token?: string) {
  return useQuery({
    queryKey: bracketKeys.publicOpenPlay(slug ?? "", token),
    enabled: Boolean(slug),
    queryFn: () =>
      api<OpenPlayBracketPayload>(`/public/open-play/${slug}/matches`, {
        query: token ? { token } : undefined,
      }),
    refetchInterval: 5_000,
    refetchOnReconnect: true,
  });
}

export function useGenerateOpenPlayMatches(sessionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: {
      match_format?: OpenPlayMatchFormat;
      play_mode?: "singles" | "doubles";
      court_limit?: number;
    }) =>
      api<OpenPlayBracketPayload>(`/open-play/${sessionId}/matches/generate`, { method: "POST", body }),
    onSuccess: (data) => qc.setQueryData(bracketKeys.openPlay(sessionId), data),
  });
}

export function useSubmitOpenPlayMatchResult(sessionId: string, userId?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      matchId: string;
      winner_side: 0 | 1;
      score?: string;
      is_correction?: boolean;
      baseVersion?: number;
    }) => {
      try {
        return await api<OpenPlayBracketPayload>(
          `/open-play/${sessionId}/matches/${input.matchId}/result`,
          {
            method: "POST",
            body: {
              winner_side: input.winner_side,
              score: input.score,
              is_correction: input.is_correction,
            },
          },
        );
      } catch (err) {
        if (isOfflineSyncEnabled() && userId && err instanceof ApiError && err.kind === "network") {
          await offlineManager.queueMutation({
            entityType: "open_play_match",
            entityId: input.matchId,
            operation: "UPDATE",
            baseVersion: input.baseVersion ?? 1,
            userId,
            payload: {
              winner_side: input.winner_side,
              score: input.score ?? null,
            },
          });
          return null;
        }
        throw err;
      }
    },
    onSuccess: (data) => {
      if (data) qc.setQueryData(bracketKeys.openPlay(sessionId), data);
    },
  });
}

export function useRotateOpenPlayMatch(sessionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (matchId: string) =>
      api<OpenPlayBracketPayload>(`/open-play/${sessionId}/matches/${matchId}/rotate`, { method: "POST" }),
    onSuccess: (data) => qc.setQueryData(bracketKeys.openPlay(sessionId), data),
  });
}

export function usePublishOpenPlayBracket(sessionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { visibility: "public" | "unlisted" }) =>
      api<OpenPlayBracketPayload>(`/open-play/${sessionId}/publish`, { method: "POST", body }),
    onSuccess: (data) => qc.setQueryData(bracketKeys.openPlay(sessionId), data),
  });
}

export function useUnpublishOpenPlayBracket(sessionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api<OpenPlayBracketPayload>(`/open-play/${sessionId}/unpublish`, { method: "POST" }),
    onSuccess: (data) => qc.setQueryData(bracketKeys.openPlay(sessionId), data),
  });
}
