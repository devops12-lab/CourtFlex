import { z } from "zod";
import type {
  AdminClubDetail,
  AdminClubRow,
  AdminDashboard,
  AdminDispute,
  AdminInvoiceRow,
  AdminPlan,
  AdminRatingRow,
  AdminRevenue,
  AdminSubscriptionRow,
  AdminVenueDetail,
  AdminVenueRow,
  Advertisement,
  AdvertisementBanner,
  Announcement,
  AuditEntry,
  AuditPage,
  EmailSettings,
  OrgDecision,
  OrganizerApplication,
  OrganizerQueue,
  PlatformPaymentChannel,
  PlatformSettings,
  RatingAdjustment,
  RatingRulesInput,
} from "./admin-types";
import { matchSummarySchema } from "./match-schemas";
import { taggedPersonSchema } from "./feed";

const iso = z.iso.datetime({ offset: true });
const money = z.string().regex(/^-?\d+\.\d{2}$/);
const person = z.object({ id: z.string(), name: z.string() });
const orgStatus = z.enum(["pending_review", "active", "suspended", "rejected"]);
const subscriptionStatus = z.enum([
  "trialing",
  "active",
  "past_due",
  "grace_period",
  "cancelled",
  "expired",
  "suspended",
]);
const orgAction = z.enum(["approve", "reject", "suspend", "reactivate"]);

export const auditEntrySchema: z.ZodType<AuditEntry> = z.object({
  id: z.string(),
  at: iso,
  actor: person.extend({ role: z.string().nullable().optional() }),
  action: z.string(),
  summary: z.string(),
  target: z.object({
    type: z.enum([
      "venue",
      "club",
      "user",
      "plan",
      "subscription",
      "organizer",
      "announcement",
      "advertisement",
      "settings",
      "match",
      "access",
    ]),
    id: z.string(),
    name: z.string(),
  }),
  reason: z.string().nullable(),
});

const reviewItem = z.object({
  kind: z.enum(["venue", "club"]),
  id: z.string(),
  name: z.string(),
  city: z.string(),
  province: z.string(),
  submitted_at: iso,
  submitted_by: z.object({ id: z.string(), name: z.string(), email: z.string() }),
});

export const adminDashboardSchema: z.ZodType<AdminDashboard> = z.object({
  counts: z.object({
    venues_active: z.number().int().nonnegative(),
    venues_pending: z.number().int().nonnegative(),
    venues_suspended: z.number().int().nonnegative(),
    venues_rejected: z.number().int().nonnegative(),
    venues_paying: z.number().int().nonnegative(),
    venues_trialing: z.number().int().nonnegative(),
    venues_past_due: z.number().int().nonnegative(),
    venues_expired: z.number().int().nonnegative(),
    clubs_active: z.number().int().nonnegative(),
    clubs_pending: z.number().int().nonnegative(),
    players: z.number().int().nonnegative(),
    bookings_next_7_days: z.number().int().nonnegative(),
    sessions_next_7_days: z.number().int().nonnegative(),
    disputes: z.number().int().nonnegative(),
  }),
  revenue: z.object({
    mrr: money,
    subscriptions_paid_this_month: money,
    subscriptions_unpaid: money,
    bookings_paid_this_month: money,
  }),
  trials_ending: z.array(
    z.object({
      club_id: z.string(),
      club_name: z.string(),
      ends_at: iso,
      days_left: z.number().int(),
    }),
  ),
  review: z.array(reviewItem),
  recent_activity: z.array(auditEntrySchema),
});

export const orgDecisionSchema: z.ZodType<OrgDecision> = z.object({
  at: iso,
  by: person,
  action: orgAction,
  reason: z.string().nullable(),
});

const owner = z.object({ id: z.string(), name: z.string(), email: z.string() }).nullable();

const venueRowShape = {
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  city: z.string(),
  province: z.string(),
  status: orgStatus,
  owner,
  courts: z.number().int().nonnegative(),
  plan: z.string(),
  subscription_status: z.string(),
  submitted_at: iso.nullable(),
};

export const adminVenueRowSchema: z.ZodType<AdminVenueRow> = z.object(venueRowShape);

export const adminVenueDetailSchema: z.ZodType<AdminVenueDetail> = z.object({
  ...venueRowShape,
  address: z.string(),
  contact_phone: z.string(),
  contact_email: z.string(),
  pin: z.object({ lat: z.number(), lng: z.number() }).nullable(),
  court_list: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      indoor_outdoor: z.string(),
      base_price: money,
      status: z.string(),
    }),
  ),
  bookings_next_7_days: z.number().int().nonnegative(),
  decision: orgDecisionSchema.nullable(),
  history: z.array(auditEntrySchema),
});

const clubRowShape = {
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  city: z.string(),
  province: z.string(),
  status: orgStatus,
  created_by: owner,
  members: z.number().int().nonnegative(),
  submitted_at: iso,
};

export const adminClubRowSchema: z.ZodType<AdminClubRow> = z.object(clubRowShape);

export const adminClubDetailSchema: z.ZodType<AdminClubDetail> = z.object({
  ...clubRowShape,
  tagline: z.string(),
  description: z.string(),
  contact_email: z.string(),
  contact_phone: z.string(),
  join_policy: z.enum(["open", "approval"]),
  home_venue: z.object({ id: z.string(), name: z.string() }).nullable(),
  plans: z.number().int().nonnegative(),
  decision: orgDecisionSchema.nullable(),
  history: z.array(auditEntrySchema),
});

const planInputShape = {
  name: z.string(),
  price: money,
  limits: z.object({
    courts: z.number().int().positive().nullable(),
    staff: z.number().int().positive().nullable(),
  }),
  features: z.object({ open_play: z.boolean(), tournaments: z.boolean(), reports: z.boolean() }),
  offered: z.boolean(),
};

export const adminPlanSchema: z.ZodType<AdminPlan> = z.object({
  ...planInputShape,
  code: z.string(),
  billing_interval: z.literal("month"),
  venues: z.number().int().nonnegative(),
});

export const adminSubscriptionRowSchema: z.ZodType<AdminSubscriptionRow> = z.object({
  id: z.string(),
  club_id: z.string(),
  club_name: z.string(),
  owner,
  plan: z.object({ code: z.string(), name: z.string(), price: money }),
  status: subscriptionStatus,
  billing_interval: z.enum(["month", "year"]),
  trial_starts_at: iso.nullable(),
  trial_ends_at: iso.nullable(),
  trial_days_left: z.number().int().nullable(),
  current_period_ends_at: iso.nullable(),
  amount_due: money,
  overdue: z.boolean(),
});

export const platformPaymentChannelSchema: z.ZodType<PlatformPaymentChannel> = z.object({
  id: z.coerce.string(),
  name: z.string(),
  type: z.enum(["gcash", "maya", "bank_transfer", "cash", "qrph", "other"]),
  type_label: z.string(),
  account_name: z.string().nullable().default(null),
  account_number: z.string().nullable().default(null),
  instructions: z.string().nullable().default(null),
  qr_image_url: z.string().nullable().default(null),
  is_active: z.boolean(),
  sort_order: z.number().int(),
});

export const adminInvoiceRowSchema: z.ZodType<AdminInvoiceRow> = z.object({
  id: z.string(),
  invoice_number: z.string(),
  amount: money,
  currency: z.literal("PHP"),
  billing_interval: z.enum(["month", "year"]).nullable().default(null),
  status: z.enum(["draft", "issued", "paid", "void", "overdue"]),
  issued_at: iso,
  due_at: iso,
  paid_at: iso.nullable(),
  payment_method: z.string().nullable().optional(),
  payment_reference: z.string().nullable().optional(),
  void_reason: z.string().nullable().optional(),
  club_id: z.string(),
  club_name: z.string(),
  subscription_id: z.string(),
});

export const adminRevenueSchema: z.ZodType<AdminRevenue> = z.object({
  mrr: money,
  arr: money,
  paying_venues: z.number().int().nonnegative(),
  trialing_venues: z.number().int().nonnegative(),
  by_plan: z.array(z.object({ code: z.string(), name: z.string(), venues: z.number().int(), mrr: money })),
  by_month: z.array(
    z.object({
      month: z.string(),
      label: z.string(),
      subscriptions_paid: money,
      bookings_paid: money,
    }),
  ),
  unpaid: money,
  overdue: money,
});

export const auditPageSchema: z.ZodType<AuditPage> = z.object({
  entries: z.array(auditEntrySchema),
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pages: z.number().int().nonnegative(),
});

export const announcementSchema: z.ZodType<Announcement> = z.object({
  id: z.string(),
  title: z.string(),
  message: z.string(),
  audience: z.enum(["players", "owners", "everyone"]),
  // A tone this app doesn't know still shows, as information.
  tone: z.enum(["info", "warning"]).catch("info"),
  starts_at: iso,
  ends_at: iso.nullable(),
  created_by: person,
  created_at: iso,
  status: z.enum(["scheduled", "live", "ended"]),
});

const advertisementBannerShape = {
  id: z.string(),
  title: z.string(),
  tagline: z.string().nullable(),
  advertiser: z.string().nullable(),
  image_url: z.string().nullable(),
  link_url: z.string().nullable(),
  cta_label: z.string(),
};

export const advertisementBannerSchema: z.ZodType<AdvertisementBanner> = z.object(advertisementBannerShape);

export const advertisementSchema: z.ZodType<Advertisement> = z.object({
  ...advertisementBannerShape,
  body: z.string().nullable().default(null),
  feed_post_id: z.string().nullable().default(null),
  tags: z.array(taggedPersonSchema).default([]),
  reactions_count: z.number().int().nonnegative().default(0),
  comments_count: z.number().int().nonnegative().default(0),
  shares_count: z.number().int().nonnegative().default(0),
  is_active: z.boolean(),
  sort_order: z.number().int(),
  starts_at: iso,
  ends_at: iso.nullable(),
  created_at: iso,
  status: z.enum(["live", "scheduled", "paused", "ended"]),
});

export const platformSettingsSchema: z.ZodType<PlatformSettings> = z.object({
  trial_days: z.number().int().positive(),
  trial_max_courts: z.number().int().positive(),
  booking_hold_minutes: z.number().int().positive(),
  max_player_clubs: z.number().int().positive(),
  venue_signups_open: z.boolean(),
  support_email: z.string(),
  support_phone: z.string(),
  support_facebook_url: z.string(),
  google_auth_enabled: z.boolean().optional(),
});

export const emailSettingsSchema: z.ZodType<EmailSettings> = z.object({
  enabled: z.boolean(),
  host: z.string(),
  port: z.number().int().positive(),
  username: z.string(),
  password_set: z.boolean(),
  encryption: z.enum(["tls", "ssl", "none"]),
  from_address: z.string(),
  from_name: z.string(),
  verification_required: z.boolean(),
});

export const adminDisputeSchema: z.ZodType<AdminDispute> = z.object({
  match: matchSummarySchema,
  dispute: z.object({ by: person, reason: z.string(), at: iso }),
  submitted_by: person,
  tournament: z.object({ id: z.string(), name: z.string(), slug: z.string() }).nullable(),
  resolution: z
    .object({
      decision: z.enum(["keep", "void"]),
      note: z.string(),
      by: person,
      at: iso,
    })
    .nullable(),
});

const ratingSide = z.object({
  rating: z.number(),
  games: z.number().int().nonnegative(),
  provisional: z.boolean(),
});

export const adminRatingRowSchema: z.ZodType<AdminRatingRow> = z.object({
  player: z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    city: z.string().nullable(),
  }),
  singles: ratingSide,
  doubles: ratingSide,
});

export const ratingAdjustmentSchema: z.ZodType<RatingAdjustment> = z.object({
  id: z.string(),
  player: person,
  type: z.enum(["singles", "doubles"]),
  old: z.number(),
  new: z.number(),
  reason: z.string(),
  by: person,
  at: iso,
});

export const organizerApplicationSchema: z.ZodType<OrganizerApplication> = z.object({
  id: z.string(),
  reference: z.string(),
  status: z.enum(["pending", "approved", "rejected"]),
  community_name: z.string(),
  community_type: z.enum(["club", "community", "academy", "group"]),
  city: z.string(),
  province: z.string(),
  about: z.string(),
  experience: z.string().nullable(),
  social_link: z.string().nullable(),
  submitted_at: iso,
  reviewed_at: iso.nullable(),
  review_note: z.string().nullable(),
  reviewed_by: z.string().nullable(),
  applicant: z.object({
    id: z.string().nullable(),
    name: z.string().nullable(),
    email: z.string().nullable(),
    phone: z.string().nullable(),
    avatar_url: z.string().nullable(),
    account_status: z.string().nullable(),
  }),
});

export const organizerQueueSchema: z.ZodType<OrganizerQueue> = z.object({
  applications: z.array(organizerApplicationSchema),
  counts: z.object({
    pending: z.number().int().nonnegative(),
    approved: z.number().int().nonnegative(),
    rejected: z.number().int().nonnegative(),
  }),
});

export const ratingRulesSchema: z.ZodType<RatingRulesInput> = z.object({
  initial: z.number(),
  provisional_matches: z.number().int().nonnegative(),
  minimum_matches: z.number().int().positive().optional(),
  k_provisional: z.number(),
  k_established: z.number(),
});
