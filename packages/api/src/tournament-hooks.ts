import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./client";
import {
  connectivityManager,
  isOfflineSyncEnabled,
  localTournamentView,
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
import { liveRefreshInterval } from "./open-play-hooks";
import type {
  CourtRule,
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

/** A tournament, refreshed while it can still change. Hidden ones need the token from their link. */
export function useTournament(idOrSlug: string | undefined, token?: string | null) {
  return useQuery({
    queryKey: token ? [...T, "one", idOrSlug, token] : [...T, "one", idOrSlug],
    queryFn: async () => {
      if (!idOrSlug) throw new Error("Missing tournament identifier.");
      if (isOfflineSyncEnabled() && (!connectivityManager.isBrowserOnline() || idOrSlug.startsWith("tmp_"))) {
        const local = await readOfflineTournamentDetail(idOrSlug);
        // Results saved here move winners on in the draw, until CourtFlex has them.
        if (local) return localTournamentView(local);
      }
      try {
        const fresh = await withOfflineQueryCache(
          isOfflineSyncEnabled(),
          "cached_tournaments",
          `tournaments:one:${idOrSlug}`,
          () =>
            api<TournamentDetail>(`/tournaments/${idOrSlug}`, {
              query: { token: token ?? undefined },
              schema: tournamentDetailSchema,
            }),
          (err) => err instanceof ApiError && err.kind === "network",
        );
        return isOfflineSyncEnabled() ? await localTournamentView(fresh) : fresh;
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          const local = await readOfflineTournamentDetail(idOrSlug);
          if (local) return localTournamentView(local);
        }
        throw err;
      }
    },
    enabled: !!idOrSlug,
    refetchInterval: (q) => {
      const status = q.state.data?.status;
      return liveRefreshInterval(
        status && {
          live: status === "in_progress",
          over: status === "completed" || status === "cancelled",
        },
        q.state.status === "error",
      );
    },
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
        // The address and courts of an outside place are only saved on CourtFlex.
        if (input.venue_mode === "external" || !input.venue_id || !input.court_ids) {
          throw new Error("Connect to the internet to create an event somewhere that isn't on CourtFlex.");
        }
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
          courtIds: input.court_ids,
          game: input.game,
          pools: input.pools,
          grandFinalReset: input.grand_final_reset,
          divisions: input.divisions,
          courtRules: input.court_rules,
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
    mutationFn: (input: Partial<TournamentEditInput>) =>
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

/** The venue approves or turns down a tournament that asked for its courts. */
export function useDecideTournamentCourts(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ decision, reason }: { decision: "approve" | "decline"; reason?: string }) =>
      api<TournamentDetail>(`/tournaments/${id}/court-request/${decision}`, {
        method: "POST",
        body: { reason },
        schema: tournamentDetailSchema,
      }),
    onSuccess: (t) => {
      qc.setQueryData([...T, "one", t.slug], t);
      qc.setQueryData([...T, "one", t.id], t);
      void qc.invalidateQueries({ queryKey: T });
    },
  });
}

/** Doubles: `partner_id` is required. A tournament with divisions needs one chosen. Paid events also take the channel and reference. */
export const useRegisterTournament = (id: string) =>
  useTournamentAction<{
    division_id?: string;
    partner_id?: string;
    payment_method?: string;
    reference?: string;
    receipt?: string;
    receipt_text?: string;
  }>(id, "register");

/** A change to divisions, entries or courts that answers with the whole tournament. */
function useTournamentSetup<V>(
  id: string,
  request: (input: V) => { path: string; method: "POST" | "PUT" | "PATCH"; body: unknown },
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: V) => {
      const { path, ...options } = request(input);
      return api<TournamentDetail>(`/tournaments/${id}/${path}`, {
        ...options,
        schema: tournamentDetailSchema,
      });
    },
    onSuccess: (t) => {
      qc.setQueryData([...T, "one", t.slug], t);
      qc.setQueryData([...T, "one", t.id], t);
      void qc.invalidateQueries({ queryKey: [...T, "list"] });
      void qc.invalidateQueries({ queryKey: ["matches"] });
    },
  });
}

/** Calls off one division before the draw. Its entries are withdrawn. */
export const useCancelDivision = (id: string) =>
  useTournamentSetup<{ divisionId: string; reason: string }>(id, ({ divisionId, reason }) => ({
    path: `divisions/${divisionId}/cancel`,
    method: "POST",
    body: { reason },
  }));

/** Puts an entry in another division before the draw. */
export const useMoveEntry = (id: string) =>
  useTournamentSetup<{ entryId: string; divisionId: string; allowIneligible?: boolean }>(
    id,
    ({ entryId, divisionId, allowIneligible }) => ({
      path: `entries/${entryId}/division`,
      method: "POST",
      body: { division_id: Number(divisionId), allow_ineligible: !!allowIneligible },
    }),
  );

/** Says which matches each court takes. */
export const useSaveCourtRules = (id: string) =>
  useTournamentSetup<CourtRule[]>(id, (rules) => ({
    path: "court-rules",
    method: "PUT",
    body: { court_rules: rules },
  }));

/** Plays a match that hasn't started on another court. */
export const useMoveTournamentMatch = (id: string) =>
  useTournamentSetup<{ slotId: string; courtId: string; ignoreRules?: boolean }>(
    id,
    ({ slotId, courtId, ignoreRules }) => ({
      path: `matches/${slotId}/court`,
      method: "PATCH",
      body: { court_id: Number(courtId), ignore_rules: !!ignoreRules },
    }),
  );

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
      void qc.invalidateQueries({ queryKey: [...T, "payments"] });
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
