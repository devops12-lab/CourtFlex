// Clubs, members and open play (Phase 4, see PHASE4_CLUBS_OPEN_PLAY.md).
// "Organizer" is either a venue club (the blueprint's tenant, with courts)
// or a community club (a player group that plays at venues).

import type { DashboardSchedule } from "./schedule";
import type { MatchFormat } from "./scoring";
import type {
  AvatarFrame,
  AvatarStyle,
  ClubPaymentMethod,
  EventVisibility,
  Currency,
  ISODateTime,
  Money,
  PaymentMethod,
  PersonRef,
  AvatarFields,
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
  /** Derived from the venue's public profile; null fields mean "not configured". */
  venue: {
    id: UUID;
    slug: string;
    name: string;
    city: string;
    address?: string | null;
    barangay?: string | null;
    province?: string | null;
    country?: string | null;
    latitude?: number | null;
    longitude?: number | null;
    /** Google Maps search URL for the venue — coordinates preferred over address. */
    map_url?: string | null;
    /** A place that isn't on CourtFlex: it has no venue page, and its id is empty. */
    external?: boolean;
    /** The host's directions, for an outside place. */
    instructions?: string | null;
  };
  /** Null when no venue has to approve the courts. */
  court_request?: CourtRequest | null;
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
  /** Spots nobody has and nobody is being offered. Missing from older servers. */
  open_spots?: number;
  join_rules?: JoinRules;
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
  /** Confirmed results count toward the players' rankings. Missing from older servers. */
  is_ranked?: boolean;
  /** Whether DUPR is connected, and whether this session's results go there. */
  dupr?: { available: boolean; enabled: boolean };
  /** False for a co-host, who runs the session but can't change its setup. Missing from older servers. */
  can_edit?: boolean;
  /** The viewer can answer this session's request; only true while it waits. */
  can_approve?: boolean;
  cover_url?: string | null;
  co_hosts?: PersonWithAvatar[];
  /** Fewest players the host needs. The session isn't cancelled by itself below it. */
  min_participants?: number | null;
  /** Where the session sits in the v2 lifecycle; null for sessions outside it. */
  lifecycle_stage?: LifecycleStage | null;
  /** Target number of rounds when the session runs a planned progression. */
  rounds_planned?: number | null;
  /** Who can find and open it. Missing from older servers. */
  access?: EventVisibility;
  /** In lists: its skill groups, how matches are made, and a few people who are in. */
  groups?: Array<{ id: UUID; name: string; levels: string[] }>;
  match_format?: string | null;
  faces?: PersonWithAvatar[];
  /** Only when the list was asked for near somewhere. */
  distance_km?: number | null;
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
  /** False when a partner left. Missing from an older server. */
  complete?: boolean;
}

export type ParticipantStatus =
  | "requested"
  | "registered"
  | "waitlisted"
  | "checked_in"
  | "completed"
  | "cancelled"
  | "declined"
  | "no_show";

/** Where someone stands with the host. "approved" has a spot that is theirs once the fee is paid. */
export type RegistrationStatus =
  "requested" | "waitlisted" | "offered" | "approved" | "confirmed" | "declined" | "cancelled";

export type EventPaymentStatus =
  "not_required" | "unpaid" | "pending_verification" | "verified" | "rejected" | "refunded";

export type AttendanceStatus = "not_checked_in" | "checked_in" | "no_show" | "withdrawn";

/** How players get a spot. The host sets it with the session. */
export interface JoinRules {
  /** "manual": the host approves everyone who asks. */
  approval: "automatic" | "manual";
  /** What happens with a freed spot: given to the next player, offered to them, or left to the host. */
  waitlist: "automatic" | "offer" | "manual";
  /** How long an offered spot is held. */
  offer_minutes: number;
  /** Guests without an account each player may bring. */
  guests_per_player: number;
  /** Hours to pay before the spot goes to someone else. Null: no limit. */
  payment_hours: number | null;
  /** Only players whose level fits the session can join. */
  levels_only: boolean;
}

/** What a player sees about their own spot, or their guest's. */
export interface OwnRegistrationDetails {
  registration_status?: RegistrationStatus;
  payment_status?: EventPaymentStatus;
  fee_paid?: Money;
  offer_expires_at?: ISODateTime | null;
  payment_due_at?: ISODateTime | null;
  decision_reason?: string | null;
  payment_rejection_reason?: string | null;
}

export interface MyGuest extends OwnRegistrationDetails {
  id: UUID;
  name: string;
  status: ParticipantStatus;
  waitlist_position: number | null;
  fee_due: Money;
  fee_status: FeeStatus;
}

/** Something to know before starting a session. Only a blocker stops it. */
export interface StartCheck {
  key: string;
  level: "blocker" | "warning";
  message: string;
}

export interface SessionPayment {
  id: UUID;
  participant_id: UUID | null;
  player_name: string;
  paid_by: string | null;
  amount: Money;
  refunded: Money;
  method: string;
  method_label: string;
  reference: string | null;
  status: string;
  rejection_reason: string | null;
  receipt_url: string | null;
  answered_by: string | null;
  at: ISODateTime;
}

export interface SessionPaymentsPage {
  data: SessionPayment[];
  meta: {
    current_page: number;
    last_page: number;
    total: number;
    summary: { collected: Money; refunded: Money; waiting: Money; waiting_count: number };
  };
}

export interface MyRegistration extends OwnRegistrationDetails {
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
  /** Set while the session has skill groups. The host's level for this session wins over the profile's. */
  level?: Exclude<SkillLevel, "all"> | null;
  event_level?: Exclude<SkillLevel, "all"> | null;
  group_id?: UUID | null;
  preferred_group_id?: UUID | null;
  suggested_group_id?: UUID | null;
  is_guest?: boolean;
  /** Who brought the guest. */
  invited_by?: string | null;
  substitute_for?: string | null;
  registration_status?: RegistrationStatus;
  payment_status?: EventPaymentStatus;
  attendance_status?: AttendanceStatus | null;
  declared_level?: string | null;
  /** CourtFlex rating in this session's format. Null until they have results. */
  rating?: number | null;
  dupr_id?: string | null;
  court_name?: string | null;
  requested_at?: ISODateTime | null;
  offer_expires_at?: ISODateTime | null;
  payment_due_at?: ISODateTime | null;
  decision_reason?: string | null;
  payment_method_label?: string | null;
}

/** How players get into groups: placed at once, suggested for the host to confirm, or by hand. */
export type GroupAssignment = "automatic" | "hybrid" | "manual";

/** Players of chosen levels, with their own courts and their own line. */
export interface SkillGroup {
  id: UUID;
  name: string;
  /** Empty means every level. */
  levels: Array<Exclude<SkillLevel, "all">>;
  /** CourtFlex rating, not DUPR. */
  min_rating: number | null;
  max_rating: number | null;
  max_players: number | null;
  /** Null in these follows the session. */
  match_format: MatchmakingFormat | null;
  games_per_player: number | null;
  target_score: number | null;
  win_by: number | null;
  /** Missing from an older server. */
  score_cap?: number | null;
  time_limit_minutes?: number | null;
  playoff_config?: GroupPlayoffConfig | null;
  competition_stage?: CompetitionStage;
  auto_match: boolean;
  rules: string | null;
  courts: Array<{ id: UUID; name: string }>;
  player_count: number;
}

export interface SkillGroupSetup {
  assignment: GroupAssignment;
  allow_mixed: boolean;
  /** Empty: the session runs as one line. */
  groups: SkillGroup[];
  my_group_id: UUID | null;
  /** Groups the signed-in player may ask for when registering. */
  my_options: UUID[];
  /** These fit too, but are full: asking for one means waiting for a spot in it. */
  my_full_options?: UUID[];
}

export interface SkillGroupInput extends Omit<
  SkillGroup,
  "id" | "courts" | "player_count" | "competition_stage"
> {
  id?: UUID;
  court_ids: UUID[];
}

export interface SkillGroupsInput {
  assignment: GroupAssignment;
  allow_mixed: boolean;
  groups: SkillGroupInput[];
}

export interface PlayerGroupInput {
  participantId: UUID;
  group_id?: UUID | null;
  level?: Exclude<SkillLevel, "all"> | null;
  /** Needed when the player doesn't fit the group. */
  reason?: string;
}

/** A group's line on the live board. */
export interface DashboardGroup {
  id: string;
  name: string;
  levels: Array<Exclude<SkillLevel, "all">>;
  format_label: string;
  auto_match: boolean;
  court_ids: string[];
  waiting: number;
  /** For someone joining the line now. Null until a few matches are done. */
  estimated_wait_minutes?: number | null;
  stage?: CompetitionStage;
  /** Null when the group has no playoffs. */
  playoffs?: { name: string; format: PlayoffFormat; qualify_count: number } | null;
  /** Players still needed before this group can play at all. */
  short_by: number;
  alternatives: Array<{ id: string; name: string }>;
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
  /** Hosted by a player without an organizer account: fees are paid in cash. */
  cash_only?: boolean;
  /** Full list with fees. Only for people who run the session; empty for everyone else. */
  participants: SessionParticipant[];
  /** Who's coming, as players see it: names and status only. */
  roster: Array<{
    player: PersonWithAvatar;
    status: "registered" | "checked_in" | "waitlisted";
    waitlist_position: number | null;
    is_guest?: boolean;
  }>;
  /** What joining gives the signed-in player right now. */
  join_as?: "request" | "spot" | "waitlist";
  /** Why their level keeps them out, or null. */
  join_refusal?: string | null;
  my_guests?: MyGuest[];
  /** For who runs the session, until it starts. */
  start_checks?: StartCheck[];
  /** Organizer's rule, shown before players register. */
  cancellation_hours: number;
  /** The public live page, when everyone may watch. */
  live_slug?: string | null;
  /** Running a session doesn't always include its money: a scorer handles neither. */
  can_handle_payments?: boolean;
  can_refund_payments?: boolean;
  /** Courts/matches in this session where the signed-in user is assigned as Live Scorer / umpire. */
  my_scorer_assignments?: MyScorerAssignment[];
  /** Missing from older servers. */
  skill_groups?: SkillGroupSetup;
  /** Matches follow a round-robin schedule. */
  has_schedule?: boolean;
  rules?: string | null;
  cancellation_policy?: string | null;
  /** The other upcoming dates of a repeating session. */
  series?: Array<{ id: UUID; starts_at: ISODateTime; draft: boolean }>;
  /** What the edit form starts from. Null for people who can't edit. */
  setup?: SessionSetup | null;
  /** How it's played, for everyone who can open it. Missing from an older server. */
  game?: {
    match_format: MatchmakingFormat;
    target_score: number;
    win_by: number;
    time_limit_minutes: number | null;
    max_wins: number;
    by_level: boolean;
    /** Each skill group and the names of its courts. */
    levels?: Array<{ name: string; courts: string[] }>;
    /** Null without a bracket. Its players are null when everyone goes through. */
    bracket: { players: number | null; straight?: boolean; games?: number | null } | null;
  };
}

export interface SessionSetup {
  automation_mode: AutomationMode;
  match_format: MatchmakingFormat;
  min_qualifying_games: number | null;
  max_qualifying_games: number | null;
  max_consecutive_games: number | null;
  min_rest_minutes: number;
  playoff_config: PlayoffConfig | null;
  target_score: number;
  win_by: number;
  score_cap?: number | null;
  time_limit_minutes?: number | null;
}

// ── Payments ledger ───────────────────────────────────────

export type LedgerKind = "court_booking" | "session_fee" | "membership_dues" | "court_fee" | "tournament_fee";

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
  /** Receipts still waiting for the host. Not counted as received. */
  pending?: { count: number; amount: Money };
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

/** `external`: a place that isn't on CourtFlex, with courts the host names. */
export type VenueMode = "registered" | "external";

export interface ExternalVenueInput {
  name: string;
  address: string;
  barangay?: string | null;
  city: string;
  province?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  map_url?: string | null;
  instructions?: string | null;
}

/** `id` keeps a court already on the event; without it a new one is added. */
export interface ExternalCourtInput {
  id?: number;
  name: string;
}

/** Where an event is played. Registered venues use `venue_id` and `court_ids`. */
export interface EventPlaceInput {
  venue_mode?: VenueMode;
  venue_id?: UUID;
  court_ids?: UUID[];
  external_venue?: ExternalVenueInput;
  external_courts?: ExternalCourtInput[];
}

/** A venue's answer to an event that wants its courts without a booking. */
export interface CourtRequest {
  status: "pending" | "approved" | "declined";
  reason: string | null;
}

export interface SessionInput extends EventPlaceInput {
  organizer_type: HostType;
  organizer_id: UUID;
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
  /** Who can find and join it; the backend defaults to public. */
  visibility?: EventVisibility;
  /** Singles or doubles; the backend defaults to doubles. */
  play_mode?: PlayMode;
  /** Ad-hoc partners or fixed pairs; the backend defaults to ad_hoc. */
  team_mode?: TeamMode;
  /** Whether confirmed results count toward rankings; the backend defaults to false. */
  is_ranked?: boolean;
  /** Send results to DUPR. Refused while DUPR isn't connected. */
  dupr_enabled?: boolean;
  /** Automation mode for matchmaking & court assignment. */
  automation_mode?: AutomationMode;
  /** Matchmaking strategy. */
  match_format?: MatchmakingFormat;
  min_qualifying_games?: number | null;
  max_qualifying_games?: number | null;
  max_consecutive_games?: number | null;
  min_rest_minutes?: number | null;
  playoff_config?: PlayoffConfig | null;
  rules?: string;
  cancellation_policy?: string;
  min_participants?: number | null;
  target_score?: number;
  win_by?: number;
  score_cap?: number | null;
  time_limit_minutes?: number | null;
  /** New sessions only. A draft is seen only by the people who run it. */
  status?: "draft" | "published";
  co_host_ids?: number[];
  join_rules?: JoinRules;
  group_setup?: FirstGroupsInput | null;
}

/** Groups made with a new session. Courts are places in the session's court list, from 0. */
export interface FirstGroupsInput {
  assignment: GroupAssignment;
  allow_mixed: boolean;
  groups: Array<Omit<SkillGroupInput, "id" | "court_ids"> & { courts: number[] }>;
}

export type AutomationMode = "manual" | "semi_auto" | "full_auto";

export type CompetitionStage =
  "qualifying" | "qualifying_paused" | "playoff_pending" | "playoffs" | "completed";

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
  /** Games first, or everyone who checked in goes straight in. */
  entry?: "stats" | "straight" | null;
  auto_generate?: boolean;
  qualify_mode?: "all_checked_in" | "top_n";
  qualify_count?: number | null;
  pairing_strategy?: PlayoffPairingStrategy;
  format?: PlayoffFormat;
  third_place_match?: boolean;
  grand_final_reset?: boolean;
  tiebreakers?: Array<"wins" | "win_pct" | "point_diff" | "points_for">;
}

export type GroupTieBreaker = "win_pct" | "wins" | "point_diff" | "points_for" | "head_to_head";

/** One skill group's own playoffs. Off until the host turns them on. */
export interface GroupPlayoffConfig {
  enabled: boolean;
  entry?: "stats" | "straight" | null;
  name?: string;
  /** Players, also in doubles. */
  qualify_count?: number | null;
  format?: PlayoffFormat;
  /** Needed in doubles unless partners are fixed. */
  pairing_strategy?: PlayoffPairingStrategy | null;
  third_place_match?: boolean;
  grand_final_reset?: boolean;
  auto_generate?: boolean;
  /** Empty or missing uses the usual order. */
  tiebreakers?: GroupTieBreaker[];
}

/** A row of a skill group's standings: one player, or fixed partners. */
export interface GroupStanding<P = PersonWithAvatar> {
  rank: number;
  name?: string;
  player?: P;
  players?: P[];
  /** Now in another group. The results stay where they were played. */
  has_moved?: boolean;
  games: number;
  wins: number;
  losses: number;
  win_pct: number;
  points_for: number;
  points_against: number;
  point_diff: number;
  /** Null when the group has no playoffs. */
  qualified: boolean | null;
}

export interface GroupBoard<P = PersonWithAvatar> {
  /** Null for fixed teams in a session without groups. */
  group_id: string | null;
  name: string;
  stage: CompetitionStage;
  tie_breakers: GroupTieBreaker[];
  teams: Array<GroupStanding<P>>;
  players: Array<GroupStanding<P>>;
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
  members: Array<
    {
      participant_id: string;
      /** Left out on public pages. */
      user_id?: string;
      name: string;
    } & AvatarFields
  >;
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
  /** Null or missing for a bracket of the whole session. */
  group_id?: string | null;
  name?: string | null;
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
  idempotency_key?: string;
}

export interface FeePaymentInput {
  amount: Money;
  method: PaymentMethod;
  reference_number?: string;
  idempotency_key?: string;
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
  /** Scores that disagree with the recorded result and wait for the host. */
  result_reviews?: ResultReview[];
  timer: SessionTimer;
  /** Empty or missing when the session is one line. */
  groups?: DashboardGroup[];
  /** Round-robin schedules being followed. */
  schedules?: DashboardSchedule[];
  /** Whether a hand-made match may mix groups. */
  allow_mixed?: boolean;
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
  /** Participant ids of registered partners, when teams are fixed. */
  partner_pairs?: string[][] | null;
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

/** Why a court gets no new matches. "maintenance" reads as "Unavailable". */
export type CourtHold = "paused" | "maintenance" | "closed";

export interface DashboardCourt {
  court_id: string;
  court_name: string;
  group_id?: string | null;
  status: "available" | "reserved" | "assigned" | "in_play" | "transitioning" | CourtHold;
  /** Set while a match finishes on a court the host already stopped. */
  hold_status?: CourtHold | null;
  hold_reason?: string | null;
  scoring_mode?: ScoringMode;
  scorer_tag?: string | null;
  scorer?: ScorerRef | null;
  current_match: CourtMatch | null;
}

export interface CourtMatch {
  id: string;
  stage?: string;
  round_number?: number | null;
  round_name?: string | null;
  rules?: MatchFormat;
  /** Null for a match that isn't from one skill group. */
  group_id?: string | null;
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
  group_id?: string | null;
  created_at: ISODateTime;
}

export interface DashboardQueue {
  total_waiting: number;
  avg_wait_minutes: number;
  longest_wait_minutes?: number;
  /** For a session without groups. Null until a few matches are done. */
  estimated_wait_minutes?: number | null;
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
  group_id?: string | null;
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
  group_id?: string | null;
  group_rank?: number | null;
}

export type LeaderboardFilter =
  "all" | "winners" | "losses" | "playing" | "waiting" | "qualified" | "eliminated" | "withdrawn";

export type LeaderboardSort = "rank" | "points" | "wins" | "losses" | "win_pct" | "games" | "name";

/** GET /open-play/{session}/leaderboard response */
export interface LeaderboardResponse {
  session_id: string;
  entries: StandingsEntry[];
  /** Standings per skill group, or of fixed teams. */
  groups?: GroupBoard[];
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
  stage?: string;
  round_name?: string | null;
  under_review?: boolean;
  ended_at: ISODateTime;
}

export interface ResultReview {
  id: string;
  match_id: string;
  team_a: PersonWithAvatar[];
  team_b: PersonWithAvatar[];
  recorded_score: string | null;
  recorded_winner_side: number | null;
  submitted_score: string | null;
  submitted_winner_side: number;
  submitted_by: string;
  submitted_at: ISODateTime | null;
}

export interface SessionTimer {
  elapsed_minutes: number | null;
  remaining_minutes: number | null;
}

/** A player on a public page. Limited profiles keep a first name and no photo. */
export type PublicPlayer = PersonWithAvatar & { profile_open: boolean };

interface PublicTeams {
  team_a: string[];
  team_b: string[];
  players_a: PublicPlayer[];
  players_b: PublicPlayer[];
}

export interface PublicStanding {
  rank: number;
  name: string;
  player: PublicPlayer;
  games: number;
  wins: number;
  losses: number;
  points_for: number;
  points_against: number;
  point_diff: number;
  /** In a playoff place; null when the session has no playoffs. */
  qualified: boolean | null;
}

export type StandingsTieBreaker = "points" | "wins" | "win_pct" | "point_diff" | "points_for";

/** GET /public/open-play/{slug}/live response */
export interface PublicLiveBoard {
  updated_at: ISODateTime;
  session: {
    id: UUID;
    title: string;
    description: string;
    host: { type: HostType; name: string; logo_url: string | null };
    venue: { name: string; city: string };
    court_names: string[];
    status: string;
    status_label: string;
    play_mode: PlayMode;
    starts_at: ISODateTime;
    ends_at: ISODateTime;
    participant_count: number;
    is_live: boolean;
    is_over: boolean;
  };
  courts: Array<{
    court_name: string;
    status: string;
    current_match:
      | (PublicTeams & {
          score: string | null;
          status: string;
          round_name: string | null;
          started_at: ISODateTime | null;
        })
      | null;
  }>;
  up_next: Array<PublicTeams & { round_name: string | null; status: string }>;
  queue: { count: number; names: string[]; players: PublicPlayer[] } | null;
  standings: PublicStanding[];
  standings_rule: { tie_breakers: StandingsTieBreaker[]; playoff_slots: number | null };
  recent_results: Array<
    PublicTeams & {
      score: string | null;
      winner_side: number | null;
      round_name: string | null;
      court_name: string | null;
      ended_at: ISODateTime | null;
    }
  >;
  playoffs: PlayoffBracketPayload;
  group_standings?: Array<GroupBoard<PublicPlayer>>;
  group_playoffs?: PlayoffBracketPayload[];
}
