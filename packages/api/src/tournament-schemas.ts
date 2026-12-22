import { z } from "zod";
import type {
  EntryRef,
  TournamentDetail,
  TournamentEntry,
  TournamentHost,
  TournamentHostOption,
  TournamentMatchView,
  TournamentPlacement,
  TournamentSummary,
} from "./tournament-types";
import { clubPaymentMethodSchema } from "./schemas";

const iso = z.iso.datetime({ offset: true });
const money = z.string().regex(/^-?\d+\.\d{2}$/);
const matchType = z.enum(["singles", "doubles"]);
const tournamentFormat = z.enum(["single_elimination", "round_robin", "pool_knockout"]);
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
  venue: z.object({ id: z.string(), name: z.string(), city: z.string() }),
  format: tournamentFormat,
  match_type: matchType,
  status: tournamentStatus,
  starts_at: iso,
  registration_closes_at: iso,
  entries_count: z.number().int().nonnegative(),
  capacity: z.number().int().positive(),
  entry_fee: money,
  champion: entryRefSchema.nullable(),
  can_manage: z.boolean(),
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
  players: z.array(z.object({ id: z.string(), name: z.string() })),
  rating: z.number(),
  status: z.string(),
  payment_method: z.string().nullable(),
  payment_reference: z.string().nullable(),
  receipt_url: z.string().nullable(),
  payment_status: z.enum(["none", "pending", "paid", "cash", "rejected"]),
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
  match: z
    .object({
      id: z.string(),
      status: matchStatus,
      score: z.string(),
      winner: z.union([z.literal(0), z.literal(1)]).nullable(),
      court: z.string().nullable(),
    })
    .nullable(),
});

export const tournamentDetailSchema: z.ZodType<TournamentDetail> = z.object({
  ...summaryShape,
  payment_channels: z.array(clubPaymentMethodSchema),
  description: z.string(),
  game: z.object({
    target: z.union([z.literal(11), z.literal(15), z.literal(21)]),
    win_by: z.union([z.literal(1), z.literal(2)]),
    best_of: z.union([z.literal(1), z.literal(3)]),
    scoring: z.enum(["side_out", "rally"]),
  }),
  courts: z.array(z.object({ id: z.string(), name: z.string() })),
  pools: z.number().int().nullable(),
  entries: z.array(tournamentEntrySchema),
  matches: z.array(tournamentMatchViewSchema),
  standings: z.array(
    z.object({
      pool: z.string().nullable(),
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
  leaderboard: z
    .array(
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
      }),
    )
    .optional(),
  podium: z.array(tournamentPlacementSchema),
  my_entry_id: z.string().nullable(),
  can_manage: z.boolean(),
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
