// Clubs, members and open play (Phase 4, see PHASE4_CLUBS_OPEN_PLAY.md).
// "Organizer" is either a venue club (the blueprint's tenant, with courts)
// or a community club (a player group that plays at venues).

import type {
  AvatarFrame,
  AvatarStyle,
  ClubPaymentMethod,
  Currency,
  ISODateTime,
  Money,
  PaymentMethod,
  PersonRef,
  PersonWithAvatar,
  UUID,
  WalletAccount,
} from "./types";
export type { WalletAccount } from "./types";

export type OrganizerType = "venue" | "community";
/** Who a session or tournament runs under. "personal": an organizer with no club. */
export type HostType = OrganizerType | "personal";

export interface OrganizerRef {
  type: HostType;
  id: UUID;
  slug: string;
  name: string;
  logo_url: string | null;
}

export type SkillLevel = "all" | "beginner" | "novice" | "intermediate" | "advanced" | "pro";

export type SessionType =
  "open_play" | "beginner" | "intermediate" | "advanced" | "competitive" | "social" | "tournament";

// ── Directory ─────────────────────────────────────────────

export type CommunityStatus = "pending_review" | "active" | "suspended" | "rejected";
export type CommunityRole = "owner" | "admin" | "member";

/** One card in the club directory: a community or a venue. */
export interface ClubListing {
  type: OrganizerType;
  id: UUID;
  slug: string;
  name: string;
  tagline: string;
  city: string;
  province: string;
  logo_url: string | null;
  cover_url: string | null;
  status: CommunityStatus;
  member_count: number;
  /** Venues only. */
  court_count: number | null;
  upcoming_session_count: number;
  live_session_count: number;
  /** Communities: where they usually play. */
  home_venue: { id: UUID; slug: string; name: string } | null;
  /** Venues: whether community clubs and players can host open play on their courts. */
  accepts_community_sessions: boolean | null;
}

export interface MyClubStanding {
  membership: MemberSummary | null;
  /** Community role, or "staff" when the person works at the venue. */
  role: CommunityRole | "staff" | null;
  can_manage: boolean;
}

export interface ClubProfile extends ClubListing {
  description: string;
  rules: string;
  contact_email: string;
  contact_phone: string;
  join_policy: "open" | "approval";
  cancellation_hours: number;
  created_at: ISODateTime;
  plans: MembershipPlan[];
  /** Clubs only: the agreement members sign when they join. Empty for venues. */
  waiver: string;
  /** Clubs only: how members can pay for a paid plan. */
  payment_options: ClubPaymentOptions;
  /** Clubs only: read-only organizer summary visible to active club members and club admins. */
  organizer?:
    | (PersonWithAvatar & {
        contact_email: string;
        contact_phone: string;
      })
    | null;
  me: MyClubStanding;
  stats: { sessions_held: number; players_hosted: number; games_played: number };
  /** Venues: the courts players can see, with their first photo when uploaded. */
  courts: Array<{
    id: UUID;
    name: string;
    indoor_outdoor: "indoor" | "outdoor";
    image_url?: string | null;
  }>;
}

/** A club the signed-in player belongs to, or asked to join. */
export interface MyClub {
  club: ClubListing;
  membership: MemberSummary;
  /** Owner or admin of the club, even while it is still waiting for review. */
  can_manage: boolean;
  /** Owner or admin of an active community club: can host sessions for it. */
  can_host: boolean;
}

// ── Membership ────────────────────────────────────────────

export interface MembershipPlan {
  id: UUID;
  organizer_type: OrganizerType;
  organizer_id: UUID;
  name: string;
  description: string;
  price: Money;
  currency: Currency;
  /** null means it never expires. */
  duration_days: number | null;
  /** Discount members get on session fees, 0–100. */
  session_discount_percent: number;
  /** What the plan includes, and what it doesn't (shown crossed out to compare plans). */
  perks: PlanPerk[];
  /** At most one plan per club is marked as recommended. */
  recommended: boolean;
  is_active: boolean;
}

export interface PlanPerk {
  text: string;
  included: boolean;
}

// ── Joining a club ────────────────────────────────────────

export type Gender = "female" | "male" | "other" | "prefer_not_to_say";
export type DominantHand = "right" | "left" | "both";
export type PlayFocus = "social" | "fitness" | "competitive" | "learning";
export type JoinPlayTime = "morning" | "midday" | "evening" | "weekends";

/** Typed or drawn: both are accepted. A drawn one is a PNG data URL until file storage exists. */
export type MemberSignature = { kind: "drawn"; image: string } | { kind: "typed"; name: string };

/** What a player fills in to join a club. Every field is required. */
export interface JoinApplication {
  full_name: string;
  email: string;
  phone: string;
  /** YYYY-MM-DD */
  birth_date: string;
  gender: Gender;
  emergency_contact_name: string;
  emergency_contact_phone: string;
  skill_level: SkillLevel;
  dominant_hand: DominantHand;
  play_focus: PlayFocus;
  preferred_times: JoinPlayTime[];
  signature: MemberSignature;
  /** When they agreed to the club's waiver. */
  waiver_accepted_at: ISODateTime;
}

export type MembershipPayMethod = "in_person" | "gcash" | "maya";

export interface ClubPaymentOptions {
  /** Pay a club admin in person, recorded by them. */
  in_person: boolean;
  gcash: WalletAccount | null;
  maya: WalletAccount | null;
  /** Extra notes, for example "Send the exact amount." */
  instructions: string;
}

/**
 * Payment for a paid plan. A receipt upload never marks it paid by itself:
 * a club admin checks it and confirms, or turns it down with a reason.
 */
export interface MemberPayment {
  method: MembershipPayMethod;
  status: "awaiting_receipt" | "in_review" | "rejected" | "pay_in_person" | "confirmed";
  amount: Money;
  receipt_url: string | null;
  reference_number: string | null;
  submitted_at: ISODateTime | null;
  rejection_reason: string | null;
}

export interface JoinClubInput {
  plan_id: UUID | null;
  /** Clubs only. */
  application?: Omit<JoinApplication, "waiver_accepted_at"> & { accept_waiver: boolean };
  /** Needed when the plan isn't free. */
  payment_method?: MembershipPayMethod;
}

export interface MembershipReceiptInput {
  receipt: string;
  reference_number?: string;
  /** The text the player's phone read off the screenshot; the server validates it. */
  receipt_text?: string;
}

export type MemberStatus = "pending" | "active" | "expired" | "suspended" | "rejected";

export interface MemberSummary {
  id: UUID;
  status: MemberStatus;
  role: CommunityRole;
  plan: { id: UUID; name: string } | null;
  starts_at: ISODateTime | null;
  expires_at: ISODateTime | null;
  /** Paid plans joined through the app. null for free plans and older memberships. */
  payment: MemberPayment | null;
}

export interface ClubMember extends MemberSummary {
  organizer_type: OrganizerType;
  organizer_id: UUID;
  player: {
    id: UUID;
    name: string;
    home_city: string | null;
    skill_level: SkillLevel;
    avatar_url?: string | null;
    avatar_style?: AvatarStyle | null;
    avatar_frame?: AvatarFrame | null;
    is_organizer?: boolean;
  };
  requested_at: ISODateTime;
  dues: { amount_due: Money; amount_paid: Money; status: "not_required" | "unpaid" | "paid" };
  sessions_attended: number;
  /** What they filled in when joining. Admins only. */
  application: JoinApplication | null;
}

export interface MemberEvent {
  id: UUID;
  event_type:
    | "requested"
    | "approved"
    | "rejected"
    | "suspended"
    | "reactivated"
    | "renewed"
    | "expired"
    | "role_changed"
    | "dues_paid"
    | "payment_submitted"
    | "payment_confirmed"
    | "payment_rejected";
  actor: PersonRef;
  reason: string | null;
  occurred_at: ISODateTime;
}

export interface ClubMemberDetail extends ClubMember {
  history: MemberEvent[];
}

// ── Open play ─────────────────────────────────────────────

export type SessionStatus =
  "pending_approval" | "published" | "live" | "completed" | "cancelled" | "rejected";

/** v2 rotation setup: one-on-one courts, or the classic doubles game. */
export type PlayMode = "singles" | "doubles";

/** How partners are decided: re-picked every round, or fixed pairs signed up together. */
export type TeamMode = "ad_hoc" | "fixed_partners";

/**
 * Where a v2 session sits between creation and the first serve. Sessions that
 * predate v2 (or already moved past these stages) report null.
 */
export type LifecycleStage = "draft" | "published" | "registration_open" | "check_in_open" | "ready";

export interface OpenPlaySession {
  id: UUID;
  organizer: OrganizerRef;
  venue: { id: UUID; slug: string; name: string; city: string };
  host: PersonRef;
  title: string;
  description: string;
  session_type: SessionType;
  skill_level: SkillLevel;
  starts_at: ISODateTime;
  ends_at: ISODateTime;
  registration_deadline: ISODateTime;
  courts: Array<{ id: UUID; name: string }>;
  capacity: number;
  registered_count: number;
  waitlist_count: number;
  checked_in_count: number;
  fee: Money;
  member_fee: Money;
  currency: Currency;
  members_only: boolean;
  status: SessionStatus;
  /** Set when the venue turned the session down or it was cancelled. */
  status_reason: string | null;
  /** Court rental the venue collects from the host for community sessions. */
  court_fee: Money;
  court_fee_paid: Money;
  my_registration: MyRegistration | null;
  /** True when the signed-in person can run this session (check-in, queue). */
  can_manage: boolean;
  /** Singles or doubles; older sessions leave this unset. */
  play_mode?: PlayMode;
  /** Ad-hoc partners each round, or fixed pairs registered up front. */
  team_mode?: TeamMode;
  /** Where the session sits in the v2 lifecycle; null for sessions outside it. */
  lifecycle_stage?: LifecycleStage | null;
  /** Target number of rounds when the session runs a planned progression. */
  rounds_planned?: number | null;
}

/** A fixed partnership registered before the session starts. */
export interface OpenPlayTeam {
  id: UUID;
  name: string;
  seed: number | null;
  status: string;
  members: Array<{
    participant_id: UUID;
    player: PersonRef;
    status: ParticipantStatus;
  }>;
}

export type ParticipantStatus =
  "registered" | "waitlisted" | "checked_in" | "completed" | "cancelled" | "no_show";

export interface MyRegistration {
  id: UUID;
  status: ParticipantStatus;
  waitlist_position: number | null;
  fee_due: Money;
  fee_status: FeeStatus;
  /** Free cancellation ends here (organizer's cancellation hours before start). */
  cancel_until: ISODateTime;
}

export type FeeStatus = "free" | "unpaid" | "pending" | "paid" | "refunded";

export interface SessionParticipant {
  id: UUID;
  player: { id: UUID; name: string; skill_level: SkillLevel } & Omit<PersonWithAvatar, "id" | "name">;
  status: ParticipantStatus;
  /** In the live queue: waiting, on a court, or sitting out. */
  queue_state: "waiting" | "playing" | "resting" | null;
  waitlist_position: number | null;
  is_member: boolean;
  registered_at: ISODateTime;
  checked_in_at: ISODateTime | null;
  fee_due: Money;
  fee_paid: Money;
  fee_status: FeeStatus;
  /** What the player chose for a pending online payment. */
  payment_method: string | null;
  payment_reference: string | null;
  /** The GCash or Maya screenshot the player sent, until it is confirmed. */
  receipt_url: string | null;
  games_played: number;
}

export interface QueueGame {
  id: UUID;
  court_id: UUID;
  started_at: ISODateTime;
  team_a: PersonRef[];
  team_b: PersonRef[];
  /** The match keeping score for this game, if someone is scoring it, and its called score. */
  match?: { id: UUID; called: string; status: string } | null;
}

export interface QueueState {
  session_id: UUID;
  /** Increments on every change, so screens can tell they're behind. */
  version: number;
  courts: Array<{ court_id: UUID; court_name: string; game: QueueGame | null }>;
  waiting: Array<{
    participant_id: UUID;
    player: PersonWithAvatar;
    position: number;
    games_played: number;
    waiting_since: ISODateTime;
  }>;
  resting: Array<{ participant_id: UUID; player: PersonWithAvatar; games_played: number }>;
  recent_games: Array<QueueGame & { ended_at: ISODateTime; winner: "a" | "b" | null }>;
}

export interface MyScorerAssignment {
  court_id: UUID;
  court_name: string;
  open_play_match_id: UUID | null;
  match_status: string | null;
  game_match_id: UUID | null;
  live_url: string;
}

export interface SessionDetail extends OpenPlaySession {
  /** Channels the host accepts for the fee; the venue's list while they have none. */
  payment_channels: ClubPaymentMethod[];
  /** Full list with fees. Only for people who run the session; empty for everyone else. */
  participants: SessionParticipant[];
  /** Who's coming, as players see it: names and status only. */
  roster: Array<{
    player: PersonWithAvatar;
    status: "registered" | "checked_in" | "waitlisted";
    waitlist_position: number | null;
  }>;
  /** Organizer's rule, shown before players register. */
  cancellation_hours: number;
  /** Courts/matches in this session where the signed-in user is assigned as Live Scorer / umpire. */
  my_scorer_assignments?: MyScorerAssignment[];
}

// ── Payments ledger ───────────────────────────────────────

export type LedgerKind = "court_booking" | "session_fee" | "membership_dues" | "court_fee";

export interface LedgerEntry {
  id: UUID;
  kind: LedgerKind;
  description: string;
  payer: string;
  amount: Money;
  refunded: Money;
  currency: Currency;
  method: PaymentMethod;
  reference_number: string | null;
  received_by: PersonRef;
  received_at: ISODateTime;
}

export interface RevenueReport {
  from: string;
  to: string;
  currency: Currency;
  total: Money;
  refunds: Money;
  by_kind: Array<{ kind: LedgerKind; amount: Money; count: number }>;
  by_method: Array<{ method: PaymentMethod; amount: Money }>;
}

/** A GCash or Maya receipt still waiting for the organizer's decision. */
export interface PaymentReview {
  kind: "session" | "tournament";
  event_id: UUID;
  /** Set for tournaments, which the organizer area addresses by slug. */
  event_slug: string | null;
  event_title: string;
  event_starts_at: ISODateTime | null;
  /** The payer, or both names for a doubles entry. */
  player_name: string;
  amount: Money;
  method: string;
  reference: string | null;
  submitted_at: ISODateTime;
}

// ── Inputs ────────────────────────────────────────────────

export interface SessionInput {
  organizer_type: HostType;
  organizer_id: UUID;
  venue_id: UUID;
  court_ids: UUID[];
  title: string;
  description: string;
  session_type: SessionType;
  skill_level: SkillLevel;
  starts_at: ISODateTime;
  ends_at: ISODateTime;
  registration_deadline: ISODateTime;
  capacity: number;
  fee: Money;
  member_fee: Money;
  members_only: boolean;
  /** Singles or doubles; the backend defaults to doubles. */
  play_mode?: PlayMode;
  /** Ad-hoc partners or fixed pairs; the backend defaults to ad_hoc. */
  team_mode?: TeamMode;
  /** Automation mode for matchmaking & court assignment. */
  automation_mode?: AutomationMode;
  /** Matchmaking strategy. */
  match_format?: MatchmakingFormat;
  min_qualifying_games?: number | null;
  max_qualifying_games?: number | null;
  max_consecutive_games?: number | null;
  min_rest_minutes?: number | null;
  playoff_config?: PlayoffConfig | null;
}

export type AutomationMode = "manual" | "semi_auto" | "full_auto";

export type CompetitionStage =
  | "qualifying"
  | "qualifying_paused"
  | "playoff_pending"
  | "playoffs"
  | "completed";

export type MatchmakingFormat =
  | "fair_queue"
  | "fifo"
  | "random_fair"
  | "winners_stay"
  | "winners_vs_winners"
  | "king_of_court"
  | "round_robin"
  | "skill_based";

export type PlayoffFormat = "single_elimination" | "double_elimination" | "championship_only";

export type PlayoffPairingStrategy = "balanced_seed" | "ranked" | "random" | "skill_balanced";

export interface PlayoffConfig {
  enabled: boolean;
  auto_generate?: boolean;
  qualify_mode?: "all_checked_in" | "top_n";
  qualify_count?: number | null;
  pairing_strategy?: PlayoffPairingStrategy;
  format?: PlayoffFormat;
  third_place_match?: boolean;
  grand_final_reset?: boolean;
  tiebreakers?: Array<"wins" | "win_pct" | "point_diff" | "points_for">;
}

export interface MatchRecommendation {
  id: string;
  match_number: number;
  court_id: string | null;
  court_name: string | null;
  team_a: PersonWithAvatar[];
  team_b: PersonWithAvatar[];
  proposed_at: ISODateTime | null;
}

export interface QualifyingStatusSummary {
  competition_stage: CompetitionStage;
  playoffs_enabled: boolean;
  qualify_mode?: "all_checked_in" | "top_n";
  qualify_count: number;
  target_games_per_player: number | null;
  active_participants_count: number;
  completed_qualifying_matches: number;
  active_qualifying_matches: number;
  proposed_matches: number;
  players_at_target: number;
  is_qualifying_complete: boolean;
  can_freeze: boolean;
  has_frozen_snapshot: boolean;
  latest_snapshot: {
    id: string;
    qualify_count: number;
    pairing_strategy: string;
    tiebreaker_policy: string[];
    qualified_ids: number[];
    frozen_at: ISODateTime | null;
  } | null;
}

export interface PlayoffTeamInfo {
  id: string;
  name: string;
  seed: number;
  eliminated?: boolean;
  members: Array<{
    participant_id: string;
    user_id: string;
    name: string;
  }>;
}

export interface PlayoffBracketMatch {
  id: string;
  match_number: number;
  bracket_side: "winners" | "losers" | "grand_final" | "grand_final_reset" | "third_place";
  round_number: number;
  round_name: string;
  slot_index: number;
  status: string;
  is_bye: boolean;
  court_id: string | null;
  court_name: string | null;
  game_match_id: string | null;
  team_a_playoff_id: string | null;
  team_b_playoff_id: string | null;
  team_a_info: PlayoffTeamInfo | null;
  team_b_info: PlayoffTeamInfo | null;
  score: string | null;
  winner_side: number | null;
  winner_next_match_id: string | null;
  loser_next_match_id: string | null;
}

export interface PlayoffBracketRound {
  round_number: number;
  round_name: string;
  matches: PlayoffBracketMatch[];
}

export interface PlayoffBracketPayload {
  competition_stage: CompetitionStage;
  format: PlayoffFormat;
  teams: PlayoffTeamInfo[];
  winners_rounds: PlayoffBracketRound[];
  losers_rounds: PlayoffBracketRound[];
  grand_final: PlayoffBracketMatch | null;
  grand_final_reset: PlayoffBracketMatch | null;
  third_place: PlayoffBracketMatch | null;
  podium: {
    first: PlayoffTeamInfo | null;
    second: PlayoffTeamInfo | null;
    third: PlayoffTeamInfo | null;
  };
}

export interface FeasibilityReport {
  valid: boolean;
  errors: string[];
  warnings: string[];
  estimates: {
    players_per_match: number;
    estimated_qualifying_matches: number;
    estimated_minutes_needed: number;
    session_duration_minutes: number | null;
  };
}

export interface CommunityInput {
  name: string;
  tagline: string;
  description: string;
  city: string;
  province: string;
  home_venue_id: UUID | null;
  contact_email: string;
  contact_phone: string;
  rules: string;
  join_policy: "open" | "approval";
  cancellation_hours: number;
  logo_url: string | null;
  cover_url: string | null;
  waiver: string;
  payment_options: ClubPaymentOptions;
}

export interface PlanInput {
  name: string;
  description: string;
  price: Money;
  duration_days: number | null;
  session_discount_percent: number;
  perks: PlanPerk[];
  recommended: boolean;
  is_active: boolean;
}

export interface FeeRefundInput {
  amount: Money;
  reason: string;
}

export interface FeePaymentInput {
  amount: Money;
  method: PaymentMethod;
  reference_number?: string;
}

// ── Dashboard (v2 live console) ──────────────────────────

/** GET /open-play/{session}/dashboard response */
export interface DashboardState {
  session: DashboardSession;
  courts: DashboardCourt[];
  up_next: UpNextMatch[];
  recommendations?: MatchRecommendation[];
  qualifying?: QualifyingStatusSummary;
  queue: DashboardQueue;
  standings: StandingsEntry[];
  recent_matches: RecentMatch[];
  timer: SessionTimer;
}

export interface DashboardSession {
  id: string;
  title: string;
  status: string;
  status_label: string;
  automation_mode?: AutomationMode;
  automation_mode_label?: string;
  automation_paused?: boolean;
  competition_stage?: CompetitionStage;
  competition_stage_label?: string;
  min_qualifying_games?: number | null;
  max_qualifying_games?: number | null;
  max_consecutive_games?: number | null;
  min_rest_minutes?: number | null;
  playoff_config?: PlayoffConfig | null;
  play_mode: PlayMode;
  players_per_match?: number;
  match_format: string;
  rotation_strategy_label?: string;
  starts_at: ISODateTime;
  ends_at: ISODateTime;
  participant_count: number;
  max_participants: number;
  queue_version: number;
}

export type ScoringMode = "manual" | "live_scorer";

export interface ScorerRef {
  id: string;
  name: string;
  role_label?: string | null;
}

export interface EligibleScorer {
  id: string;
  name: string;
  role_label: string;
  avatar_url?: string | null;
}

export interface DashboardCourt {
  court_id: string;
  court_name: string;
  status: "available" | "reserved" | "assigned" | "in_play" | "transitioning" | "maintenance";
  scoring_mode?: ScoringMode;
  scorer_tag?: string | null;
  scorer?: ScorerRef | null;
  current_match: CourtMatch | null;
}

export interface CourtMatch {
  id: string;
  /** Scoring match (GameMatch) id; set once the match has started. */
  game_match_id?: string | null;
  scoring_mode?: ScoringMode;
  scorer_tag?: string | null;
  scorer?: ScorerRef | null;
  team_a: PersonWithAvatar[];
  team_b: PersonWithAvatar[];
  score: string | null;
  winner_side?: number | null;
  status: string;
  started_at: ISODateTime | null;
  duration_minutes: number | null;
  live_state?: Record<string, unknown> | null;
}

export interface UpNextMatch {
  id: string;
  match_number?: number | null;
  stage?: string;
  bracket_side?: string | null;
  round_name?: string | null;
  team_a: PersonWithAvatar[];
  team_b: PersonWithAvatar[];
  status: string;
  court_id: string | null;
  created_at: ISODateTime;
}

export interface DashboardQueue {
  total_waiting: number;
  avg_wait_minutes: number;
  longest_wait_minutes?: number;
  participants: QueueParticipant[];
}

export interface QueueParticipant {
  participant_id: string;
  player: PersonWithAvatar;
  position: number;
  state?: string;
  state_label?: string;
  games_played: number;
  fairness_score: number;
  waiting_since: ISODateTime;
  waiting_minutes?: number;
  last_played_at?: ISODateTime | null;
  consecutive_sits?: number;
  unique_partners_count?: number;
  unique_opponents_count?: number;
  match_id?: string | null;
  match_status?: string | null;
  court_id?: string | null;
}

export interface StandingsEntry {
  participant_id: string;
  player: PersonWithAvatar;
  games: number;
  wins: number;
  losses: number;
  win_pct: number;
  /** 1 is the leader. Set by the backend leaderboard. */
  rank?: number;
  /** Win points plus loss points, from the session's scoring rule. */
  points?: number;
  /** Own points minus opponent points over completed matches. */
  point_diff?: number;
  /** waiting | playing | resting | active | completed | withdrawn */
  status?: string;
  status_label?: string;
  /** null when the session has no playoff slots configured. */
  qualified?: boolean | null;
  eliminated?: boolean | null;
}

export type LeaderboardFilter =
  "all" | "winners" | "losses" | "playing" | "waiting" | "qualified" | "eliminated" | "withdrawn";

export type LeaderboardSort = "rank" | "points" | "wins" | "losses" | "win_pct" | "games" | "name";

/** GET /open-play/{session}/leaderboard response */
export interface LeaderboardResponse {
  session_id: string;
  entries: StandingsEntry[];
  meta: {
    total: number;
    page: number;
    per_page: number;
    last_page: number;
    filter: LeaderboardFilter;
    search: string;
    sort: LeaderboardSort;
    direction: "asc" | "desc";
    counts: Record<LeaderboardFilter, number>;
    leader: { participant_id: string; name: string } | null;
    config: {
      win_points: number;
      loss_points: number;
      playoff_slots: number | null;
      tie_breakers: string[];
    };
  };
}

export interface RecentMatch {
  id: string;
  team_a: PersonWithAvatar[];
  team_b: PersonWithAvatar[];
  score: string | null;
  winner_side: number | null;
  ended_at: ISODateTime;
}

export interface SessionTimer {
  elapsed_minutes: number | null;
  remaining_minutes: number | null;
}

/** GET /public/open-play/{slug}/live response */
export interface PublicLiveBoard {
  session: {
    title: string;
    status: string;
    status_label: string;
    play_mode: PlayMode;
    starts_at: ISODateTime;
    ends_at: ISODateTime;
    participant_count: number;
    is_live: boolean;
  };
  courts: Array<{
    court_name: string;
    status: string;
    current_match: {
      team_a: string[];
      team_b: string[];
      score: string | null;
      status: string;
      started_at: ISODateTime | null;
      live_score?: unknown;
      serving?: unknown;
    } | null;
  }>;
  up_next: Array<{ team_a: string[]; team_b: string[]; status: string }>;
  queue: { count: number; names: string[] } | null;
  standings: Array<{ name: string; games: number; wins: number }>;
  recent_results: Array<{
    team_a: string[];
    team_b: string[];
    score: string | null;
    winner_side: number | null;
  }>;
}
