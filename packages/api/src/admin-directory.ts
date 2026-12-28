// Admin: the user lists by kind of account, paged and filtered on the server,
// and the history shown on one account.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "./client";
import { adminKeys } from "./admin-hooks";
import { matchSummarySchema } from "./match-schemas";

const iso = z.iso.datetime({ offset: true });
const money = z.string();
const status = z.enum(["active", "suspended", "unverified"]);
const rankingStatus = z.enum(["unranked", "provisional", "ranked"]);

export const directoryTabs = ["players", "owners", "organizers"] as const;
export type DirectoryTab = (typeof directoryTabs)[number];

export const directorySorts = ["name", "newest", "oldest", "last_active"] as const;
export type DirectorySort = (typeof directorySorts)[number];

export const subscriptionStatuses = [
  "trialing",
  "active",
  "past_due",
  "grace_period",
  "cancelled",
  "expired",
  "suspended",
] as const;
export type SubscriptionStatusValue = (typeof subscriptionStatuses)[number];

const personShape = {
  id: z.string(),
  name: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  avatar_url: z.string().nullable(),
  avatar_style: z.enum(["male", "female"]).nullable(),
  status,
  verified: z.boolean(),
  registered_at: iso.nullable(),
  last_active_at: iso.nullable(),
};

const formatRatingSchema = z.object({
  rating: z.number().int(),
  matches: z.number().int().nonnegative(),
  wins: z.number().int().nonnegative(),
  losses: z.number().int().nonnegative(),
  status: rankingStatus,
});
export type FormatRating = z.infer<typeof formatRatingSchema>;

const recordSchema = z.object({
  played: z.number().int().nonnegative(),
  wins: z.number().int().nonnegative(),
  losses: z.number().int().nonnegative(),
});

export const directoryPlayerSchema = z.object({
  ...personShape,
  location: z.string().nullable(),
  ratings: z.object({ singles: formatRatingSchema, doubles: formatRatingSchema }),
  record: recordSchema,
});
export type DirectoryPlayer = z.infer<typeof directoryPlayerSchema>;

/** A venue's plan in one glance. Renewal is by hand: CourtFlex invoices, the owner pays. */
const subscriptionSummarySchema = z.object({
  id: z.string(),
  plan: z.object({ code: z.string(), name: z.string(), price: money }),
  status: z.enum(subscriptionStatuses).catch("trialing"),
  billing_interval: z.enum(["month", "year"]).catch("month"),
  trial_ends_at: iso.nullable(),
  starts_at: iso.nullable(),
  ends_at: iso.nullable(),
  days_left: z.number().int().nullable(),
  renews: z.boolean(),
  amount_due: money,
  overdue: z.boolean(),
  last_paid_at: iso.nullable(),
});
export type SubscriptionSummary = z.infer<typeof subscriptionSummarySchema>;

const staffSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  venue: z.object({ id: z.string(), name: z.string() }),
  staff_role: z.string(),
  status: z.enum(["active", "suspended", "unverified", "removed"]).catch("active"),
  registered_at: iso.nullable(),
  last_active_at: iso.nullable(),
});
export type DirectoryStaff = z.infer<typeof staffSchema>;

const venueStatus = z.string();

export const directoryOwnerSchema = z.object({
  ...personShape,
  venues: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      slug: z.string(),
      status: venueStatus,
      courts: z.number().int().nonnegative(),
      staff: z.number().int().nonnegative(),
      subscription: subscriptionSummarySchema.nullable(),
    }),
  ),
  totals: z.object({
    venues: z.number().int().nonnegative(),
    courts: z.number().int().nonnegative(),
    staff: z.number().int().nonnegative(),
  }),
  staff: z.array(staffSchema),
});
export type DirectoryOwner = z.infer<typeof directoryOwnerSchema>;

export const directoryOrganizerSchema = z.object({
  ...personShape,
  organization: z.string().nullable(),
  clubs: z.number().int().nonnegative(),
  events: z.object({
    total: z.number().int().nonnegative(),
    active_open_play: z.number().int().nonnegative(),
    active_tournaments: z.number().int().nonnegative(),
  }),
  /** Organizers have no plans yet. */
  subscription: z.null(),
});
export type DirectoryOrganizer = z.infer<typeof directoryOrganizerSchema>;

export interface DirectoryRows {
  players: DirectoryPlayer;
  owners: DirectoryOwner;
  organizers: DirectoryOrganizer;
}

const rowSchemas = {
  players: directoryPlayerSchema,
  owners: directoryOwnerSchema,
  organizers: directoryOrganizerSchema,
} as const;

export interface UserDirectoryFilters {
  q?: string;
  status?: "" | "active" | "suspended" | "unverified";
  verified?: "" | "yes" | "no";
  registered_from?: string;
  registered_to?: string;
  /** Players: a barangay or city. */
  location?: string;
  /** Players: a club. Owners: a venue. Organizers: their organization. */
  club?: string;
  /** Owners only. */
  plan?: string;
  subscription_status?: "" | SubscriptionStatusValue;
  sort?: DirectorySort;
  page?: number;
}

const pageMeta = z.object({ page: z.number(), pages: z.number(), total: z.number(), per_page: z.number().optional() });

/** One page of a user tab. Empty filters are left out of the address. */
export function useUserDirectory<T extends DirectoryTab>(tab: T, filters: UserDirectoryFilters) {
  const query = Object.fromEntries(
    Object.entries({ tab, ...filters, page: filters.page && filters.page > 1 ? String(filters.page) : undefined })
      .filter(([, value]) => value !== undefined && value !== "")
      .map(([key, value]) => [key, String(value)]),
  );
  return useQuery({
    queryKey: [...adminKeys.all, "user-directory", query],
    queryFn: () =>
      api(`/admin/users`, {
        query,
        schema: z.object({ data: z.array(rowSchemas[tab] as unknown as z.ZodType<DirectoryRows[T]>), meta: pageMeta }),
        paged: true,
      }),
    placeholderData: keepPreviousData,
  });
}

// ── One account's history ─────────────────────────────────

const ratingHistorySchema = z.object({
  at: iso.nullable(),
  match_id: z.string(),
  type: z.string(),
  kind: z.string(),
  old: z.number(),
  change: z.number(),
  new: z.number(),
  result: z.string().nullable(),
  reason: z.string().nullable(),
});

const eventSchema = z.object({
  type: z.enum(["open_play", "tournament"]),
  id: z.string(),
  slug: z.string().optional(),
  title: z.string(),
  starts_at: iso.nullable(),
  status: z.string(),
});

const invoiceSchema = z.object({
  id: z.string(),
  invoice_number: z.string(),
  amount: money,
  status: z.string(),
  issued_at: iso,
  due_at: iso,
  paid_at: iso.nullable(),
  payment_method: z.string().nullable(),
  payment_reference: z.string().nullable(),
});

export const userActivitySchema = z.object({
  last_active_at: iso.nullable(),
  registered_at: iso.nullable(),
  email_verified_at: iso.nullable(),
  player: z
    .object({
      location: z.string().nullable(),
      ratings: z.object({ singles: formatRatingSchema, doubles: formatRatingSchema }),
      record: recordSchema,
      matches: z.array(matchSummarySchema).catch([]),
      rating_history: z.array(ratingHistorySchema),
      bookings: z.array(
        z.object({
          id: z.string(),
          reference: z.string(),
          venue: z.string(),
          court: z.string(),
          starts_at: iso.nullable(),
          status: z.string(),
          amount: money,
        }),
      ),
      open_play: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          starts_at: iso.nullable(),
          status: z.string(),
          registration: z.string(),
          games_played: z.number().int(),
        }),
      ),
      tournaments: z.array(
        z.object({
          id: z.string(),
          slug: z.string(),
          name: z.string(),
          starts_at: iso.nullable(),
          status: z.string(),
          entry_status: z.string(),
        }),
      ),
    })
    .nullable(),
  owned_venues: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      slug: z.string(),
      status: venueStatus,
      courts: z.number().int().nonnegative(),
      staff: z.array(staffSchema),
      subscription: subscriptionSummarySchema.nullable(),
      /** The plan's limits and features. Null limits mean no limit. */
      plan_features: z
        .object({
          name: z.string(),
          limits: z.object({ courts: z.number().nullable(), staff: z.number().nullable() }),
          features: z.record(z.string(), z.boolean()),
        })
        .nullable(),
      payments: z.array(invoiceSchema),
    }),
  ),
  staff_at: z.array(
    z.object({
      venue: z.object({ id: z.string(), name: z.string(), slug: z.string() }),
      owner: z.object({ id: z.string(), name: z.string() }).nullable(),
      staff_role: z.string(),
      status: z.string(),
      permissions: z.array(z.string()),
    }),
  ),
  organizer: z
    .object({
      clubs: z.array(z.object({ id: z.string(), name: z.string(), status: z.string() })),
      events: z.object({
        open_play: z.number().int(),
        tournaments: z.number().int(),
        active_open_play: z.number().int(),
        active_tournaments: z.number().int(),
      }),
      upcoming: z.array(eventSchema),
      open_play_history: z.array(eventSchema),
      tournament_history: z.array(eventSchema),
      subscription: z.null(),
    })
    .nullable(),
});
export type UserActivity = z.infer<typeof userActivitySchema>;

/** Confirms an email address the person couldn't confirm themselves. The reason is kept on record. */
export function useVerifyUserEmail(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (reason: string) => api(`/admin/users/${id}/verify`, { method: "POST", body: { reason } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}
