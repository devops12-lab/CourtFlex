// Umpire assignments: an umpire keeps a court for a whole session or tournament.

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api, ApiError } from "./client";
import { isOfflineSyncEnabled, withOfflineQueryCache, offlineRead } from "./offline";

const iso = z.iso.datetime({ offset: true });

const umpireMatchSchema = z.object({
  id: z.string(),
  label: z.string(),
  stage: z.string().nullable(),
  teams: z.tuple([z.string(), z.string()]),
  score: z.string().nullable(),
  /** `submitted`: the score waits for the host. `under_review`: someone reported it as wrong. */
  state: z.enum(["waiting", "ready", "live", "submitted", "under_review", "final"]),
  scoring_url: z.string().nullable(),
});

const endReasonSchema = z.enum(["removed", "replaced", "event_completed", "event_cancelled"]).nullable();

const umpireAssignmentSchema = z.object({
  id: z.string(),
  event_type: z.enum(["open_play", "tournament"]),
  event_id: z.string(),
  event_name: z.string(),
  event_status: z.string(),
  event_link: z.string(),
  starts_at: iso.nullable(),
  ends_at: iso.nullable(),
  timezone: z.string(),
  venue_name: z.string().nullable(),
  court_id: z.string(),
  court_name: z.string(),
  status: z.enum(["active", "ended"]),
  end_reason: endReasonSchema,
  assigned_at: iso.nullable(),
  ended_at: iso.nullable(),
  current: umpireMatchSchema.nullable(),
  upcoming: z.array(umpireMatchSchema),
  completed: z.array(umpireMatchSchema),
});

const umpireBoardSchema = z.object({
  active: z.array(umpireAssignmentSchema),
  past: z.array(umpireAssignmentSchema),
});

const umpireHistorySchema = z.array(
  z.object({
    id: z.string(),
    court_id: z.string(),
    court_name: z.string(),
    umpire: z.object({ id: z.string(), name: z.string() }),
    assigned_by: z.string().nullable(),
    status: z.enum(["active", "ended"]),
    end_reason: endReasonSchema,
    started_at: iso.nullable(),
    ended_at: iso.nullable(),
  }),
);

const tournamentUmpiresSchema = z.object({
  courts: z.array(
    z.object({
      court_id: z.string(),
      court_name: z.string(),
      umpire: z.object({ id: z.string(), name: z.string() }).nullable(),
    }),
  ),
  history: umpireHistorySchema,
});

export type UmpireMatch = z.infer<typeof umpireMatchSchema>;
export type UmpireAssignment = z.infer<typeof umpireAssignmentSchema>;
export type UmpireBoard = z.infer<typeof umpireBoardSchema>;
export type UmpireHistoryEntry = z.infer<typeof umpireHistorySchema>[number];
export type TournamentUmpires = z.infer<typeof tournamentUmpiresSchema>;

export interface UmpireCandidate {
  id: string;
  name: string;
  role_label: string;
  avatar_url?: string | null;
}

const U = ["umpire"] as const;

/** The signed-in person's courts and matches. The last copy stays readable offline. */
export function useUmpireBoard() {
  return useQuery({
    queryKey: [...U, "assignments"],
    queryFn: () =>
      withOfflineQueryCache(
        isOfflineSyncEnabled(),
        "cached_users",
        "umpire-assignments:me",
        () => api<UmpireBoard>("/umpire/assignments", { schema: umpireBoardSchema }),
        (err) => err instanceof ApiError && err.kind === "network",
      ),
    refetchInterval: 5_000,
    refetchOnWindowFocus: true,
  });
}

/** Every umpire an open play session has had, for its host. */
export function useSessionUmpires(sessionId: string, enabled = true) {
  return useQuery({
    queryKey: [...U, "session", sessionId],
    queryFn: ({ queryKey }) =>
      offlineRead("cached_open_play", queryKey, () =>
        api<UmpireHistoryEntry[]>(`/open-play/${sessionId}/umpires`, { schema: umpireHistorySchema }),
      ),
    enabled,
    staleTime: 0,
  });
}

export function useTournamentUmpires(tournamentId: string) {
  return useQuery({
    queryKey: [...U, "tournament", tournamentId],
    queryFn: ({ queryKey }) =>
      offlineRead("cached_tournaments", queryKey, () =>
        api<TournamentUmpires>(`/tournaments/${tournamentId}/umpires`, { schema: tournamentUmpiresSchema }),
      ),
  });
}

export function useTournamentUmpireCandidates(tournamentId: string, search: string, enabled = true) {
  return useQuery({
    queryKey: [...U, "tournament", tournamentId, "candidates", search],
    queryFn: ({ queryKey }) =>
      offlineRead("cached_tournaments", queryKey, () =>
        api<UmpireCandidate[]>(`/tournaments/${tournamentId}/umpires/candidates`, {
          query: { search: search.trim() || undefined },
        }),
      ),
    enabled,
    staleTime: 30_000,
  });
}

export function useAssignTournamentUmpire(tournamentId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      courtId,
      umpireId,
      allowOverlap = false,
    }: {
      courtId: string;
      umpireId: string | null;
      allowOverlap?: boolean;
    }) =>
      api<TournamentUmpires>(`/tournaments/${tournamentId}/courts/${courtId}/umpire`, {
        method: "PATCH",
        body: { umpire_id: umpireId === null ? null : Number(umpireId), allow_overlap: allowOverlap },
        schema: tournamentUmpiresSchema,
      }),
    onSuccess: (data) => {
      qc.setQueryData([...U, "tournament", tournamentId], data);
      // Match pages show who keeps score.
      void qc.invalidateQueries({ queryKey: ["matches"] });
    },
  });
}

/** The umpire is busy at that time; the host can still confirm. Null for any other error. */
export function umpireOverlapMessage(error: unknown): string | null {
  return error instanceof ApiError && error.status === 409 ? (error.field("allow_overlap") ?? null) : null;
}
