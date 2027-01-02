import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { z } from "zod";
import { api, ApiError, apiFileUrl } from "./client";
import {
  computeOfflineCourtOptions,
  computeOfflineVenueHours,
  connectivityManager,
  isOfflineSyncEnabled,
  offlineManager,
  queueOfflineOpenPlaySessionCreate,
  applyConsoleSteps,
  applyConsoleStepsToSession,
  canRunSessionOffline,
  getCachedRecord,
  recordConsoleStep,
  groupProblem,
  nextOfflineMatch,
  takesMatches,
  tempMatchId,
  teamsFromIds,
  unsentConsoleSteps,
  readOfflineClubs,
  readOfflineSessionDetail,
  readOfflineSessions,
  searchOfflinePlayers,
  withOfflineQueryCache,
  offlineRead,
} from "./offline";
import type {
  AutomationMode,
  ClubListing,
  ClubMember,
  ClubMemberDetail,
  ClubProfile,
  CommunityInput,
  DashboardState,
  FeasibilityReport,
  FeePaymentInput,
  FeeRefundInput,
  JoinClubInput,
  LeaderboardFilter,
  LeaderboardResponse,
  LeaderboardSort,
  LedgerEntry,
  LedgerKind,
  MatchmakingFormat,
  MembershipPlan,
  MembershipReceiptInput,
  MemberStatus,
  MemberSummary,
  MyClub,
  OpenPlaySession,
  OpenPlayTeam,
  HostType,
  OrganizerType,
  PaymentReview,
  PlanInput,
  CourtHold,
  PlayoffBracketPayload,
  PlayoffConfig,
  PlayerGroupInput,
  PlayoffPairingStrategy,
  PublicLiveBoard,
  QualifyingStatusSummary,
  QueueState,
  RevenueReport,
  SessionDetail,
  SessionInput,
  SessionPaymentsPage,
  SkillGroupsInput,
  SkillLevel,
  UpNextMatch,
} from "./open-play-types";
import {
  clubListingSchema,
  clubMemberDetailSchema,
  clubMemberSchema,
  clubProfileSchema,
  ledgerEntrySchema,
  memberSummarySchema,
  paymentReviewSchema,
  planSchema,
  queueSchema,
  revenueSchema,
  sessionDetailSchema,
  sessionPaymentsSchema,
  sessionSchema,
  teamSchema,
} from "./open-play-schemas";
import type { EventVisibility, UUID } from "./types";

const sessions = z.array(sessionSchema);

/** Everything about clubs and open play lives under one key, so a change refreshes all views of it. */
const OP = ["op"] as const;
/** Receipts waiting for a decision, shared by the organizer dashboard's card. */
const PAYMENT_REVIEWS = ["payments", "reviews"] as const;
const org = (type: HostType, id: UUID) => `/organizers/${type}/${id}`;

function useRefreshAll() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: OP }),
      qc.invalidateQueries({ queryKey: PAYMENT_REVIEWS }),
      // Venue calendars and money views change too.
      qc.invalidateQueries({ queryKey: ["clubs"] }),
      qc.invalidateQueries({ queryKey: ["courts"] }),
    ]);
}

export function useOpMutation<I, O>(fn: (input: I) => Promise<O>) {
  const refresh = useRefreshAll();
  return useMutation({ mutationFn: fn, onSettled: refresh });
}

/** The saved dashboard with the steps not yet sent applied: the session as the holder sees it offline. */
async function localDashboard(sessionId: UUID): Promise<DashboardState | null> {
  const cached = await getCachedRecord<{ value: DashboardState }>(
    "cached_open_play",
    `open_play:dashboard:${sessionId}`,
  );
  if (!cached || !("value" in cached.data)) return null;
  const steps = (await unsentConsoleSteps(sessionId)).map((s) => s.step);
  return applyConsoleSteps(cached.data.value, steps);
}

/**
 * A run-console step. Online it goes to the server as before. Offline (or when the connection
 * drops mid-send) the device holding the session saves it and sends it later; other devices
 * get a message saying who runs the session. Runs offline too, instead of waiting.
 */
function useConsoleMutation<I, O>(
  sessionId: UUID,
  online: (input: I) => Promise<O>,
  offline: (input: I) => Promise<O>,
) {
  const refresh = useRefreshAll();
  return useMutation({
    networkMode: "always",
    mutationFn: async (input: I) => {
      if (isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline()) return offline(input);
      try {
        return await online(input);
      } catch (err) {
        if (
          isOfflineSyncEnabled() &&
          err instanceof ApiError &&
          err.kind === "network" &&
          (await canRunSessionOffline(sessionId))
        ) {
          return offline(input);
        }
        throw err;
      }
    },
    onSettled: refresh,
  });
}

const needsConnection = (what: string) =>
  new Error(`${what} needs an internet connection. Everything else on the console keeps working offline.`);

/** The player shown for a check-in made offline, from the saved roster. */
async function rosterPlayer(sessionId: UUID, participantId: UUID) {
  const detail = await readOfflineSessionDetail(sessionId).catch(() => null);
  const row = detail?.participants.find((p) => p.id === participantId);
  return row
    ? {
        player: { id: row.player.id, name: row.player.name, avatar_url: row.player.avatar_url ?? null },
        group_id: row.group_id ?? null,
      }
    : {};
}

// ── Directory and profiles ────────────────────────────────

export interface DirectoryFilters {
  search?: string;
  city?: string;
  type?: OrganizerType | "";
}

export function useClubDirectory(filters: DirectoryFilters) {
  return useQuery({
    queryKey: [...OP, "directory", filters],
    queryFn: async () => {
      if (isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline()) {
        return readOfflineClubs(filters);
      }
      try {
        return await withOfflineQueryCache(
          isOfflineSyncEnabled(),
          "cached_clubs",
          `clubs:dir:${filters.type ?? ""}:${filters.city ?? ""}:${filters.search ?? ""}`,
          () =>
            api<ClubListing[]>("/discovery/clubs", {
              query: { search: filters.search, city: filters.city, type: filters.type || undefined },
              schema: z.array(clubListingSchema),
            }),
          (err) => err instanceof ApiError && err.kind === "network",
        );
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          return readOfflineClubs(filters);
        }
        throw err;
      }
    },
  });
}

export function useClubProfile(type: OrganizerType | undefined, slug: string | undefined) {
  return useQuery({
    queryKey: [...OP, "profile", type, slug],
    queryFn: () => api<ClubProfile>(`/discovery/clubs/${type}/${slug}`, { schema: clubProfileSchema }),
    enabled: !!type && !!slug,
  });
}

export function useCreateCommunity() {
  return useOpMutation((input: CommunityInput) =>
    api<ClubProfile>("/communities", { method: "POST", body: input, schema: clubProfileSchema }),
  );
}

export function useUpdateCommunity(id: UUID) {
  return useOpMutation((input: CommunityInput) =>
    api<ClubProfile>(`/communities/${id}`, { method: "PATCH", body: input, schema: clubProfileSchema }),
  );
}

/**
 * Uploads a club logo or cover and returns its public URL. Sending the file
 * keeps the club row small: the directory only ever carries the link.
 */
export function useUploadCommunityMedia() {
  return useMutation({
    mutationFn: (input: { kind: "logo" | "cover"; file: File }) => {
      const form = new FormData();
      form.append("kind", input.kind);
      form.append("image", input.file);

      return api<{ url: string }>("/communities/media", {
        method: "POST",
        body: form,
        schema: z.object({ url: z.string() }),
      });
    },
  });
}

/** Deletes the club along with its members and the events it hosted. */
export function useDeleteCommunity(id: UUID) {
  return useOpMutation(() =>
    api<{ deleted: true; sessions: number; tournaments: number }>(`/communities/${id}`, {
      method: "DELETE",
    }),
  );
}

// ── Membership ────────────────────────────────────────────

export function useJoinClub(type: OrganizerType, id: UUID) {
  return useOpMutation((input: JoinClubInput) =>
    api<MemberSummary>(`${org(type, id)}/join`, { method: "POST", body: input, schema: memberSummarySchema }),
  );
}

/** Sends a GCash or Maya receipt for a paid plan. A club admin checks it before the membership counts. */
export function useSendMembershipReceipt(id: UUID) {
  return useOpMutation((input: MembershipReceiptInput) =>
    api<MemberSummary>(`/organizers/community/${id}/membership/receipt`, {
      method: "POST",
      body: input,
      schema: memberSummarySchema,
    }),
  );
}

export function useLeaveClub(type: OrganizerType, id: UUID) {
  return useOpMutation(() => api<void>(`${org(type, id)}/leave`, { method: "POST" }));
}

export function useMembers(
  type: OrganizerType,
  id: UUID,
  filters: { status?: string; search?: string },
  enabled = true,
) {
  return useQuery({
    queryKey: [...OP, "members", type, id, filters],
    queryFn: ({ queryKey }) =>
      offlineRead("cached_clubs", queryKey, () =>
        api<ClubMember[]>(`${org(type, id)}/members`, {
          query: { status: filters.status || undefined, search: filters.search || undefined },
          schema: z.array(clubMemberSchema),
        }),
      ),
    enabled,
  });
}

export function useMember(type: OrganizerType, id: UUID, memberId: UUID | null) {
  return useQuery({
    queryKey: [...OP, "member", type, id, memberId],
    queryFn: ({ queryKey }) =>
      offlineRead("cached_clubs", queryKey, () =>
        api<ClubMemberDetail>(`${org(type, id)}/members/${memberId}`, { schema: clubMemberDetailSchema }),
      ),
    enabled: !!memberId,
  });
}

export type MemberAction =
  | "approve"
  | "reject"
  | "suspend"
  | "reactivate"
  | "renew"
  | "make-admin"
  | "remove-admin"
  | "confirm-payment"
  | "reject-payment";

export function useMemberAction(type: OrganizerType, id: UUID) {
  return useOpMutation(
    ({
      memberId,
      action,
      ...body
    }: {
      memberId: UUID;
      action: MemberAction;
      reason?: string;
      plan_id?: UUID | null;
    }) =>
      api<ClubMemberDetail>(`${org(type, id)}/members/${memberId}/${action}`, {
        method: "POST",
        body,
        schema: clubMemberDetailSchema,
      }),
  );
}

export function useRecordDues(type: OrganizerType, id: UUID) {
  return useOpMutation(({ memberId, ...body }: FeePaymentInput & { memberId: UUID }) =>
    api<ClubMemberDetail>(`${org(type, id)}/members/${memberId}/dues`, {
      method: "POST",
      body,
      schema: clubMemberDetailSchema,
    }),
  );
}

export function usePlans(type: OrganizerType, id: UUID) {
  return useQuery({
    queryKey: [...OP, "plans", type, id],
    queryFn: ({ queryKey }) =>
      offlineRead("cached_clubs", queryKey, () =>
        api<MembershipPlan[]>(`${org(type, id)}/plans`, { schema: z.array(planSchema) }),
      ),
  });
}

export function useSavePlan(type: OrganizerType, id: UUID) {
  return useOpMutation(({ planId, ...input }: PlanInput & { planId?: UUID }) =>
    api<MembershipPlan>(planId ? `${org(type, id)}/plans/${planId}` : `${org(type, id)}/plans`, {
      method: planId ? "PATCH" : "POST",
      body: input,
      schema: planSchema,
    }),
  );
}

// ── Sessions ──────────────────────────────────────────────

export type SessionScope = "upcoming" | "joined" | "hosted" | "past";

export function useSessions(filters: { scope: SessionScope; level?: SkillLevel | ""; search?: string }) {
  return useQuery({
    queryKey: [...OP, "sessions", filters],
    queryFn: async () => {
      if (isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline()) {
        return readOfflineSessions(filters);
      }
      try {
        return await withOfflineQueryCache(
          isOfflineSyncEnabled(),
          "cached_open_play",
          `open_play:list:${filters.scope}:${filters.level ?? ""}:${filters.search ?? ""}`,
          () =>
            api<OpenPlaySession[]>("/open-play", {
              query: {
                scope: filters.scope,
                level: filters.level || undefined,
                search: filters.search || undefined,
              },
              schema: sessions,
            }),
          (err) => err instanceof ApiError && err.kind === "network",
        );
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          return readOfflineSessions(filters);
        }
        throw err;
      }
    },
    refetchInterval: 30_000,
  });
}

/** Sessions an organizer runs, or (for a venue) every session on its courts. */
export function useOrganizerSessions(type: OrganizerType, id: UUID, when: "upcoming" | "past" | "pending") {
  return useQuery({
    queryKey: [...OP, "org-sessions", type, id, when],
    queryFn: async () => {
      if (isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline()) {
        return readOfflineSessions({
          scope: when === "past" ? "past" : "upcoming",
          venueId: type === "venue" ? id : undefined,
        });
      }
      try {
        return await withOfflineQueryCache(
          isOfflineSyncEnabled(),
          "cached_open_play",
          `open_play:org:${type}:${id}:${when}`,
          () => api<OpenPlaySession[]>(`${org(type, id)}/sessions`, { query: { when }, schema: sessions }),
          (err) => err instanceof ApiError && err.kind === "network",
        );
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          return readOfflineSessions({
            scope: when === "past" ? "past" : "upcoming",
            venueId: type === "venue" ? id : undefined,
          });
        }
        throw err;
      }
    },
    refetchInterval: 30_000,
  });
}

/** One session. A link-only one needs the token from its link. */
export function useSession(id: UUID | undefined, token?: string | null) {
  return useQuery({
    queryKey: token ? [...OP, "session", id, token] : [...OP, "session", id],
    queryFn: async () => {
      if (!id) throw new Error("Missing session ID.");
      const withSteps = async (detail: SessionDetail) => {
        const steps = (await unsentConsoleSteps(id)).map((s) => s.step);
        return steps.length > 0 ? applyConsoleStepsToSession(detail, steps) : detail;
      };
      if (isOfflineSyncEnabled() && (!connectivityManager.isBrowserOnline() || id.startsWith("tmp_"))) {
        const local = await readOfflineSessionDetail(id);
        if (local) return withSteps(local);
      }
      try {
        return await withOfflineQueryCache(
          isOfflineSyncEnabled(),
          "cached_open_play",
          `open_play:detail:${id}`,
          () =>
            api<SessionDetail>(`/open-play/${id}`, {
              query: { token: token ?? undefined },
              schema: sessionDetailSchema,
            }),
          (err) => err instanceof ApiError && err.kind === "network",
        );
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          const local = await readOfflineSessionDetail(id);
          if (local) return withSteps(local);
        }
        throw err;
      }
    },
    enabled: !!id,
    // Capacity is live; never show a stale count as fact.
    staleTime: 0,
    refetchInterval: (query) => (query.state.data?.status === "live" ? 5_000 : 15_000),
  });
}

/** GCash and Maya receipts on this organizer's sessions and tournaments, newest first. */
export function usePaymentReviews() {
  return useQuery({
    queryKey: PAYMENT_REVIEWS,
    queryFn: () =>
      api<PaymentReview[]>("/organizer/payment-reviews", {
        schema: z.array(paymentReviewSchema),
      }),
    // A player can send a receipt while the dashboard is still open.
    refetchInterval: 30_000,
  });
}

export function useCreateSession() {
  return useOpMutation(async (input: SessionInput) => {
    const createOffline = async (): Promise<OpenPlaySession> => {
      // The address and courts of an outside place are only saved on CourtFlex.
      if (input.venue_mode === "external" || !input.venue_id || !input.court_ids) {
        throw new Error("Connect to the internet to create an event somewhere that isn't on CourtFlex.");
      }
      // A session saved on the device is published when it's sent, so a draft can't wait there.
      if (input.status === "draft") {
        throw new Error("Connect to the internet to save a draft.");
      }
      const me = await offlineManager.getCachedAuthenticatedUser<{ id: string }>();
      const userId = me?.id ?? "offline_user";
      const created = await queueOfflineOpenPlaySessionCreate({
        userId,
        organizerType: input.organizer_type,
        organizerId: input.organizer_id,
        venueId: input.venue_id,
        courtIds: input.court_ids,
        title: input.title,
        description: input.description,
        sessionType: input.session_type,
        skillLevel: input.skill_level,
        startsAt: input.starts_at,
        endsAt: input.ends_at,
        registrationDeadline: input.registration_deadline,
        capacity: input.capacity,
        fee: input.fee,
        memberFee: input.member_fee,
        membersOnly: input.members_only,
        playMode: input.play_mode,
        teamMode: input.team_mode,
        isRanked: input.is_ranked,
        setup: {
          rules: input.rules,
          cancellation_policy: input.cancellation_policy,
          min_participants: input.min_participants,
          target_score: input.target_score,
          win_by: input.win_by,
          score_cap: input.score_cap,
          time_limit_minutes: input.time_limit_minutes,
          automation_mode: input.automation_mode,
          match_format: input.match_format,
          min_qualifying_games: input.min_qualifying_games,
          max_qualifying_games: input.max_qualifying_games,
          max_consecutive_games: input.max_consecutive_games,
          min_rest_minutes: input.min_rest_minutes,
          playoff_config: input.playoff_config,
          co_host_ids: input.co_host_ids,
          group_setup: input.group_setup,
          join_rules: input.join_rules,
        },
      });
      const detail = await readOfflineSessionDetail(created.localId);
      if (detail) return detail;
      return {
        id: created.localId,
        title: input.title,
        description: input.description,
        session_type: input.session_type,
        skill_level: input.skill_level,
        starts_at: input.starts_at,
        ends_at: input.ends_at,
        registration_deadline: input.registration_deadline,
        capacity: input.capacity,
        registered_count: 0,
        waitlist_count: 0,
        checked_in_count: 0,
        fee: input.fee,
        member_fee: input.member_fee,
        currency: "PHP",
        members_only: input.members_only,
        status: "published",
        status_reason: null,
        court_fee: "0.00",
        court_fee_paid: "0.00",
        my_registration: null,
        can_manage: true,
        organizer: {
          type: input.organizer_type,
          id: input.organizer_id,
          slug: input.organizer_id,
          name: "You",
          logo_url: null,
        },
        venue: { id: input.venue_id, slug: input.venue_id, name: "Venue", city: "" },
        host: { id: userId, name: "You" },
        courts: input.court_ids.map((cid) => ({ id: cid, name: `Court ${cid}` })),
        play_mode: input.play_mode ?? "doubles",
        team_mode: input.team_mode ?? "ad_hoc",
        is_ranked: input.is_ranked ?? false,
      };
    };

    if (isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline()) {
      return createOffline();
    }
    try {
      return await api<OpenPlaySession>("/open-play", {
        method: "POST",
        body: input,
        schema: sessionSchema,
      });
    } catch (err) {
      if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
        return createOffline();
      }
      throw err;
    }
  });
}

/** Saves the fields sent. Everything left out keeps its saved value. */
export function useUpdateSession(id: UUID) {
  return useOpMutation((input: Partial<SessionInput>) =>
    api<OpenPlaySession>(`/open-play/${id}`, { method: "PATCH", body: input, schema: sessionSchema }),
  );
}

export function useDeleteSession(id: UUID) {
  return useOpMutation(() => api<{ deleted: true }>(`/open-play/${id}`, { method: "DELETE" }));
}

export function useSessionAction(id: UUID) {
  return useOpMutation(
    ({
      action,
      ...body
    }: {
      action: "join" | "leave" | "waitlist" | "cancel" | "approve" | "reject";
      reason?: string;
      /** Paid sessions: the channel, reference and screenshot the player submits. */
      payment_method?: string;
      reference?: string;
      receipt?: string;
      receipt_text?: string;
      preferred_group_id?: UUID;
    }) =>
      api<SessionDetail>(`/open-play/${id}/${action}`, { method: "POST", body, schema: sessionDetailSchema }),
  );
}

export type ParticipantAction = "check-in" | "undo-check-in" | "no-show" | "remove";

export function useParticipantAction(sessionId: UUID) {
  return useConsoleMutation(
    sessionId,
    ({ participantId, action }: { participantId: UUID; action: ParticipantAction }) =>
      api<SessionDetail>(`/open-play/${sessionId}/participants/${participantId}/${action}`, {
        method: "POST",
        schema: sessionDetailSchema,
      }),
    async ({ participantId, action }) => {
      if (action !== "check-in") throw needsConnection("Undoing a check-in, no-shows and removals");
      await recordConsoleStep(sessionId, {
        kind: "participant",
        participant_id: participantId,
        control: "check-in",
        ...(await rosterPlayer(sessionId, participantId)),
      });
      const detail = await readOfflineSessionDetail(sessionId);
      if (!detail) throw needsConnection("This session");
      return applyConsoleStepsToSession(
        detail,
        (await unsentConsoleSteps(sessionId)).map((s) => s.step),
      );
    },
  );
}

/** Check in every registered player in the session at once. */
export function useCheckInAll(sessionId: UUID) {
  return useOpMutation(() =>
    api<SessionDetail>(`/open-play/${sessionId}/participants/check-in-all`, {
      method: "POST",
      schema: sessionDetailSchema,
    }),
  );
}

// ─── v2 lifecycle, registration and fixed-partner teams ─────────────────────────

export type SessionLifecycleAction = "publish" | "open_registration" | "open_check_in" | "mark_ready";

/**
 * Moves a v2 session through its stages: publish → open registration →
 * open check-in → ready. Each stage unlocks the next part of the flow.
 */
export function useSessionLifecycle(id: UUID) {
  return useOpMutation((action: SessionLifecycleAction) =>
    api<{ status: string }>(`/open-play/${id}/lifecycle`, {
      method: "POST",
      body: { action },
      schema: z.object({ status: z.string() }),
    }),
  );
}

/**
 * v2 self-registration for the signed-in player: takes a seat, or holds a
 * waitlist place when the session is full (unlike the legacy join action,
 * which rejects a full session outright).
 */
export function useSessionRegister(id: UUID) {
  return useOpMutation(() =>
    api<SessionDetail>(`/open-play/${id}/register`, { method: "POST", schema: sessionDetailSchema }),
  );
}

/** v2 self-withdrawal: frees the seat (or waitlist place) and promotes the next player. */
export function useSessionWithdraw(id: UUID) {
  return useOpMutation(() =>
    api<SessionDetail>(`/open-play/${id}/withdraw`, { method: "POST", schema: sessionDetailSchema }),
  );
}

/** Saves the whole group setup. An empty list goes back to one line. Needs the server. */
export function useSaveSkillGroups(sessionId: UUID) {
  return useOpMutation((input: SkillGroupsInput) =>
    api<SessionDetail>(`/open-play/${sessionId}/groups`, {
      method: "PUT",
      body: input,
      schema: sessionDetailSchema,
    }),
  );
}

/** Puts every player with a suggested group in it. */
export function usePlaceSuggestedPlayers(sessionId: UUID) {
  return useOpMutation((_: void) =>
    api<SessionDetail>(`/open-play/${sessionId}/groups/place`, {
      method: "POST",
      schema: sessionDetailSchema,
    }),
  );
}

/** Moves one player to a group, or sets their level for this session only. */
export function useSetPlayerGroup(sessionId: UUID) {
  return useOpMutation(({ participantId, ...body }: PlayerGroupInput) =>
    api<SessionDetail>(`/open-play/${sessionId}/participants/${participantId}/group`, {
      method: "PUT",
      body,
      schema: sessionDetailSchema,
    }),
  );
}

/** Fixed-partner teams for a session, in name order. */
export function useTeams(sessionId: UUID | undefined) {
  return useQuery({
    queryKey: [...OP, "teams", sessionId],
    queryFn: ({ queryKey }) =>
      offlineRead("cached_open_play_teams", queryKey, () =>
        api<OpenPlayTeam[]>(`/open-play/${sessionId}/teams`, { schema: z.array(teamSchema) }),
      ),
    enabled: !!sessionId,
  });
}

/** Registers a fixed partnership from two registered participants. */
export function useCreateTeam(sessionId: UUID) {
  return useOpMutation((input: { participant_ids: [UUID, UUID]; name?: string; seed?: number }) =>
    api<OpenPlayTeam>(`/open-play/${sessionId}/teams`, { method: "POST", body: input, schema: teamSchema }),
  );
}

/** Pairs everyone who has no partner. Pairs already made stay. */
export function usePairRest(sessionId: UUID) {
  return useOpMutation((_: void) =>
    api(`/open-play/${sessionId}/teams/pair-rest`, {
      method: "POST",
      schema: z.object({ made: z.number().int(), left: z.number().int() }),
    }),
  );
}

/** Removes a team. Only allowed before the session starts. */
export function useDeleteTeam(sessionId: UUID) {
  return useOpMutation((teamId: UUID) =>
    api<{ deleted: true }>(`/open-play/${sessionId}/teams/${teamId}`, { method: "DELETE" }),
  );
}

export function useSessionPaymentDecision(sessionId: UUID) {
  return useOpMutation(
    ({
      participantId,
      decision,
      reason,
    }: {
      participantId: UUID;
      decision: "confirm" | "reject";
      /** Shown to the player when their payment is turned down. */
      reason?: string;
    }) =>
      api<SessionDetail>(`/open-play/${sessionId}/participants/${participantId}/payment/${decision}`, {
        method: "POST",
        body: reason ? { reason } : undefined,
        schema: sessionDetailSchema,
      }),
  );
}

export type RegistrationStep =
  /** The host's. */
  | { step: "approve" | "promote" | "offer" }
  | { step: "decline"; reason?: string }
  | { step: "waitlist-position"; position: number }
  | { step: "replace"; player_id?: UUID; guest_name?: string; level?: string }
  /** The player's own, for themselves or a guest they brought. */
  | { step: "accept" | "give-up" }
  | { step: "receipt"; payment_method: string; reference?: string; receipt?: string };

/** Requests, waitlist offers, substitutes and receipts. All of it needs the server. */
export function useRegistrationStep(sessionId: UUID) {
  return useOpMutation(({ participantId, step, ...body }: RegistrationStep & { participantId: UUID }) =>
    api<SessionDetail>(`/open-play/${sessionId}/participants/${participantId}/${step}`, {
      method: step === "waitlist-position" ? "PUT" : "POST",
      body,
      schema: sessionDetailSchema,
    }),
  );
}

/** Adds someone without an account. The host always can; a player when the host allows guests. */
export function useAddGuest(sessionId: UUID) {
  return useOpMutation((input: { name: string; level?: string; preferred_group_id?: UUID }) =>
    api<SessionDetail>(`/open-play/${sessionId}/guests`, {
      method: "POST",
      body: input,
      schema: sessionDetailSchema,
    }),
  );
}

export interface SessionPaymentFilters {
  search: string;
  status: "" | "pending" | "confirmed" | "rejected" | "refunded";
  page: number;
}

/** Every payment for a session, for whoever handles its money. Not kept on the device. */
export function useSessionPayments(sessionId: UUID, filters: SessionPaymentFilters) {
  return useQuery({
    queryKey: [...OP, "session-payments", sessionId, filters],
    queryFn: () =>
      api<SessionPaymentsPage>(`/open-play/${sessionId}/payments`, {
        query: {
          search: filters.search || undefined,
          status: filters.status || undefined,
          page: String(filters.page),
        },
        schema: sessionPaymentsSchema,
        paged: true,
      }),
    placeholderData: keepPreviousData,
  });
}

/** Where the payments spreadsheet downloads from, with the same filters as the list. */
export function sessionPaymentsExportUrl(sessionId: UUID, filters: SessionPaymentFilters): string {
  const query = new URLSearchParams();
  if (filters.search) query.set("search", filters.search);
  if (filters.status) query.set("status", filters.status);
  return apiFileUrl(`/open-play/${sessionId}/payments/export${query.size > 0 ? `?${query}` : ""}`);
}

export function useAddParticipant(sessionId: UUID) {
  return useOpMutation((input: { player_id?: UUID; player_ids?: UUID[] }) =>
    api<SessionDetail>(`/open-play/${sessionId}/participants`, {
      method: "POST",
      body: input,
      schema: sessionDetailSchema,
    }),
  );
}

export function useRecordSessionFee(sessionId: UUID) {
  return useOpMutation(({ participantId, ...body }: FeePaymentInput & { participantId: UUID }) =>
    api<SessionDetail>(`/open-play/${sessionId}/participants/${participantId}/payments`, {
      method: "POST",
      body,
      schema: sessionDetailSchema,
    }),
  );
}

export function useRefundSessionFee(sessionId: UUID) {
  return useOpMutation(({ participantId, ...body }: FeeRefundInput & { participantId: UUID }) =>
    api<SessionDetail>(`/open-play/${sessionId}/participants/${participantId}/refund`, {
      method: "POST",
      body,
      schema: sessionDetailSchema,
    }),
  );
}

export function useRecordCourtFee(sessionId: UUID) {
  return useOpMutation((body: FeePaymentInput) =>
    api<SessionDetail>(`/open-play/${sessionId}/court-fee`, {
      method: "POST",
      body,
      schema: sessionDetailSchema,
    }),
  );
}

// ── Live queue ────────────────────────────────────────────

export function useQueue(sessionId: UUID | undefined, live: boolean) {
  return useQuery({
    queryKey: [...OP, "queue", sessionId],
    queryFn: () => api<QueueState>(`/open-play/${sessionId}/queue`, { schema: queueSchema }),
    enabled: !!sessionId,
    staleTime: 0,
    // Stands in for WebSockets until the backend exists; see PHASE4_CLUBS_OPEN_PLAY.md.
    refetchInterval: live ? 4_000 : false,
  });
}

export type QueueCommand =
  | { command: "fill"; court_id: UUID; participant_ids?: UUID[] }
  | { command: "finish"; game_id: UUID; winner: "a" | "b" | null }
  | { command: "move"; participant_id: UUID; position: number }
  | { command: "rest"; participant_id: UUID; resting: boolean };

export function useQueueCommand(sessionId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ command, ...body }: QueueCommand) =>
      api<QueueState>(`/open-play/${sessionId}/queue/${command}`, {
        method: "POST",
        body,
        schema: queueSchema,
      }),
    onSuccess: (q) => qc.setQueryData([...OP, "queue", sessionId], q),
    onSettled: () => qc.invalidateQueries({ queryKey: [...OP, "session", sessionId] }),
  });
}

// ── Venues for hosting ────────────────────────────────────

export interface CourtOption {
  id: UUID;
  name: string;
  indoor_outdoor: "indoor" | "outdoor";
  available: boolean;
  reason: string | null;
  price: string;
}

const courtOptions = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    indoor_outdoor: z.enum(["indoor", "outdoor"]),
    available: z.boolean(),
    reason: z.string().nullable(),
    price: z.string(),
  }),
) as z.ZodType<CourtOption[]>;

/** Courts at a venue for a time range, with whether each is free. Server-checked again on save. */
export function useCourtOptions(
  venueId: UUID | undefined,
  startsAt: string | undefined,
  endsAt: string | undefined,
  excludeSession?: UUID,
) {
  return useQuery({
    queryKey: [...OP, "court-options", venueId, startsAt, endsAt, excludeSession],
    queryFn: async () => {
      if (!venueId || !startsAt || !endsAt) return [];
      if (isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline()) {
        return computeOfflineCourtOptions(venueId, startsAt, endsAt, excludeSession);
      }
      try {
        return await api<CourtOption[]>(`/venues/${venueId}/court-options`, {
          query: { starts_at: startsAt, ends_at: endsAt, exclude_session: excludeSession },
          schema: courtOptions,
        });
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          return computeOfflineCourtOptions(venueId, startsAt, endsAt, excludeSession);
        }
        throw err;
      }
    },
    enabled: !!venueId && !!startsAt && !!endsAt && startsAt < endsAt,
    staleTime: 0,
    retry: false,
  });
}

export interface OpenCourt {
  id: UUID;
  name: string;
  indoor_outdoor: "indoor" | "outdoor";
  /** What the venue charges for the whole time. */
  price: string;
  /** The person's own booking already holds it. */
  booked: boolean;
  /** The venue has to agree before players can register. */
  needs_approval: boolean;
}

export interface OpenCourtVenue {
  id: UUID;
  name: string;
  address: string;
  city: string;
  distance_km: number | null;
  courts: OpenCourt[];
}

const openCourtsPage = z.object({
  venues: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      address: z.string(),
      city: z.string(),
      distance_km: z.number().nullable(),
      courts: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          indoor_outdoor: z.enum(["indoor", "outdoor"]),
          price: z.string(),
          booked: z.boolean(),
          needs_approval: z.boolean(),
        }),
      ),
    }),
  ),
  page: z.number(),
  has_more: z.boolean(),
});

/**
 * Venues with courts free for a whole time range. The location is rounded to about a
 * kilometre before it's sent, and neither side saves it.
 */
export function useOpenCourtSearch(search: {
  startsAt: string;
  endsAt: string;
  text: string;
  near: { lat: number; lng: number; radiusKm: number } | null;
}) {
  return useInfiniteQuery({
    queryKey: [...OP, "court-search", search],
    queryFn: ({ pageParam }) =>
      api("/open-play/court-search", {
        query: {
          starts_at: search.startsAt,
          ends_at: search.endsAt,
          q: search.text.trim() || undefined,
          lat: search.near?.lat.toFixed(2),
          lng: search.near?.lng.toFixed(2),
          radius_km: search.near ? String(search.near.radiusKm) : undefined,
          page: String(pageParam),
        },
        schema: openCourtsPage,
      }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.has_more ? last.page + 1 : undefined),
    enabled: search.startsAt < search.endsAt,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}

export interface VenueHours {
  date: string;
  /** ISO instant the courts open; null when they are closed that day. */
  opens_at: string | null;
  /** ISO instant they close, which is the next morning for a 06:00-03:00 day. */
  closes_at: string | null;
}

const venueHours = z.object({
  date: z.string(),
  opens_at: z.string().nullable(),
  closes_at: z.string().nullable(),
}) as z.ZodType<VenueHours>;

/** The venue's opening window for one day, for the session time pickers. */
export function useVenueHours(venueId: UUID | undefined, date: string) {
  return useQuery({
    queryKey: [...OP, "venue-hours", venueId, date],
    queryFn: async () => {
      if (!venueId) return { date, opens_at: null, closes_at: null };
      if (isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline()) {
        const local = await computeOfflineVenueHours(venueId, date);
        if (local) return local;
      }
      try {
        return await api<VenueHours>(`/venues/${venueId}/hours`, { query: { date }, schema: venueHours });
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          const local = await computeOfflineVenueHours(venueId, date);
          if (local) return local;
        }
        throw err;
      }
    },
    enabled: !!venueId && !!date,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

// ── Money ─────────────────────────────────────────────────

/** The server's pagination + filtered-set summary for one ledger page. */
export interface LedgerPage {
  entries: LedgerEntry[];
  meta: {
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    summary: { count: number; total_amount: string };
  };
}

const ledgerMetaSchema = z.object({
  current_page: z.number().int(),
  last_page: z.number().int(),
  per_page: z.number().int(),
  total: z.number().int(),
  summary: z.object({ count: z.number().int(), total_amount: z.string() }),
});

const ledgerPageSchema = z
  .object({ data: z.array(ledgerEntrySchema), meta: ledgerMetaSchema })
  .transform(({ data, meta }) => ({ entries: data, meta }));

export function useLedger(
  type: HostType,
  id: UUID,
  filters: {
    from: string;
    to: string;
    kind?: LedgerKind | "";
    search?: string;
    page?: number;
    per_page?: number;
    sort_by?: "received_at" | "amount";
    sort_direction?: "asc" | "desc";
  },
) {
  return useQuery({
    queryKey: [...OP, "ledger", type, id, filters],
    queryFn: ({ queryKey }) =>
      offlineRead("cached_payments", queryKey, () =>
        api<LedgerPage>(`${org(type, id)}/payments`, {
          query: {
            from: filters.from,
            to: filters.to,
            kind: filters.kind || undefined,
            search: filters.search || undefined,
            page: filters.page && filters.page > 1 ? String(filters.page) : undefined,
            per_page: filters.per_page && filters.per_page !== 20 ? String(filters.per_page) : undefined,
            sort_by: filters.sort_by && filters.sort_by !== "received_at" ? filters.sort_by : undefined,
            sort_direction:
              filters.sort_direction && filters.sort_direction !== "desc"
                ? filters.sort_direction
                : undefined,
          },
          schema: ledgerPageSchema,
          paged: true,
        }),
      ),
  });
}

export function useRevenue(
  type: HostType,
  id: UUID,
  range: { from: string; to: string; kind?: LedgerKind | "" },
) {
  return useQuery({
    queryKey: [...OP, "revenue", type, id, range],
    queryFn: ({ queryKey }) =>
      offlineRead("cached_payments", queryKey, () =>
        api<RevenueReport>(`${org(type, id)}/reports/revenue`, {
          query: { from: range.from, to: range.to, kind: range.kind || undefined },
          schema: revenueSchema,
        }),
      ),
  });
}

// ── Players ───────────────────────────────────────────────

const playerResults = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    home_city: z.string().nullable(),
    phone_last4: z.string().nullable(),
  }),
);

/** Find a player by name, to add them to a session. Falls back to locally provisioned players offline. */
export function usePlayerDirectory(search: string) {
  return useQuery({
    queryKey: [...OP, "players", search],
    queryFn: async () => {
      if (isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline()) {
        return searchOfflinePlayers(search);
      }
      try {
        return await api<z.infer<typeof playerResults>>("/players", {
          query: { search },
          schema: playerResults,
        });
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          return searchOfflinePlayers(search);
        }
        throw err;
      }
    },
    enabled: search.trim().length >= 2,
    staleTime: 30_000,
  });
}

/**
 * Memberships that use up one of a player's club slots: current, waiting and suspended
 * ones. How many slots there are comes from PlatformSettings.max_player_clubs.
 */
export const usesClubSlot = (status: MemberStatus): boolean =>
  status === "active" || status === "pending" || status === "suspended";

const myClubSchema = z.object({
  club: clubListingSchema,
  membership: memberSummarySchema,
  can_manage: z.boolean(),
  can_host: z.boolean(),
});

/** Clubs the signed-in player belongs to, with their membership and whether they can host. */
export function useMyClubs(enabled = true) {
  return useQuery({
    queryKey: [...OP, "my-clubs"],
    queryFn: () =>
      withOfflineQueryCache(
        isOfflineSyncEnabled(),
        "cached_clubs",
        "clubs:my",
        () =>
          api<MyClub[]>("/player/clubs", {
            schema: z.array(myClubSchema) as z.ZodType<MyClub[]>,
          }),
        (err) => err instanceof ApiError && err.kind === "network",
      ),
    enabled,
  });
}

/** Clubs the signed-in organizer owns or administers (`GET /organizer/clubs`). */
export function useOrganizerClubs(enabled = true) {
  return useQuery({
    queryKey: [...OP, "organizer-clubs"],
    queryFn: () =>
      withOfflineQueryCache(
        isOfflineSyncEnabled(),
        "cached_clubs",
        "clubs:organizer",
        () =>
          api<MyClub[]>("/organizer/clubs", {
            schema: z.array(myClubSchema) as z.ZodType<MyClub[]>,
          }),
        (err) => err instanceof ApiError && err.kind === "network",
      ),
    enabled,
  });
}

// ── A player's own place in a live session ───────────────

/** Where the signed-in player is: on a court, up next, in the queue, or just waiting. */
export type MyOpenPlayStatus =
  | { state: "on_court" | "up_next"; court_name: string | null }
  | { state: "queued"; position: number; games_played: number }
  | { state: "waiting" };

/** The player's own status, for the banner on the session page. `null` when they aren't playing in it. */
export function useMyOpenPlayStatus(sessionId: UUID, enabled: boolean) {
  return useQuery<MyOpenPlayStatus | null>({
    queryKey: [...OP, "my-status", sessionId],
    queryFn: () => api<MyOpenPlayStatus | null>(`/open-play/${sessionId}/my-status`),
    enabled,
    refetchInterval: enabled ? 10_000 : false,
  });
}

// ── Dashboard (v2 live console) ──────────────────────────

export async function readDashboard(sessionId: UUID): Promise<DashboardState> {
  const state = await withOfflineQueryCache(
    isOfflineSyncEnabled(),
    "cached_open_play",
    `open_play:dashboard:${sessionId}`,
    () => api<DashboardState>(`/open-play/${sessionId}/dashboard`),
    (err) => err instanceof ApiError && err.kind === "network",
  );
  // Offline, the saved dashboard plus the steps taken here since.
  if (!isOfflineSyncEnabled() || connectivityManager.isBrowserOnline()) return state;
  const steps = (await unsentConsoleSteps(sessionId)).map((s) => s.step);
  return steps.length > 0 ? applyConsoleSteps(state, steps) : state;
}

/** Full dashboard state — single call for the live console, polls every 5 s. */
export function useDashboard(sessionId: UUID, live: boolean) {
  return useQuery<DashboardState>({
    queryKey: [...OP, "dashboard", sessionId],
    queryFn: () => readDashboard(sessionId),
    staleTime: 0,
    refetchInterval: live ? 3_000 : false,
  });
}

export interface LeaderboardQuery {
  filter?: LeaderboardFilter;
  search?: string;
  sort?: LeaderboardSort;
  direction?: "asc" | "desc";
  page?: number;
  per_page?: number;
}

/**
 * The complete leaderboard: every registered participant, with server-side
 * filters, search, sorting and pagination.
 */
export function useSessionLeaderboard(sessionId: UUID, query: LeaderboardQuery = {}, enabled = true) {
  const params = new URLSearchParams();
  if (query.filter && query.filter !== "all") params.set("filter", query.filter);
  if (query.search) params.set("search", query.search);
  if (query.sort && query.sort !== "rank") params.set("sort", query.sort);
  if (query.direction) params.set("direction", query.direction);
  if (query.page && query.page > 1) params.set("page", String(query.page));
  if (query.per_page) params.set("per_page", String(query.per_page));

  const suffix = params.toString();

  return useQuery<LeaderboardResponse>({
    queryKey: [...OP, "leaderboard", sessionId, suffix],
    queryFn: ({ queryKey }) =>
      offlineRead("cached_open_play", queryKey, () =>
        api<LeaderboardResponse>(`/open-play/${sessionId}/leaderboard${suffix ? `?${suffix}` : ""}`),
      ),
    enabled,
    staleTime: 0,
    // Keep the old page on screen while the next one loads.
    placeholderData: (previous) => previous,
  });
}

/** Trigger the matchmaking engine — returns generated matchups. */
export function useMatchmake(sessionId: UUID) {
  return useConsoleMutation(
    sessionId,
    (_: void) =>
      api<{ matches: UpNextMatch[]; count: number }>(`/open-play/${sessionId}/matchmake`, {
        method: "POST",
      }),
    // Offline: each free court takes its next scheduled match, or the longest-waiting players.
    async () => {
      let view = await localDashboard(sessionId);
      if (!view) throw needsConnection("This session");
      const perMatch = view.session.players_per_match ?? (view.session.play_mode === "singles" ? 2 : 4);
      const matches: UpNextMatch[] = [];
      for (const court of view.courts.filter((c) => c.current_match === null && takesMatches(c))) {
        const step = nextOfflineMatch(view, perMatch, court.court_id);
        // Without groups every court shares one line, so the others are short too.
        if (!step && !view.groups?.length) break;
        if (!step) continue;
        await recordConsoleStep(sessionId, step);
        view = applyConsoleSteps(view, [step]);
        const placed = view.courts.find((c) => c.court_id === court.court_id)?.current_match;
        if (placed)
          matches.push({ ...placed, court_id: court.court_id, created_at: new Date().toISOString() });
      }
      return { matches, count: matches.length };
    },
  );
}

/** Manual match creation — the organizer picks the players and an optional court. */
export function useCreateManualMatch(sessionId: UUID) {
  return useConsoleMutation(
    sessionId,
    (input: { court_id: string | null; participant_ids: string[] }) =>
      api<{ match_id: string; team_a: unknown[]; team_b: unknown[]; court_id: string | null }>(
        `/open-play/${sessionId}/manual-match`,
        { method: "POST", body: input },
      ),
    async (input) => {
      const view = await localDashboard(sessionId);
      const problem = view && groupProblem(view, input.participant_ids, input.court_id);
      if (problem) throw new Error(problem);
      const match_id = tempMatchId();
      await recordConsoleStep(sessionId, {
        kind: "create_match",
        temp_match_id: match_id,
        court_id: input.court_id,
        body: { participant_ids: input.participant_ids, court_id: input.court_id },
      });
      return { match_id, ...teamsFromIds(input.participant_ids), court_id: input.court_id };
    },
  );
}

/** Session lifecycle controls: start, pause, resume, complete. */
export function useSessionControl(sessionId: UUID) {
  return useOpMutation(
    (step: "start" | "pause" | "resume" | "complete" | { action: "complete"; skip_playoffs: boolean }) => {
      const { action, ...body } = typeof step === "string" ? { action: step } : step;
      return api<{ status: string; queued_players?: number; planned_matches?: number }>(
        `/open-play/${sessionId}/${action}`,
        { method: "POST", body },
      );
    },
  );
}

/** Plain-language problems the server reports after a result was saved. */
export function matchResultProblems(response: Record<string, unknown> | undefined): string[] {
  const errors = response?.errors;
  return Array.isArray(errors) ? errors.filter((e): e is string => typeof e === "string") : [];
}

/** Match actions need a connection, so the host always knows they happened: call, assign-court, start, score, complete, cancel, corrections. */
export function useMatchAction(sessionId: UUID) {
  return useConsoleMutation(
    sessionId,
    ({ matchId, action, ...body }: { matchId: UUID; action: string } & Record<string, unknown>) =>
      api<Record<string, unknown>>(`/open-play/${sessionId}/matches/${matchId}/${action}`, {
        method: "POST",
        body,
      }),
    // Offline: calling, starting, finishing and cancelling. Corrections and reviews need the server.
    async ({ matchId, action, ...body }) => {
      if (action !== "call" && action !== "start" && action !== "complete" && action !== "cancel") {
        throw needsConnection("Corrections and result reviews");
      }
      const pick = (key: string) => (typeof body[key] === "number" ? (body[key] as number) : undefined);
      await recordConsoleStep(sessionId, {
        kind: "match",
        match_id: matchId,
        action,
        body: {
          ...(pick("winner_side") === 0 || pick("winner_side") === 1
            ? { winner_side: pick("winner_side") as 0 | 1 }
            : {}),
          ...(pick("team_a_score") !== undefined ? { team_a_score: pick("team_a_score") } : {}),
          ...(pick("team_b_score") !== undefined ? { team_b_score: pick("team_b_score") } : {}),
        },
      });
      return { offline: true, match_id: matchId, action };
    },
  );
}

/** Participant controls via the new endpoints: rest, return, withdraw, check-in. */
export function useParticipantControl(sessionId: UUID) {
  return useConsoleMutation(
    sessionId,
    ({ participantId, action }: { participantId: UUID; action: string }) =>
      api<Record<string, unknown>>(`/open-play/${sessionId}/participants/${participantId}/${action}`, {
        method: "POST",
      }),
    async ({ participantId, action }) => {
      if (action !== "check-in" && action !== "rest" && action !== "return" && action !== "withdraw") {
        throw needsConnection("Moving players up the queue");
      }
      await recordConsoleStep(sessionId, {
        kind: "participant",
        participant_id: participantId,
        control: action,
        ...(action === "check-in" ? await rosterPlayer(sessionId, participantId) : {}),
      });
      return { queued: true, offline: true, participant_id: participantId, action };
    },
  );
}

/** How often a live page asks for news: quickly while playing, slowly before, never after. */
export const liveRefreshInterval = (
  event: { live: boolean; over: boolean } | undefined,
  failing: boolean,
): number | false => {
  if (!event || event.over) return false;
  if (failing) return 10_000;
  return event.live ? 5_000 : 30_000;
};

/** Public live board, no account needed. Hidden boards need the token from their link. */
export function usePublicLiveBoard(slug: string, token?: string | null) {
  return useQuery({
    queryKey: ["public", "open-play", slug, token ?? null],
    queryFn: () =>
      api<PublicLiveBoard>(`/public/open-play/${encodeURIComponent(slug)}/live`, {
        query: { token: token ?? undefined },
      }),
    staleTime: 0,
    refetchInterval: (q) => {
      const s = q.state.data?.session;
      return liveRefreshInterval(s && { live: s.is_live, over: s.is_over }, q.state.status === "error");
    },
  });
}

export type EventKind = "session" | "tournament";

export interface EventShare {
  /** The live page. Null while the event is private. */
  url: string | null;
  visibility: EventVisibility;
  /** Who can find and join the event itself. Missing from older servers. */
  access?: EventVisibility;
  /** The event's own page, where people join. */
  page_url?: string | null;
}

const sharePath = (kind: EventKind, id: UUID) =>
  kind === "session" ? `/open-play/${id}/share` : `/tournaments/${id}/share`;

/** Who can watch the event's live page, and its link. Host only. */
export function useEventShare(kind: EventKind, id: UUID) {
  return useQuery({
    queryKey: ["event-share", kind, id],
    queryFn: () => api<EventShare>(sharePath(kind, id)),
  });
}

export function useUpdateEventShare(kind: EventKind, id: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (visibility: EventVisibility) =>
      api<EventShare>(sharePath(kind, id), { method: "PATCH", body: { visibility } }),
    onSuccess: (share) => {
      qc.setQueryData(["event-share", kind, id], share);
      void qc.invalidateQueries({ queryKey: kind === "session" ? OP : ["tournaments"] });
    },
  });
}

/** Search registered users eligible to be assigned as Live Scorer (player/owner/staff/organizer/admin). */
export function useEligibleScorers(sessionId: UUID, search: string, enabled = true) {
  return useQuery({
    queryKey: [...OP, "eligible-scorers", sessionId, search],
    queryFn: ({ queryKey }) =>
      offlineRead("cached_open_play", queryKey, () =>
        api<Array<{ id: string; name: string; role_label: string; avatar_url?: string | null }>>(
          `/open-play/${sessionId}/eligible-scorers`,
          { query: { search: search.trim() || undefined } },
        ),
      ),
    enabled: enabled && !!sessionId,
    staleTime: 30_000,
  });
}

/** Assign court-level default scoring mode (manual tag or live_scorer registered user). */
/** Pause, close or open a court. A match already on it plays on. Needs a connection. */
export function useSetCourtStatus(sessionId: UUID) {
  return useOpMutation(
    ({
      courtId,
      status,
      reason,
    }: {
      courtId: UUID;
      status: CourtHold | "available";
      reason?: string | null;
    }) =>
      api<Record<string, unknown>>(`/open-play/${sessionId}/courts/${courtId}/status`, {
        method: "PATCH",
        body: { status, reason: reason || null },
      }),
  );
}

export function useAssignCourtScorer(sessionId: UUID) {
  return useConsoleMutation(
    sessionId,
    ({
      courtId,
      scoring_mode,
      scorer_user_id,
      scorer_tag,
      allow_overlap = false,
    }: {
      courtId: UUID;
      scoring_mode: "manual" | "live_scorer";
      scorer_user_id?: string | null;
      scorer_tag?: string | null;
      /** The host confirmed an umpire who already has a court at that time. */
      allow_overlap?: boolean;
    }) =>
      api<Record<string, unknown>>(`/open-play/${sessionId}/courts/${courtId}/scorer`, {
        method: "PATCH",
        body: {
          scoring_mode,
          scorer_user_id: scorer_user_id ? Number(scorer_user_id) : null,
          scorer_tag: scorer_tag ?? null,
          allow_overlap,
        },
      }),
    // Offline: the court keeps this umpire; the server checks the umpire's other courts when it syncs.
    async ({ courtId, scoring_mode, scorer_user_id, scorer_tag }) => {
      await recordConsoleStep(sessionId, {
        kind: "court_scorer",
        court_id: courtId,
        body: { scoring_mode, scorer_user_id: scorer_user_id ?? null, scorer_tag: scorer_tag ?? null },
      });
      return { offline: true, court_id: courtId } as Record<string, unknown>;
    },
  );
}

/** Assign or override scoring mode and scorer for a single Open Play match. */
export function useAssignMatchScorer(sessionId: UUID) {
  return useOpMutation(
    ({
      matchId,
      scoring_mode,
      scorer_user_id,
      scorer_tag,
    }: {
      matchId: UUID;
      scoring_mode: "manual" | "live_scorer";
      scorer_user_id?: string | null;
      scorer_tag?: string | null;
    }) =>
      api<Record<string, unknown>>(`/open-play/${sessionId}/matches/${matchId}/scorer`, {
        method: "PATCH",
        body: {
          scoring_mode,
          scorer_user_id: scorer_user_id ? Number(scorer_user_id) : null,
          scorer_tag: scorer_tag ?? null,
        },
      }),
  );
}

export interface CourtLiveMatchInfo {
  session_id: string;
  session_title: string;
  court_id: string;
  court_name: string;
  scoring_mode: "manual" | "live_scorer";
  scorer_user_id: string | null;
  open_play_match_id: string | null;
  match_status: string | null;
  game_match_id: string | null;
  live_url: string | null;
}

/** Resolve the current live scoring match for a specific court in an Open Play session. */
export function useCourtLiveMatch(sessionId: UUID | undefined, courtId: UUID | undefined) {
  return useQuery({
    queryKey: [...OP, "court-live-match", sessionId, courtId],
    queryFn: ({ queryKey }) =>
      offlineRead("cached_open_play", queryKey, () =>
        api<CourtLiveMatchInfo>(`/open-play/${sessionId}/courts/${courtId}/live-match`),
      ),
    enabled: !!sessionId && !!courtId,
    staleTime: 0,
    refetchInterval: (query) => (query.state.data?.game_match_id ? false : 3_000),
  });
}

// ── Automation, Qualifying & Playoffs ─────────────────────

export function useValidateOpenPlayConfig() {
  return useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api<FeasibilityReport>("/open-play/validate-config", {
        method: "POST",
        body: payload,
      }),
  });
}

export function useUpdateAutomation(sessionId: UUID) {
  return useOpMutation(
    (payload: {
      automation_mode?: AutomationMode;
      automation_paused?: boolean;
      match_format?: MatchmakingFormat;
      min_qualifying_games?: number | null;
      max_qualifying_games?: number | null;
      max_consecutive_games?: number | null;
      min_rest_minutes?: number | null;
      playoff_config?: PlayoffConfig | null;
    }) =>
      api<Record<string, unknown>>(`/open-play/${sessionId}/automation`, {
        method: "PATCH",
        body: payload,
      }),
  );
}

export function useApproveRecommendation(sessionId: UUID) {
  return useOpMutation(({ matchId, courtId }: { matchId: UUID; courtId?: UUID | null }) =>
    api<Record<string, unknown>>(`/open-play/${sessionId}/recommendations/${matchId}/approve`, {
      method: "POST",
      body: courtId ? { court_id: Number(courtId) } : {},
    }),
  );
}

export function useDismissRecommendation(sessionId: UUID) {
  return useOpMutation(({ matchId }: { matchId: UUID }) =>
    api<Record<string, unknown>>(`/open-play/${sessionId}/recommendations/${matchId}/dismiss`, {
      method: "POST",
    }),
  );
}

const groupQuery = (groupId?: UUID | null) => (groupId ? `?group_id=${encodeURIComponent(groupId)}` : "");
const groupBody = (groupId?: UUID | null) => (groupId ? { group_id: Number(groupId) } : {});

/** Each of these is about the whole session, or about one skill group. */
export function useQualifyingStatus(sessionId: UUID | undefined, enabled = true, groupId?: UUID | null) {
  return useQuery<{ status: QualifyingStatusSummary; standings: Array<Record<string, unknown>> }>({
    queryKey: [...OP, "qualifying", sessionId, groupId ?? null],
    queryFn: ({ queryKey }) =>
      offlineRead("cached_open_play", queryKey, () =>
        api(`/open-play/${sessionId}/qualifying-status${groupQuery(groupId)}`),
      ),
    enabled: enabled && !!sessionId,
    staleTime: 5_000,
  });
}

export function useFreezeQualifying(sessionId: UUID, groupId?: UUID | null) {
  return useOpMutation((payload?: { qualify_count?: number; force?: boolean }) =>
    api<Record<string, unknown>>(`/open-play/${sessionId}/freeze-qualifying`, {
      method: "POST",
      body: { ...payload, ...groupBody(groupId) },
    }),
  );
}

export function useGeneratePlayoffTeams(sessionId: UUID, groupId?: UUID | null) {
  return useOpMutation((payload?: { pairing_strategy?: PlayoffPairingStrategy; qualify_count?: number }) =>
    api<Record<string, unknown>>(`/open-play/${sessionId}/playoffs/teams`, {
      method: "POST",
      body: { ...payload, ...groupBody(groupId) },
    }),
  );
}

/** The host's own teams, two players each, from everyone who got through. */
export function useChoosePlayoffTeams(sessionId: UUID, groupId?: UUID | null) {
  return useOpMutation((teams: UUID[][]) =>
    api<PlayoffBracketPayload>(`/open-play/${sessionId}/playoffs/teams`, {
      method: "PUT",
      body: { teams: teams.map((team) => team.map(Number)), ...groupBody(groupId) },
    }),
  );
}

/** Two players trade places in the draft teams, before the bracket is made. */
export function useSwapPlayoffPlayers(sessionId: UUID, groupId?: UUID | null) {
  return useOpMutation((participantIds: [UUID, UUID]) =>
    api<PlayoffBracketPayload>(`/open-play/${sessionId}/playoffs/teams/swap`, {
      method: "POST",
      body: { participant_ids: participantIds.map(Number), ...groupBody(groupId) },
    }),
  );
}

export function useGeneratePlayoffBracket(sessionId: UUID, groupId?: UUID | null) {
  return useOpMutation((payload?: { pairing_strategy?: PlayoffPairingStrategy; qualify_count?: number }) =>
    api<PlayoffBracketPayload>(`/open-play/${sessionId}/playoffs/bracket`, {
      method: "POST",
      body: { ...payload, ...groupBody(groupId) },
    }),
  );
}

export function usePlayoffBracket(sessionId: UUID | undefined, live = false, groupId?: UUID | null) {
  return useQuery<PlayoffBracketPayload>({
    queryKey: [...OP, "playoffs", "bracket", sessionId, groupId ?? null],
    queryFn: ({ queryKey }) =>
      offlineRead("cached_open_play", queryKey, () =>
        api<PlayoffBracketPayload>(`/open-play/${sessionId}/playoffs/bracket${groupQuery(groupId)}`),
      ),
    enabled: !!sessionId,
    staleTime: 0,
    refetchInterval: live ? 6_000 : false,
  });
}
