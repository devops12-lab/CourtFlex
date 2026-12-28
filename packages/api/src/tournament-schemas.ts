import { courtRequestSchema } from "./open-play-schemas";
import { z } from "zod";
import type {
  CourtRule,
  EntryRef,
  TournamentDetail,
  TournamentDivision,
  TournamentEntry,
  TournamentHost,
  TournamentHostOption,
  TournamentMatchView,
  TournamentPlacement,
  TournamentSummary,
} from "./tournament-types";
import { clubPaymentMethodSchema, personWithAvatarSchema } from "./schemas";

const iso = z.iso.datetime({ offset: true });
const money = z.string().regex(/^-?\d+\.\d{2}$/);
const matchType = z.enum(["singles", "doubles"]);
const tournamentFormat = z.enum([
  "single_elimination",
  "double_elimination",
  "round_robin",
  "pool_knockout",
  "pool_double_elimination",
]);
const genderRule = z.enum(["open", "men", "women", "mixed"]);
const divisionLevel = z.enum(["beginner", "novice", "intermediate", "advanced", "pro"]);
const courtStage = z.enum(["group", "early_rounds", "quarterfinals", "semifinals", "finals", "losers"]);
const matchFormat = z.object({
  target: z.union([z.literal(11), z.literal(15), z.literal(21)]),
  win_by: z.union([z.literal(1), z.literal(2)]),
  best_of: z.union([z.literal(1), z.literal(3)]),
  scoring: z.enum(["side_out", "rally"]),
  cap: z.number().int().optional(),
  time_limit_minutes: z.number().int().optional(),
});
const drawLink = z.object({ id: z.string(), side: z.union([z.literal(0), z.literal(1)]) });
const tournamentStatus = z.enum(["registration", "in_progress", "completed", "cancelled"]);
const matchStatus = z.enum([
  "scheduled",
  "in_progress",
  "awaiting_confirmation",
  "completed",
  "disputed",
  "voided",
]);

export const entryRefSchema: z.ZodType<EntryRef> = z.object({
  id: z.string(),
  name: z.string(),
  seed: z.number().int().nullable(),
});

const hostSchema: z.ZodType<TournamentHost> = z.object({
  type: z.enum(["venue", "community", "personal"]),
  id: z.string(),
  name: z.string(),
});

const summaryShape = {
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  host: hostSchema,
  venue: z.object({
    id: z.string(),
    slug: z.string().optional(),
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
  format: tournamentFormat,
  match_type: matchType,
  status: tournamentStatus,
  starts_at: iso,
  ends_at: iso.nullable().optional(),
  registration_closes_at: iso,
  entries_count: z.number().int().nonnegative(),
  capacity: z.number().int().positive(),
  entry_fee: money,
  entry_fee_max: money.optional(),
  division_names: z.array(z.string()).optional(),
  champion: entryRefSchema.nullable(),
  can_manage: z.boolean(),
  cover_url: z.string().nullish(),
  access: z.enum(["public", "unlisted", "private"]).optional(),
  faces: z.array(personWithAvatarSchema).optional(),
  distance_km: z.number().nullish(),
};

export const tournamentSummarySchema: z.ZodType<TournamentSummary> = z.object(summaryShape);

export const tournamentPlacementSchema: z.ZodType<TournamentPlacement> = z.object({
  position: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  label: z.string(),
  entry: entryRefSchema,
});

export const tournamentEntrySchema: z.ZodType<TournamentEntry> = z.object({
  id: z.string(),
  name: z.string(),
  seed: z.number().int().nullable(),
  players: z.array(personWithAvatarSchema.extend({ profile_open: z.boolean().optional() })),
  rating: z.number(),
  status: z.string(),
  payment_method: z.string().nullable(),
  payment_reference: z.string().nullable(),
  receipt_url: z.string().nullable(),
  payment_status: z.enum(["none", "pending", "paid", "cash", "rejected"]),
  division_id: z.string().nullable().optional(),
});

export const tournamentMatchViewSchema: z.ZodType<TournamentMatchView> = z.object({
  id: z.string(),
  stage: z.enum(["knockout", "round_robin", "pool"]),
  round: z.number().int().positive(),
  round_name: z.string(),
  pool: z.string().nullable(),
  slot: z.number().int(),
  entries: z.tuple([entryRefSchema.nullable(), entryRefSchema.nullable()]),
  bye: z.boolean(),
  winner_entry_id: z.string().nullable(),
  next: drawLink.nullable().optional(),
  loser_next: drawLink.nullable().optional(),
  bracket_side: z.enum(["winners", "losers", "grand_final", "grand_final_reset"]).nullable().optional(),
  division_id: z.string().nullable().optional(),
  court_rule_stage: courtStage.nullable().optional(),
  match: z
    .object({
      id: z.string(),
      status: matchStatus,
      score: z.string(),
      winner: z.union([z.literal(0), z.literal(1)]).nullable(),
      court: z.string().nullable(),
      court_id: z.string().nullable().optional(),
    })
    .nullable(),
});

const leaderboardSchema = z.array(
  z.object({
    rank: z.number().int().positive(),
    entry_id: z.string(),
    name: z.string(),
    seed: z.number().int().nullable(),
    played: z.number().int().nonnegative(),
    wins: z.number().int().nonnegative(),
    losses: z.number().int().nonnegative(),
    points_for: z.number().int(),
    points_against: z.number().int(),
    point_diff: z.number().int(),
    win_pct: z.number(),
    is_champion: z.boolean(),
    qualification: z.enum(["champion", "in", "out"]).nullable().optional(),
  }),
);

const divisionSchema: z.ZodType<TournamentDivision> = z.object({
  id: z.string(),
  name: z.string(),
  match_type: matchType,
  format: tournamentFormat,
  pools: z.number().int().nullable(),
  game: matchFormat,
  gender_rule: genderRule,
  levels: z.array(divisionLevel).nullable(),
  min_rating: z.number().int().nullable(),
  max_rating: z.number().int().nullable(),
  capacity: z.number().int().positive(),
  entry_fee: money,
  grand_final_reset: z.boolean(),
  status: tournamentStatus,
  cancel_reason: z.string().nullable(),
  entries_count: z.number().int().nonnegative(),
  champion: entryRefSchema.nullable(),
  podium: z.array(tournamentPlacementSchema),
  leaderboard: leaderboardSchema,
  can_register: z.boolean(),
  register_note: z.string().nullable(),
});

const courtRuleSchema: z.ZodType<CourtRule> = z.object({
  court_id: z.string(),
  open: z.boolean(),
  division_ids: z.array(z.string()),
  categories: z.array(genderRule),
  levels: z.array(divisionLevel),
  stages: z.array(courtStage),
  rounds: z.array(z.number().int()),
});

export const tournamentDetailSchema: z.ZodType<TournamentDetail> = z.object({
  ...summaryShape,
  payment_channels: z.array(clubPaymentMethodSchema),
  description: z.string(),
  game: matchFormat,
  courts: z.array(z.object({ id: z.string(), name: z.string() })),
  pools: z.number().int().nullable(),
  entries: z.array(tournamentEntrySchema),
  matches: z.array(tournamentMatchViewSchema),
  standings: z.array(
    z.object({
      pool: z.string().nullable(),
      division_id: z.string().nullable().optional(),
      rows: z.array(
        z.object({
          id: z.string(),
          played: z.number().int().nonnegative(),
          wins: z.number().int().nonnegative(),
          losses: z.number().int().nonnegative(),
          points_for: z.number().int(),
          points_against: z.number().int(),
          diff: z.number().int(),
          entry: entryRefSchema,
        }),
      ),
    }),
  ),
  leaderboard: leaderboardSchema.optional(),
  podium: z.array(tournamentPlacementSchema),
  divisions: z.array(divisionSchema).optional(),
  grand_final_reset: z.boolean().optional(),
  court_rules: z.array(courtRuleSchema).nullable().optional(),
  my_entry_id: z.string().nullable(),
  visibility: z.enum(["public", "unlisted", "private"]).optional(),
  updated_at: iso.optional(),
  can_handle_payments: z.boolean().optional(),
  can_manage: z.boolean(),
  can_decide_courts: z.boolean().optional(),
  can_register: z.boolean(),
  register_note: z.string().nullable(),
  cancel_reason: z.string().nullable(),
});

export const tournamentHostOptionSchema: z.ZodType<TournamentHostOption> = z.object({
  type: z.enum(["venue", "community", "personal"]),
  id: z.string(),
  name: z.string(),
  venue_id: z.string().nullable(),
});
