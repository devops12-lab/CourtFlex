import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./client";
import {
  connectivityManager,
  isOfflineSyncEnabled,
  offlineManager,
  queueOfflineTournamentCreate,
  readOfflineTournamentDetail,
  readOfflineTournamentHosts,
  readOfflineTournaments,
  withOfflineQueryCache,
} from "./offline";
import { z } from "zod";
import {
  tournamentDetailSchema,
  tournamentHostOptionSchema,
  tournamentSummarySchema,
} from "./tournament-schemas";
import type {
  TournamentDetail,
  TournamentEditInput,
  TournamentHostOption,
  TournamentInput,
  TournamentStatus,
  TournamentSummary,
} from "./tournament-types";

const T = ["tournaments"] as const;

/** Only the tournaments this account runs, for the organizer area. */
export function useHostedTournaments() {
  return useQuery({
    queryKey: [...T, "list", "hosted"],
    queryFn: async () => {
      if (isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline()) {
        return readOfflineTournaments();
      }
      try {
        return await withOfflineQueryCache(
          isOfflineSyncEnabled(),
          "cached_tournaments",
          "tournaments:list:hosted",
          () =>
            api<TournamentSummary[]>("/tournaments", {
              query: { hosted: "1" },
              schema: z.array(tournamentSummarySchema),
            }),
          (err) => err instanceof ApiError && err.kind === "network",
        );
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          return readOfflineTournaments();
        }
        throw err;
      }
    },
  });
}

export function useTournaments(status?: TournamentStatus) {
  return useQuery({
    queryKey: [...T, "list", status ?? "all"],
    queryFn: async () => {
      if (isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline()) {
        return readOfflineTournaments(status);
      }
      try {
        return await withOfflineQueryCache(
          isOfflineSyncEnabled(),
          "cached_tournaments",
          `tournaments:list:${status ?? "all"}`,
          () =>
            api<TournamentSummary[]>("/tournaments", {
              query: { status },
              schema: z.array(tournamentSummarySchema),
            }),
          (err) => err instanceof ApiError && err.kind === "network",
        );
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          return readOfflineTournaments(status);
        }
        throw err;
      }
    },
  });
}

/** A tournament. While it's being played, it refreshes every 10 seconds. */
export function useTournament(idOrSlug: string | undefined) {
  return useQuery({
    queryKey: [...T, "one", idOrSlug],
    queryFn: async () => {
      if (!idOrSlug) throw new Error("Missing tournament identifier.");
      if (isOfflineSyncEnabled() && (!connectivityManager.isBrowserOnline() || idOrSlug.startsWith("tmp_"))) {
        const local = await readOfflineTournamentDetail(idOrSlug);
        if (local) return local;
      }
      try {
        return await withOfflineQueryCache(
          isOfflineSyncEnabled(),
          "cached_tournaments",
          `tournaments:one:${idOrSlug}`,
          () => api<TournamentDetail>(`/tournaments/${idOrSlug}`, { schema: tournamentDetailSchema }),
          (err) => err instanceof ApiError && err.kind === "network",
        );
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          const local = await readOfflineTournamentDetail(idOrSlug);
          if (local) return local;
        }
        throw err;
      }
    },
    enabled: !!idOrSlug,
    refetchInterval: (q) => (q.state.data?.status === "in_progress" ? 10_000 : false),
  });
}

export function useVenueTournaments(clubId: string) {
  return useQuery({
    queryKey: [...T, "venue", clubId],
    queryFn: async () => {
      if (isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline()) {
        return readOfflineTournaments();
      }
      try {
        return await withOfflineQueryCache(
          isOfflineSyncEnabled(),
          "cached_tournaments",
          `tournaments:venue:${clubId}`,
          () =>
            api<TournamentSummary[]>(`/clubs/${clubId}/tournaments`, {
              schema: z.array(tournamentSummarySchema),
            }),
          (err) => err instanceof ApiError && err.kind === "network",
        );
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          return readOfflineTournaments();
        }
        throw err;
      }
    },
  });
}

/** Venues and clubs the viewer can host a tournament for. */
export function useTournamentHosts(enabled = true) {
  return useQuery({
    queryKey: [...T, "hosts"],
    queryFn: async () => {
      if (isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline()) {
        return readOfflineTournamentHosts();
      }
      try {
        return await withOfflineQueryCache(
          isOfflineSyncEnabled(),
          "cached_clubs",
          "tournaments:hosts",
          () =>
            api<TournamentHostOption[]>("/tournaments/hosting-options", {
              schema: z.array(tournamentHostOptionSchema),
            }),
          (err) => err instanceof ApiError && err.kind === "network",
        );
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          return readOfflineTournamentHosts();
        }
        throw err;
      }
    },
    enabled,
  });
}

export function useCreateTournament() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: TournamentInput) => {
      const createOffline = async (): Promise<TournamentDetail> => {
        const me = await offlineManager.getCachedAuthenticatedUser<{ id: string }>();
        const created = await queueOfflineTournamentCreate({
          userId: me?.id ?? "offline_user",
          hostType: input.host.type,
          hostId: input.host.id,
          venueId: input.venue_id ?? (input.host.type === "venue" ? input.host.id : null),
          name: input.name,
          description: input.description,
          format: input.format,
          matchType: input.match_type,
          startsAt: input.starts_at,
          registrationDeadline: input.registration_closes_at,
          capacity: input.capacity,
          entryFee: input.entry_fee,
        });
        const detail = await readOfflineTournamentDetail(created.localId);
        if (detail) return detail;
        throw new Error("Could not load locally saved tournament.");
      };

      if (isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline()) {
        return createOffline();
      }
      try {
        return await api<TournamentDetail>("/tournaments", {
          method: "POST",
          body: input,
          schema: tournamentDetailSchema,
        });
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          return createOffline();
        }
        throw err;
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: T }),
  });
}

export function useUpdateTournament(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: TournamentEditInput) =>
      api<TournamentDetail>(`/tournaments/${id}`, {
        method: "PATCH",
        body: input,
        schema: tournamentDetailSchema,
      }),
    onSuccess: (t) => {
      qc.setQueryData([...T, "one", t.slug], t);
      qc.setQueryData([...T, "one", t.id], t);
      void qc.invalidateQueries({ queryKey: [...T, "list"] });
    },
  });
}

export function useDeleteTournament(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>(`/tournaments/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.removeQueries({ queryKey: [...T, "one", id] });
      void qc.invalidateQueries({ queryKey: [...T, "list"] });
    },
  });
}

function useTournamentAction<B>(id: string, path: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: B) =>
      api<TournamentDetail>(`/tournaments/${id}/${path}`, {
        method: "POST",
        body,
        schema: tournamentDetailSchema,
      }),
    onSuccess: (t) => {
      qc.setQueryData([...T, "one", t.slug], t);
      qc.setQueryData([...T, "one", t.id], t);
      void qc.invalidateQueries({ queryKey: [...T, "list"] });
      void qc.invalidateQueries({ queryKey: ["matches"] });
    },
  });
}

/** Doubles: `partner_id` is required. Paid events also take the channel and reference. */
export const useRegisterTournament = (id: string) =>
  useTournamentAction<{
    partner_id?: string;
    payment_method?: string;
    reference?: string;
    receipt?: string;
    receipt_text?: string;
  }>(id, "register");
export function useDecideEntryPayment(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ participantId, decision }: { participantId: string; decision: "confirm" | "reject" }) =>
      api<TournamentDetail>(`/tournaments/${id}/entries/${participantId}/payment/${decision}`, {
        method: "POST",
        schema: tournamentDetailSchema,
      }),
    onSuccess: (t) => {
      qc.setQueryData([...T, "one", t.slug], t);
      qc.setQueryData([...T, "one", t.id], t);
      void qc.invalidateQueries({ queryKey: [...T, "list"] });
      // The dashboard's receipts card loses this entry once it is decided.
      void qc.invalidateQueries({ queryKey: ["payments", "reviews"] });
    },
  });
}
export const useWithdrawTournament = (id: string) =>
  useTournamentAction<Record<string, never>>(id, "withdraw");
/** Makes the draw (seeded by rating) and the first matches. */
export const useStartTournament = (id: string) => useTournamentAction<Record<string, never>>(id, "start");
export const useCancelTournament = (id: string) => useTournamentAction<{ reason: string }>(id, "cancel");
