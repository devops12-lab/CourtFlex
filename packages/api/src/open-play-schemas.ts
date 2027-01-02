import { z } from "zod";
import type {
  CourtRequest,
  ClubListing,
  ClubMember,
  ClubMemberDetail,
  ClubProfile,
  LedgerEntry,
  MembershipPlan,
  OpenPlaySession,
  OpenPlayTeam,
  PaymentReview,
  QueueState,
  RevenueReport,
  SessionDetail,
  SessionPaymentsPage,
  GroupPlayoffConfig,
  PlayoffConfig,
} from "./open-play-types";
import { avatarFrameSchema, avatarShape, clubPaymentMethodSchema, personWithAvatarSchema } from "./schemas";

const money = z.string().regex(/^-?\d+\.\d{2}$/);
const iso = z.iso.datetime({ offset: true });
const currency = z.literal("PHP");
const person = z.object({ id: z.string(), name: z.string() });
const organizerType = z.enum(["venue", "community"]);
// Sessions and tournaments can also run under a club-less organizer's account.
const hostType = z.enum(["venue", "community", "personal"]);
const skill = z.enum(["all", "beginner", "novice", "intermediate", "advanced", "pro"]);
const communityRole = z.enum(["owner", "admin", "member"]);
const method = z.enum(["cash", "gcash_at_venue", "maya_at_venue", "card_at_venue", "other"]);
const feeStatus = z.enum(["free", "unpaid", "pending", "paid", "refunded"]);
const participantStatus = z.enum([
  "requested",
  "declined",
  "registered",
  "waitlisted",
  "checked_in",
  "completed",
  "cancelled",
  "no_show",
]);
const registrationStatus = z.enum([
  "requested",
  "waitlisted",
  "offered",
  "approved",
  "confirmed",
  "declined",
  "cancelled",
]);
const eventPaymentStatus = z.enum([
  "not_required",
  "unpaid",
  "pending_verification",
  "verified",
  "rejected",
  "refunded",
]);
/** Missing from older servers and from copies saved on the device before them. */
const ownRegistration = {
  registration_status: registrationStatus.optional(),
  payment_status: eventPaymentStatus.optional(),
  fee_paid: money.optional(),
  offer_expires_at: iso.nullish(),
  payment_due_at: iso.nullish(),
  decision_reason: z.string().nullish(),
  payment_rejection_reason: z.string().nullish(),
};
const joinRules = z.object({
  approval: z.enum(["automatic", "manual"]),
  waitlist: z.enum(["automatic", "offer", "manual"]),
  offer_minutes: z.number().int(),
  guests_per_player: z.number().int(),
  payment_hours: z.number().int().nullable(),
  levels_only: z.boolean(),
});
const playMode = z.enum(["singles", "doubles"]);
const teamMode = z.enum(["ad_hoc", "fixed_partners"]);
const lifecycleStage = z.enum(["draft", "published", "registration_open", "check_in_open", "ready"]);

export const planSchema: z.ZodType<MembershipPlan> = z.object({
  id: z.string(),
  organizer_type: organizerType,
  organizer_id: z.string(),
  name: z.string(),
  description: z.string(),
  price: money,
  currency,
  duration_days: z.number().int().positive().nullable(),
  session_discount_percent: z.number().min(0).max(100),
  perks: z.array(z.object({ text: z.string(), included: z.boolean() })),
  recommended: z.boolean(),
  is_active: z.boolean(),
});

const wallet = z.object({
  account_name: z.string(),
  account_number: z.string(),
  qr_url: z.string().nullable(),
});

const memberPayment = z.object({
  method: z.enum(["in_person", "gcash", "maya"]),
  status: z.enum(["awaiting_receipt", "in_review", "rejected", "pay_in_person", "confirmed"]),
  amount: money,
  receipt_url: z.string().nullable(),
  reference_number: z.string().nullable(),
  submitted_at: iso.nullable(),
  rejection_reason: z.string().nullable(),
});

const joinApplication = z.object({
  full_name: z.string(),
  email: z.string(),
  phone: z.string(),
  birth_date: z.string(),
  gender: z.enum(["female", "male", "other", "prefer_not_to_say"]),
  emergency_contact_name: z.string(),
  emergency_contact_phone: z.string(),
  skill_level: skill,
  dominant_hand: z.enum(["right", "left", "both"]),
  play_focus: z.enum(["social", "fitness", "competitive", "learning"]),
  preferred_times: z.array(z.enum(["morning", "midday", "evening", "weekends"])),
  signature: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("drawn"), image: z.string() }),
    z.object({ kind: z.literal("typed"), name: z.string() }),
  ]),
  waiver_accepted_at: iso,
});

export const memberSummarySchema = z.object({
  id: z.string(),
  status: z.enum(["pending", "active", "expired", "suspended", "rejected"]),
  role: communityRole,
  plan: z.object({ id: z.string(), name: z.string() }).nullable(),
  starts_at: iso.nullable(),
  expires_at: iso.nullable(),
  payment: memberPayment.nullable(),
});

const listingShape = {
  type: organizerType,
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  tagline: z.string(),
  city: z.string(),
  province: z.string(),
  logo_url: z.string().nullable(),
  cover_url: z.string().nullable(),
  status: z.enum(["pending_review", "active", "suspended", "rejected"]),
  member_count: z.number().int().nonnegative(),
  court_count: z.number().int().nonnegative().nullable(),
  upcoming_session_count: z.number().int().nonnegative(),
  live_session_count: z.number().int().nonnegative(),
  home_venue: z.object({ id: z.string(), slug: z.string(), name: z.string() }).nullable(),
  accepts_community_sessions: z.boolean().nullable(),
};

export const courtRequestSchema: z.ZodType<CourtRequest> = z.object({
  status: z.enum(["pending", "approved", "declined"]),
  reason: z.string().nullable(),
});

export const clubListingSchema: z.ZodType<ClubListing> = z.object(listingShape);

export const clubProfileSchema: z.ZodType<ClubProfile> = z.object({
  ...listingShape,
  description: z.string(),
  rules: z.string(),
  contact_email: z.string(),
  contact_phone: z.string(),
  join_policy: z.enum(["open", "approval"]),
  cancellation_hours: z.number().int().nonnegative(),
  created_at: iso,
  plans: z.array(planSchema),
  waiver: z.string(),
  payment_options: z.object({
    in_person: z.boolean(),
    gcash: wallet.nullable(),
    maya: wallet.nullable(),
    instructions: z.string(),
  }),
  organizer: personWithAvatarSchema
    .extend({
      contact_email: z.string(),
      contact_phone: z.string(),
    })
    .nullable()
    .optional(),
  me: z.object({
    membership: memberSummarySchema.nullable(),
    role: z.union([communityRole, z.literal("staff")]).nullable(),
    can_manage: z.boolean(),
  }),
  stats: z.object({
    sessions_held: z.number().int(),
    players_hosted: z.number().int(),
    games_played: z.number().int(),
  }),
  courts: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      indoor_outdoor: z.enum(["indoor", "outdoor"]),
      // Older payloads and the mock API predate court photos.
      image_url: z.string().nullish(),
    }),
  ),
});

const memberShape = {
  ...memberSummarySchema.shape,
  organizer_type: organizerType,
  organizer_id: z.string(),
  player: z.object({
    id: z.string(),
    name: z.string(),
    home_city: z.string().nullable(),
    skill_level: skill,
    avatar_url: z.string().nullable().optional(),
    avatar_style: z.enum(["male", "female"]).nullable().optional(),
    avatar_frame: avatarFrameSchema,
    is_organizer: z.boolean().optional(),
  }),
  requested_at: iso,
  dues: z.object({
    amount_due: money,
    amount_paid: money,
    status: z.enum(["not_required", "unpaid", "paid"]),
  }),
  sessions_attended: z.number().int().nonnegative(),
  application: joinApplication.nullable(),
};

export const clubMemberSchema: z.ZodType<ClubMember> = z.object(memberShape);

export const clubMemberDetailSchema: z.ZodType<ClubMemberDetail> = z.object({
  ...memberShape,
  history: z.array(
    z.object({
      id: z.string(),
      event_type: z.enum([
        "requested",
        "approved",
        "rejected",
        "suspended",
        "reactivated",
        "renewed",
        "expired",
        "role_changed",
        "payment_submitted",
        "payment_confirmed",
        "payment_rejected",
        "dues_paid",
      ]),
      actor: person,
      reason: z.string().nullable(),
      occurred_at: iso,
    }),
  ),
});

const sessionShape = {
  id: z.string(),
  organizer: z.object({
    type: hostType,
    id: z.string(),
    slug: z.string(),
    name: z.string(),
    logo_url: z.string().nullable(),
  }),
  venue: z.object({
    id: z.string(),
    slug: z.string(),
    name: z.string(),
    city: z.string(),
    address: z.string().nullable().optional(),
    barangay: z.string().nullable().optional(),
    province: z.string().nullable().optional(),
    country: z.string().nullable().optional(),
    latitude: z.number().nullable().optional(),
    longitude: z.number().nullable().optional(),
    map_url: z.string().nullable().optional(),
    external: z.boolean().optional(),
    instructions: z.string().nullable().optional(),
  }),
  court_request: courtRequestSchema.nullable().optional(),
  host: person,
  title: z.string(),
  description: z.string(),
  session_type: z.enum([
    "open_play",
    "beginner",
    "intermediate",
    "advanced",
    "competitive",
    "social",
    "tournament",
  ]),
  skill_level: skill,
  starts_at: iso,
  ends_at: iso,
  registration_deadline: iso,
  courts: z.array(z.object({ id: z.string(), name: z.string() })),
  capacity: z.number().int().positive(),
  registered_count: z.number().int().nonnegative(),
  waitlist_count: z.number().int().nonnegative(),
  open_spots: z.number().int().nonnegative().optional(),
  join_rules: joinRules.optional(),
  checked_in_count: z.number().int().nonnegative(),
  fee: money,
  member_fee: money,
  currency,
  members_only: z.boolean(),
  status: z.enum(["pending_approval", "published", "live", "completed", "cancelled", "rejected"]),
  status_reason: z.string().nullable(),
  court_fee: money,
  court_fee_paid: money,
  my_registration: z
    .object({
      id: z.string(),
      status: participantStatus,
      waitlist_position: z.number().int().positive().nullable(),
      fee_due: money,
      fee_status: feeStatus,
      cancel_until: iso,
      ...ownRegistration,
    })
    .nullable(),
  can_manage: z.boolean(),
  // v2 fields; older payloads and the mock API predate them.
  play_mode: playMode.optional(),
  team_mode: teamMode.optional(),
  is_ranked: z.boolean().optional(),
  dupr: z.object({ available: z.boolean(), enabled: z.boolean() }).optional(),
  can_edit: z.boolean().optional(),
  can_approve: z.boolean().optional(),
  cover_url: z.string().nullish(),
  co_hosts: z.array(personWithAvatarSchema).optional(),
  min_participants: z.number().int().nullish(),
  lifecycle_stage: lifecycleStage.nullish(),
  rounds_planned: z.number().int().positive().nullish(),
  access: z.enum(["public", "unlisted", "private"]).optional(),
  groups: z.array(z.object({ id: z.string(), name: z.string(), levels: z.array(z.string()) })).optional(),
  match_format: z.string().nullish(),
  faces: z.array(personWithAvatarSchema).optional(),
  distance_km: z.number().nullish(),
};

export const sessionSchema: z.ZodType<OpenPlaySession> = z.object(sessionShape);

export const teamSchema: z.ZodType<OpenPlayTeam> = z.object({
  id: z.string(),
  name: z.string(),
  seed: z.number().int().positive().nullable(),
  status: z.string(),
  members: z.array(
    z.object({
      participant_id: z.string(),
      player: person,
      status: participantStatus,
    }),
  ),
  complete: z.boolean().optional(),
});

const playerLevel = z.enum(["beginner", "novice", "intermediate", "advanced", "pro"]);

const skillGroupSetup = z.object({
  assignment: z.enum(["automatic", "hybrid", "manual"]),
  allow_mixed: z.boolean(),
  groups: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      levels: z.array(playerLevel),
      min_rating: z.number().nullable(),
      max_rating: z.number().nullable(),
      max_players: z.number().int().nullable(),
      match_format: z
        .enum([
          "fair_queue",
          "fifo",
          "random_fair",
          "winners_stay",
          "winners_vs_winners",
          "king_of_court",
          "round_robin",
          "skill_based",
        ])
        .nullable(),
      games_per_player: z.number().int().nullable(),
      target_score: z.number().int().nullable(),
      win_by: z.number().int().nullable(),
      score_cap: z.number().int().nullish(),
      time_limit_minutes: z.number().int().nullish(),
      playoff_config: z.custom<GroupPlayoffConfig>((v) => typeof v === "object" && v !== null).nullish(),
      competition_stage: z
        .enum(["qualifying", "qualifying_paused", "playoff_pending", "playoffs", "completed"])
        .optional(),
      auto_match: z.boolean(),
      rules: z.string().nullable(),
      courts: z.array(z.object({ id: z.string(), name: z.string() })),
      player_count: z.number().int(),
    }),
  ),
  my_group_id: z.string().nullable(),
  my_options: z.array(z.string()),
  my_full_options: z.array(z.string()).optional(),
});

const matchFormat = z.preprocess(
  (v) => (v === "random" ? "random_fair" : v),
  z
    .enum([
      "fair_queue",
      "fifo",
      "random_fair",
      "winners_stay",
      "winners_vs_winners",
      "king_of_court",
      "round_robin",
      "skill_based",
    ])
    .catch("fair_queue"),
);

export const sessionDetailSchema: z.ZodType<SessionDetail> = z.object({
  ...sessionShape,
  cash_only: z.boolean().optional(),
  payment_channels: z.array(clubPaymentMethodSchema),
  can_handle_payments: z.boolean().optional(),
  can_refund_payments: z.boolean().optional(),
  live_slug: z.string().nullable().optional(),
  cancellation_hours: z.number().int().nonnegative(),
  roster: z.array(
    z.object({
      player: personWithAvatarSchema,
      status: z.enum(["registered", "checked_in", "waitlisted"]),
      waitlist_position: z.number().int().positive().nullable(),
      is_guest: z.boolean().optional(),
    }),
  ),
  join_as: z.enum(["request", "spot", "waitlist"]).optional(),
  join_refusal: z.string().nullish(),
  my_guests: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        status: participantStatus,
        waitlist_position: z.number().int().positive().nullable(),
        fee_due: money,
        fee_status: feeStatus,
        ...ownRegistration,
      }),
    )
    .optional(),
  start_checks: z
    .array(z.object({ key: z.string(), level: z.enum(["blocker", "warning"]), message: z.string() }))
    .optional(),
  participants: z.array(
    z.object({
      id: z.string(),
      player: z.object({ id: z.string(), name: z.string(), skill_level: skill, ...avatarShape }),
      status: participantStatus,
      queue_state: z.enum(["waiting", "playing", "resting"]).nullable(),
      waitlist_position: z.number().int().positive().nullable(),
      is_member: z.boolean(),
      registered_at: iso,
      checked_in_at: iso.nullable(),
      fee_due: money,
      fee_paid: money,
      fee_status: feeStatus,
      payment_method: z.string().nullable(),
      payment_reference: z.string().nullable(),
      receipt_url: z.string().nullable(),
      games_played: z.number().int().nonnegative(),
      level: playerLevel.nullish(),
      event_level: playerLevel.nullish(),
      group_id: z.string().nullish(),
      preferred_group_id: z.string().nullish(),
      suggested_group_id: z.string().nullish(),
      is_guest: z.boolean().optional(),
      invited_by: z.string().nullish(),
      substitute_for: z.string().nullish(),
      registration_status: registrationStatus.optional(),
      payment_status: eventPaymentStatus.optional(),
      attendance_status: z.enum(["not_checked_in", "checked_in", "no_show", "withdrawn"]).nullish(),
      declared_level: z.string().nullish(),
      rating: z.number().nullish(),
      dupr_id: z.string().nullish(),
      court_name: z.string().nullish(),
      requested_at: iso.nullish(),
      offer_expires_at: iso.nullish(),
      payment_due_at: iso.nullish(),
      decision_reason: z.string().nullish(),
      payment_method_label: z.string().nullish(),
    }),
  ),
  my_scorer_assignments: z
    .array(
      z.object({
        court_id: z.string(),
        court_name: z.string(),
        open_play_match_id: z.string().nullable(),
        match_status: z.string().nullable(),
        game_match_id: z.string().nullable(),
        live_url: z.string(),
      }),
    )
    .optional(),
  skill_groups: skillGroupSetup.optional(),
  has_schedule: z.boolean().optional(),
  rules: z.string().nullish(),
  cancellation_policy: z.string().nullish(),
  series: z.array(z.object({ id: z.string(), starts_at: iso, draft: z.boolean() })).optional(),
  setup: z
    .object({
      automation_mode: z.enum(["manual", "semi_auto", "full_auto"]),
      // "random" is the server's older name for it.
      match_format: matchFormat,
      min_qualifying_games: z.number().int().nullable(),
      max_qualifying_games: z.number().int().nullable(),
      max_consecutive_games: z.number().int().nullable(),
      min_rest_minutes: z.number().int(),
      playoff_config: z.custom<PlayoffConfig>((v) => typeof v === "object" && v !== null).nullable(),
      target_score: z.number().int(),
      win_by: z.number().int(),
      score_cap: z.number().int().nullish(),
      time_limit_minutes: z.number().int().nullish(),
    })
    .nullish(),
  game: z
    .object({
      match_format: matchFormat,
      target_score: z.number().int(),
      win_by: z.number().int(),
      time_limit_minutes: z.number().int().nullable(),
      max_wins: z.number().int(),
      by_level: z.boolean(),
      levels: z.array(z.object({ name: z.string(), courts: z.array(z.string()) })).optional(),
      bracket: z
        .object({
          players: z.number().int().nullable(),
          straight: z.boolean().optional(),
          games: z.number().int().nullish(),
        })
        .nullable(),
    })
    .optional(),
});

const game = z.object({
  id: z.string(),
  court_id: z.string(),
  started_at: iso,
  team_a: z.array(person),
  team_b: z.array(person),
  match: z.object({ id: z.string(), called: z.string(), status: z.string() }).nullish(),
});

export const queueSchema: z.ZodType<QueueState> = z.object({
  session_id: z.string(),
  version: z.number().int().nonnegative(),
  courts: z.array(z.object({ court_id: z.string(), court_name: z.string(), game: game.nullable() })),
  waiting: z.array(
    z.object({
      participant_id: z.string(),
      player: personWithAvatarSchema,
      position: z.number().int().positive(),
      games_played: z.number().int().nonnegative(),
      waiting_since: iso,
    }),
  ),
  resting: z.array(
    z.object({ participant_id: z.string(), player: personWithAvatarSchema, games_played: z.number().int() }),
  ),
  recent_games: z.array(game.extend({ ended_at: iso, winner: z.enum(["a", "b"]).nullable() })),
});

export const ledgerEntrySchema: z.ZodType<LedgerEntry> = z.object({
  id: z.string(),
  kind: z.enum(["court_booking", "session_fee", "membership_dues", "court_fee", "tournament_fee"]),
  description: z.string(),
  payer: z.string(),
  amount: money,
  refunded: money,
  currency,
  method,
  reference_number: z.string().nullable(),
  received_by: person,
  received_at: iso,
});

export const paymentReviewSchema: z.ZodType<PaymentReview> = z.object({
  kind: z.enum(["session", "tournament"]),
  event_id: z.string(),
  event_slug: z.string().nullable(),
  event_title: z.string(),
  event_starts_at: iso.nullable(),
  player_name: z.string(),
  amount: money,
  method: z.string(),
  reference: z.string().nullable(),
  submitted_at: iso,
});

export const revenueSchema: z.ZodType<RevenueReport> = z.object({
  from: z.string(),
  to: z.string(),
  currency,
  total: money,
  refunds: money,
  by_kind: z.array(
    z.object({
      kind: z.enum(["court_booking", "session_fee", "membership_dues", "court_fee", "tournament_fee"]),
      amount: money,
      count: z.number().int(),
    }),
  ),
  by_method: z.array(z.object({ method, amount: money })),
  pending: z.object({ count: z.number().int(), amount: money }).optional(),
});

export const sessionPaymentsSchema: z.ZodType<SessionPaymentsPage> = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      participant_id: z.string().nullable(),
      player_name: z.string(),
      paid_by: z.string().nullable(),
      amount: money,
      refunded: money,
      method: z.string(),
      method_label: z.string(),
      reference: z.string().nullable(),
      status: z.string(),
      rejection_reason: z.string().nullable(),
      receipt_url: z.string().nullable(),
      answered_by: z.string().nullable(),
      at: iso,
    }),
  ),
  meta: z.object({
    current_page: z.number().int(),
    last_page: z.number().int(),
    total: z.number().int(),
    summary: z.object({
      collected: money,
      refunded: money,
      waiting: money,
      waiting_count: z.number().int(),
    }),
  }),
});
