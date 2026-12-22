import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api, ApiError } from "./client";
import {
  computeOfflineCourtOptions,
  computeOfflineVenueHours,
  connectivityManager,
  isOfflineSyncEnabled,
  offlineManager,
  queueOfflineOpenPlaySessionCreate,
  queueOrganizerOpenPlayMatchAction,
  queueOrganizerParticipantAction,
  queueOrganizerSessionUpdate,
  readOfflineClubs,
  readOfflineSessionDetail,
  readOfflineSessions,
  searchOfflinePlayers,
  withOfflineQueryCache,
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
  OrganizerType,
  PaymentReview,
  PlanInput,
  PlayoffBracketPayload,
  PlayoffConfig,
  PlayoffPairingStrategy,
  PublicLiveBoard,
  QualifyingStatusSummary,
  QueueState,
  RevenueReport,
  SessionDetail,
  SessionInput,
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
  sessionSchema,
  teamSchema,
} from "./open-play-schemas";
import type { UUID } from "./types";

const sessions = z.array(sessionSchema);

/** Everything about clubs and open play lives under one key, so a change refreshes all views of it. */
const OP = ["op"] as const;
/** Receipts waiting for a decision, shared by the organizer dashboard's card. */
const PAYMENT_REVIEWS = ["payments", "reviews"] as const;
const org = (type: OrganizerType, id: UUID) => `/organizers/${type}/${id}`;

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

function useOpMutation<I, O>(fn: (input: I) => Promise<O>) {
  const refresh = useRefreshAll();
  return useMutation({ mutationFn: fn, onSettled: refresh });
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
    queryFn: () =>
      api<ClubMember[]>(`${org(type, id)}/members`, {
        query: { status: filters.status || undefined, search: filters.search || undefined },
        schema: z.array(clubMemberSchema),
      }),
    enabled,
  });
}

export function useMember(type: OrganizerType, id: UUID, memberId: UUID | null) {
  return useQuery({
    queryKey: [...OP, "member", type, id, memberId],
    queryFn: () =>
      api<ClubMemberDetail>(`${org(type, id)}/members/${memberId}`, { schema: clubMemberDetailSchema }),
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
    queryFn: () => api<MembershipPlan[]>(`${org(type, id)}/plans`, { schema: z.array(planSchema) }),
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

export function useSession(id: UUID | undefined) {
  return useQuery({
    queryKey: [...OP, "session", id],
    queryFn: async () => {
      if (!id) throw new Error("Missing session ID.");
      if (isOfflineSyncEnabled() && (!connectivityManager.isBrowserOnline() || id.startsWith("tmp_"))) {
        const local = await readOfflineSessionDetail(id);
        if (local) return local;
      }
      try {
        return await withOfflineQueryCache(
          isOfflineSyncEnabled(),
          "cached_open_play",
          `open_play:detail:${id}`,
          () => api<SessionDetail>(`/open-play/${id}`, { schema: sessionDetailSchema }),
          (err) => err instanceof ApiError && err.kind === "network",
        );
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          const local = await readOfflineSessionDetail(id);
          if (local) return local;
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

export function useUpdateSession(id: UUID) {
  return useOpMutation((input: SessionInput) =>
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
    }) =>
      api<SessionDetail>(`/open-play/${id}/${action}`, { method: "POST", body, schema: sessionDetailSchema }),
  );
}

export type ParticipantAction = "check-in" | "undo-check-in" | "no-show" | "remove";

export function useParticipantAction(sessionId: UUID) {
  return useOpMutation(({ participantId, action }: { participantId: UUID; action: ParticipantAction }) =>
    api<SessionDetail>(`/open-play/${sessionId}/participants/${participantId}/${action}`, {
      method: "POST",
      schema: sessionDetailSchema,
    }),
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

/** Fixed-partner teams for a session, in name order. */
export function useTeams(sessionId: UUID | undefined) {
  return useQuery({
    queryKey: [...OP, "teams", sessionId],
    queryFn: () => api<OpenPlayTeam[]>(`/open-play/${sessionId}/teams`, { schema: z.array(teamSchema) }),
    enabled: !!sessionId,
  });
}

/** Registers a fixed partnership from two registered participants. */
export function useCreateTeam(sessionId: UUID) {
  return useOpMutation((input: { participant_ids: [UUID, UUID]; name?: string; seed?: number }) =>
    api<OpenPlayTeam>(`/open-play/${sessionId}/teams`, { method: "POST", body: input, schema: teamSchema }),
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
    ({ participantId, decision }: { participantId: UUID; decision: "confirm" | "reject" }) =>
      api<SessionDetail>(`/open-play/${sessionId}/participants/${participantId}/payment/${decision}`, {
        method: "POST",
        schema: sessionDetailSchema,
      }),
  );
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

export function useLedger(
  type: OrganizerType,
  id: UUID,
  filters: { from: string; to: string; kind?: LedgerKind | "" },
) {
  return useQuery({
    queryKey: [...OP, "ledger", type, id, filters],
    queryFn: () =>
      api<LedgerEntry[]>(`${org(type, id)}/payments`, {
        query: { from: filters.from, to: filters.to, kind: filters.kind || undefined },
        schema: z.array(ledgerEntrySchema),
      }),
  });
}

export function useRevenue(type: OrganizerType, id: UUID, range: { from: string; to: string }) {
  return useQuery({
    queryKey: [...OP, "revenue", type, id, range],
    queryFn: () =>
      api<RevenueReport>(`${org(type, id)}/reports/revenue`, { query: range, schema: revenueSchema }),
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

// ── Dashboard (v2 live console) ──────────────────────────

/** Full dashboard state — single call for the live console, polls every 5 s. */
export function useDashboard(sessionId: UUID, live: boolean) {
  return useQuery<DashboardState>({
    queryKey: [...OP, "dashboard", sessionId],
    queryFn: () =>
      withOfflineQueryCache(
        isOfflineSyncEnabled(),
        "cached_open_play",
        `open_play:dashboard:${sessionId}`,
        () => api<DashboardState>(`/open-play/${sessionId}/dashboard`),
        (err) => err instanceof ApiError && err.kind === "network",
      ),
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
    queryFn: () =>
      api<LeaderboardResponse>(`/open-play/${sessionId}/leaderboard${suffix ? `?${suffix}` : ""}`),
    enabled,
    staleTime: 0,
    // Keep the old page on screen while the next one loads.
    placeholderData: (previous) => previous,
  });
}

/** Trigger the matchmaking engine — returns generated matchups. */
export function useMatchmake(sessionId: UUID) {
  return useOpMutation(() =>
    api<{ matches: UpNextMatch[]; count: number }>(`/open-play/${sessionId}/matchmake`, {
      method: "POST",
    }),
  );
}

/** Manual match creation — the organizer picks the players and an optional court. */
export function useCreateManualMatch(sessionId: UUID) {
  return useOpMutation((input: { court_id: string | null; participant_ids: string[] }) =>
    api<{ match_id: string; team_a: unknown[]; team_b: unknown[]; court_id: string | null }>(
      `/open-play/${sessionId}/manual-match`,
      { method: "POST", body: input },
    ),
  );
}

/** Session lifecycle controls: start, pause, resume, complete. */
export function useSessionControl(sessionId: UUID) {
  return useOpMutation(async (action: "start" | "pause" | "resume" | "complete") => {
    try {
      return await api<{ status: string; queued_players?: number; planned_matches?: number }>(
        `/open-play/${sessionId}/${action}`,
        { method: "POST" },
      );
    } catch (err) {
      if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
        const cachedUser = await offlineManager.getCachedAuthenticatedUser<{ id: string }>();
        if (cachedUser?.id) {
          const statusMap = {
            start: "in_progress",
            pause: "paused",
            resume: "in_progress",
            complete: "completed",
          } as const;
          await queueOrganizerSessionUpdate({
            userId: cachedUser.id,
            sessionId,
            status: statusMap[action],
          });
          return { status: statusMap[action] };
        }
      }
      throw err;
    }
  });
}

/** Match actions: call, assign-court, start, score, complete, cancel. */
export function useMatchAction(sessionId: UUID) {
  return useOpMutation(
    async ({ matchId, action, ...body }: { matchId: UUID; action: string } & Record<string, unknown>) => {
      try {
        return await api<Record<string, unknown>>(`/open-play/${sessionId}/matches/${matchId}/${action}`, {
          method: "POST",
          body,
        });
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          const cachedUser = await offlineManager.getCachedAuthenticatedUser<{ id: string }>();
          if (cachedUser?.id) {
            const statusMap: Record<string, "called" | "in_progress" | "completed" | "cancelled" | undefined> = {
              call: "called",
              start: "in_progress",
              complete: "completed",
              cancel: "cancelled",
            };
            await queueOrganizerOpenPlayMatchAction({
              userId: cachedUser.id,
              sessionId,
              matchId,
              courtId: typeof body.court_id === "string" || typeof body.court_id === "number" ? body.court_id : undefined,
              status: statusMap[action],
              score: typeof body.score === "string" ? body.score : undefined,
              winnerSide: body.winner_side === 0 || body.winner_side === 1 ? body.winner_side : undefined,
            });
            return { queued: true, offline: true, match_id: matchId, action };
          }
        }
        throw err;
      }
    },
  );
}

/** Participant controls via the new endpoints: rest, return, withdraw, check-in. */
export function useParticipantControl(sessionId: UUID) {
  return useOpMutation(async ({ participantId, action }: { participantId: UUID; action: string }) => {
    try {
      return await api<Record<string, unknown>>(
        `/open-play/${sessionId}/participants/${participantId}/${action}`,
        { method: "POST" },
      );
    } catch (err) {
      if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
        const cachedUser = await offlineManager.getCachedAuthenticatedUser<{ id: string }>();
        if (cachedUser?.id) {
          await queueOrganizerParticipantAction({
            userId: cachedUser.id,
            sessionId,
            participantId,
            checkInStatus: action === "check-in" ? "checked_in" : undefined,
            queueState: action === "rest" ? "resting" : action === "return" ? "waiting" : undefined,
            status: action === "withdraw" ? "withdrawn" : undefined,
          });
          return { queued: true, offline: true, participant_id: participantId, action };
        }
      }
      throw err;
    }
  });
}

/** Public live board — no auth, polls every 6 s. Private boards need the share token. */
export function usePublicLiveBoard(slug: string, live: boolean, token?: string | null) {
  return useQuery<PublicLiveBoard>({
    queryKey: ["public", "open-play", slug, token ?? null],
    queryFn: () =>
      api<PublicLiveBoard>(
        `/public/open-play/${slug}/live${token ? `?token=${encodeURIComponent(token)}` : ""}`,
      ),
    staleTime: 0,
    refetchInterval: live ? 6_000 : false,
  });
}

/** Search registered users eligible to be assigned as Live Scorer (player/owner/staff/organizer/admin). */
export function useEligibleScorers(sessionId: UUID, search: string, enabled = true) {
  return useQuery({
    queryKey: [...OP, "eligible-scorers", sessionId, search],
    queryFn: () =>
      api<Array<{ id: string; name: string; role_label: string; avatar_url?: string | null }>>(
        `/open-play/${sessionId}/eligible-scorers`,
        { query: { search: search.trim() || undefined } },
      ),
    enabled: enabled && !!sessionId,
    staleTime: 30_000,
  });
}

/** Assign court-level default scoring mode (manual tag or live_scorer registered user). */
export function useAssignCourtScorer(sessionId: UUID) {
  return useOpMutation(
    ({
      courtId,
      scoring_mode,
      scorer_user_id,
      scorer_tag,
    }: {
      courtId: UUID;
      scoring_mode: "manual" | "live_scorer";
      scorer_user_id?: string | null;
      scorer_tag?: string | null;
    }) =>
      api<Record<string, unknown>>(`/open-play/${sessionId}/courts/${courtId}/scorer`, {
        method: "PATCH",
        body: {
          scoring_mode,
          scorer_user_id: scorer_user_id ? Number(scorer_user_id) : null,
          scorer_tag: scorer_tag ?? null,
        },
      }),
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
    queryFn: () => api<CourtLiveMatchInfo>(`/open-play/${sessionId}/courts/${courtId}/live-match`),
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

export function useQualifyingStatus(sessionId: UUID | undefined, enabled = true) {
  return useQuery<{ status: QualifyingStatusSummary; standings: Array<Record<string, unknown>> }>({
    queryKey: [...OP, "qualifying", sessionId],
    queryFn: () => api(`/open-play/${sessionId}/qualifying-status`),
    enabled: enabled && !!sessionId,
    staleTime: 5_000,
  });
}

export function useFreezeQualifying(sessionId: UUID) {
  return useOpMutation((payload?: { qualify_count?: number; force?: boolean }) =>
    api<Record<string, unknown>>(`/open-play/${sessionId}/freeze-qualifying`, {
      method: "POST",
      body: payload ?? {},
    }),
  );
}

export function useGeneratePlayoffTeams(sessionId: UUID) {
  return useOpMutation((payload?: { pairing_strategy?: PlayoffPairingStrategy; qualify_count?: number }) =>
    api<Record<string, unknown>>(`/open-play/${sessionId}/playoffs/teams`, {
      method: "POST",
      body: payload ?? {},
    }),
  );
}

export function useGeneratePlayoffBracket(sessionId: UUID) {
  return useOpMutation((payload?: { pairing_strategy?: PlayoffPairingStrategy; qualify_count?: number }) =>
    api<PlayoffBracketPayload>(`/open-play/${sessionId}/playoffs/bracket`, {
      method: "POST",
      body: payload ?? {},
    }),
  );
}

export function usePlayoffBracket(sessionId: UUID | undefined, live = false) {
  return useQuery<PlayoffBracketPayload>({
    queryKey: [...OP, "playoffs", "bracket", sessionId],
    queryFn: () => api<PlayoffBracketPayload>(`/open-play/${sessionId}/playoffs/bracket`),
    enabled: !!sessionId,
    staleTime: 0,
    refetchInterval: live ? 6_000 : false,
  });
}
