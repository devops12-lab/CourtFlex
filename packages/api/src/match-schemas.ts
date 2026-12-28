import { z } from "zod";
import { personWithAvatarSchema } from "./schemas";
import type {
  MatchDetail,
  MatchResultView,
  MatchSummary,
  PlayerStats,
  RatingSummary,
  ScoreEventView,
} from "./match-types";
import type { ScoreState } from "./scoring";

const iso = z.iso.datetime({ offset: true });
const side = z.union([z.literal(0), z.literal(1)]);
const person = z.object({ id: z.string(), name: z.string() });
const matchType = z.enum(["singles", "doubles"]);
const matchStatus = z.enum([
  "scheduled",
  "in_progress",
  "awaiting_confirmation",
  "completed",
  "disputed",
  "voided",
]);

export const scoreStateSchema: z.ZodType<ScoreState> = z.object({
  games: z.array(
    z.object({
      points: z.tuple([z.number().int().nonnegative(), z.number().int().nonnegative()]),
      winner: side.nullable(),
    }),
  ),
  current: z.number().int().nonnegative(),
  serving: side,
  server: z.union([z.literal(1), z.literal(2)]).nullable(),
  games_won: z.tuple([z.number().int().nonnegative(), z.number().int().nonnegative()]),
  winner: side.nullable(),
  game_point: side.nullable(),
  match_point: side.nullable(),
  called: z.string(),
  rallies: z.number().int().nonnegative(),
});

export const matchResultViewSchema: z.ZodType<MatchResultView> = z.object({
  submitted_by: person,
  submitted_at: iso,
  awaiting_side: side.nullable(),
  confirmations: z.array(z.object({ player: person, at: iso })),
  dispute: z
    .object({
      by: person,
      reason: z.string(),
      at: iso,
      resolution: z
        .object({
          decision: z.enum(["keep", "void"]),
          note: z.string(),
          by: person,
          at: iso,
        })
        .nullable(),
    })
    .nullable(),
  verified_at: iso.nullable(),
  verified_by: person.nullable(),
  auto_verify_at: iso.nullable(),
});

const matchSummaryShape = {
  id: z.string(),
  match_type: matchType,
  category: z.enum(["casual", "competitive", "tournament"]),
  status: matchStatus,
  format: z.object({
    target: z.union([z.literal(11), z.literal(15), z.literal(21)]),
    win_by: z.union([z.literal(1), z.literal(2)]),
    best_of: z.union([z.literal(1), z.literal(3)]),
    scoring: z.enum(["side_out", "rally"]),
    cap: z.number().int().optional(),
    time_limit_minutes: z.number().int().optional(),
  }),
  teams: z.tuple([z.array(personWithAvatarSchema), z.array(personWithAvatarSchema)]) as z.ZodType<
    [MatchSummary["teams"][0], MatchSummary["teams"][1]]
  >,
  score: z.string(),
  winner: side.nullable(),
  awaiting_side: side.nullable(),
  venue: z.object({ id: z.string(), name: z.string() }).nullable(),
  court: z.object({ id: z.string(), name: z.string() }).nullable(),
  session: z.object({ id: z.string(), title: z.string() }).nullable(),
  tournament: z.object({ id: z.string(), name: z.string(), stage: z.string().nullable() }).nullable(),
  scorer: person,
  created_by: person,
  created_at: iso,
  started_at: iso.nullable(),
  ended_at: iso.nullable(),
};

export const matchSummarySchema: z.ZodType<MatchSummary> = z.object(matchSummaryShape);

export const matchDetailSchema: z.ZodType<MatchDetail> = z.object({
  ...matchSummaryShape,
  first_serving: side,
  state: scoreStateSchema,
  version: z.number().int().nonnegative(),
  events: z
    .array(
      z.object({
        uuid: z.string(),
        seq: z.number().int(),
        type: z.enum(["rally", "undo"]),
        winner: side.nullable(),
      }),
    )
    .optional(),
  unsent_taps: z.number().int().nonnegative().optional(),
  pending_result: z.object({ winner: side.nullable(), score: z.string() }).nullable().optional(),
  can_score: z.boolean(),
  can_manage: z.boolean(),
  can_confirm: z.boolean(),
  can_dispute: z.boolean(),
  can_verify: z.boolean(),
  report: z
    .object({ session_id: z.string(), match_id: z.string(), pending: z.boolean() })
    .nullable()
    .optional(),
  result: matchResultViewSchema.nullable(),
  ratings: z.array(z.object({ player: person, old: z.number(), change: z.number(), new: z.number() })),
});

const ratingSummary: z.ZodType<RatingSummary> = z.object({
  type: matchType,
  rating: z.number(),
  provisional: z.boolean(),
  games: z.number().int().nonnegative(),
  wins: z.number().int().nonnegative(),
  losses: z.number().int().nonnegative(),
  matches_to_rank: z.number().int().nonnegative(),
  status: z.enum(["unranked", "provisional", "ranked"]).optional(),
  minimum_matches: z.number().int().positive().optional(),
});

const ratingHistoryPoint = z.object({
  at: iso,
  rating: z.number(),
  match_id: z.string().optional(),
  change: z.number().optional(),
  kind: z.string().optional(),
  result: z.enum(["win", "loss"]).nullish(),
  reason: z.string().nullish(),
});

export const playerStatsSchema: z.ZodType<PlayerStats> = z.object({
  player: z.object({
    id: z.string(),
    name: z.string(),
    home_city: z.string().nullable(),
    skill: z.string(),
    avatar_url: z.string().nullable().optional(),
    avatar_style: z.enum(["male", "female"]).nullable().optional(),
    avatar_frame: z.enum(["classic", "champion", "emerald", "cobalt", "prism"]).nullable().optional(),
    is_organizer: z.boolean().optional(),
  }),
  ratings: z.object({ singles: ratingSummary, doubles: ratingSummary }),
  totals: z.object({
    played: z.number().int().nonnegative(),
    wins: z.number().int().nonnegative(),
    losses: z.number().int().nonnegative(),
    casual: z.number().int().nonnegative(),
  }),
  form: z.array(z.enum(["W", "L"])),
  history: z.object({
    singles: z.array(ratingHistoryPoint),
    doubles: z.array(ratingHistoryPoint),
  }),
  recent: z.array(matchSummarySchema),
  ranks: z.array(
    z.object({
      type: matchType,
      area: z.object({
        scope: z.enum(["barangay", "city", "province", "country", "global"]),
        id: z.string(),
        name: z.string(),
      }),
      rank: z.number().int(),
      of: z.number().int(),
    }),
  ),
  organizer_clubs: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        slug: z.string(),
        city: z.string().nullable(),
        contact_email: z.string().nullable(),
        contact_phone: z.string().nullable(),
      }),
    )
    .optional(),
});

export const scoreEventViewSchema: z.ZodType<ScoreEventView> = z.object({
  seq: z.number().int(),
  type: z.enum(["rally", "undo"]),
  winner: side.nullable(),
  called_after: z.string(),
  game: z.number().int(),
  scorer: person,
  at: iso,
});
