import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "./client";
import type {
  ClubListing,
  ClubMember,
  ClubMemberDetail,
  ClubProfile,
  CommunityInput,
  DashboardState,
  FeePaymentInput,
  FeeRefundInput,
  JoinClubInput,
  LedgerEntry,
  LedgerKind,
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
  PublicLiveBoard,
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
    queryFn: () =>
      api<ClubListing[]>("/discovery/clubs", {
        query: { search: filters.search, city: filters.city, type: filters.type || undefined },
        schema: z.array(clubListingSchema),
      }),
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
    queryFn: () =>
      api<OpenPlaySession[]>("/open-play", {
        query: {
          scope: filters.scope,
          level: filters.level || undefined,
          search: filters.search || undefined,
        },
        schema: sessions,
      }),
    refetchInterval: 30_000,
  });
}

/** Sessions an organizer runs, or (for a venue) every session on its courts. */
export function useOrganizerSessions(type: OrganizerType, id: UUID, when: "upcoming" | "past" | "pending") {
  return useQuery({
    queryKey: [...OP, "org-sessions", type, id, when],
    queryFn: () => api<OpenPlaySession[]>(`${org(type, id)}/sessions`, { query: { when }, schema: sessions }),
    refetchInterval: 30_000,
  });
}

export function useSession(id: UUID | undefined) {
  return useQuery({
    queryKey: [...OP, "session", id],
    queryFn: () => api<SessionDetail>(`/open-play/${id}`, { schema: sessionDetailSchema }),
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
  return useOpMutation((input: SessionInput) =>
    api<OpenPlaySession>("/open-play", { method: "POST", body: input, schema: sessionSchema }),
  );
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
    queryFn: () =>
      api<CourtOption[]>(`/venues/${venueId}/court-options`, {
        query: { starts_at: startsAt, ends_at: endsAt, exclude_session: excludeSession },
        schema: courtOptions,
      }),
    enabled: !!venueId && !!startsAt && !!endsAt && startsAt < endsAt,
    staleTime: 0,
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
    queryFn: () => api<VenueHours>(`/venues/${venueId}/hours`, { query: { date }, schema: venueHours }),
    enabled: !!venueId && !!date,
    staleTime: 5 * 60_000,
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

/** Find a player by name, to add them to a session. */
export function usePlayerDirectory(search: string) {
  return useQuery({
    queryKey: [...OP, "players", search],
    queryFn: () =>
      api<z.infer<typeof playerResults>>("/players", { query: { search }, schema: playerResults }),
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
      api<MyClub[]>("/player/clubs", {
        schema: z.array(myClubSchema) as z.ZodType<MyClub[]>,
      }),
    enabled,
  });
}

/** Clubs the signed-in organizer owns or administers (`GET /organizer/clubs`). */
export function useOrganizerClubs(enabled = true) {
  return useQuery({
    queryKey: [...OP, "organizer-clubs"],
    queryFn: () =>
      api<MyClub[]>("/organizer/clubs", {
        schema: z.array(myClubSchema) as z.ZodType<MyClub[]>,
      }),
    enabled,
  });
}

// ── Dashboard (v2 live console) ──────────────────────────

/** Full dashboard state — single call for the live console, polls every 5 s. */
export function useDashboard(sessionId: UUID, live: boolean) {
  return useQuery<DashboardState>({
    queryKey: [...OP, "dashboard", sessionId],
    queryFn: () => api<DashboardState>(`/open-play/${sessionId}/dashboard`),
    staleTime: 0,
    refetchInterval: live ? 3_000 : false,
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
  return useOpMutation(
    (input: { court_id: string | null; participant_ids: string[] }) =>
      api<{ match_id: string; team_a: unknown[]; team_b: unknown[]; court_id: string | null }>(
        `/open-play/${sessionId}/manual-match`,
        { method: "POST", body: input },
      ),
  );
}

/** Session lifecycle controls: start, pause, resume, complete. */
export function useSessionControl(sessionId: UUID) {
  return useOpMutation((action: "start" | "pause" | "resume" | "complete") =>
    api<{ status: string; queued_players?: number; planned_matches?: number }>(
      `/open-play/${sessionId}/${action}`,
      { method: "POST" },
    ),
  );
}

/** Match actions: call, assign-court, start, score, complete, cancel. */
export function useMatchAction(sessionId: UUID) {
  return useOpMutation(
    ({ matchId, action, ...body }: { matchId: UUID; action: string } & Record<string, unknown>) =>
      api<Record<string, unknown>>(`/open-play/${sessionId}/matches/${matchId}/${action}`, {
        method: "POST",
        body,
      }),
  );
}

/** Participant controls via the new endpoints: rest, return, withdraw. */
export function useParticipantControl(sessionId: UUID) {
  return useOpMutation(({ participantId, action }: { participantId: UUID; action: string }) =>
    api<Record<string, unknown>>(
      `/open-play/${sessionId}/participants/${participantId}/${action}`,
      { method: "POST" },
    ),
  );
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
