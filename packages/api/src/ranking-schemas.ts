import { z } from "zod";
import type { Leaderboard, PlayerRank, RankingArea, RankingEntry } from "./ranking-types";

const matchType = z.enum(["singles", "doubles"]);
const scope = z.enum(["barangay", "city", "province", "country", "global"]);

export const rankingAreaSchema: z.ZodType<RankingArea> = z.object({
  scope,
  id: z.string(),
  name: z.string(),
});

export const rankingEntrySchema: z.ZodType<RankingEntry> = z.object({
  rank: z.number().int().nullable(),
  player: z.object({
    id: z.string(),
    name: z.string(),
    city: z.string().nullable(),
    avatar_url: z.string().nullable().optional(),
    avatar_style: z.enum(["male", "female"]).nullable().optional(),
    avatar_frame: z.enum(["classic", "champion", "emerald", "cobalt", "prism"]).nullable().optional(),
  }),
  rating: z.number(),
  games: z.number().int().nonnegative(),
  wins: z.number().int().nonnegative(),
  losses: z.number().int().nonnegative(),
  provisional: z.boolean(),
  status: z.enum(["unranked", "provisional", "ranked"]).optional(),
  movement: z.number().int().nullable(),
});

export const leaderboardSchema: z.ZodType<Leaderboard> = z.object({
  type: matchType,
  area: rankingAreaSchema,
  ranked: z.array(rankingEntrySchema),
  provisional: z.array(rankingEntrySchema),
  me: rankingEntrySchema.nullable(),
  minimum_matches: z.number().int().nonnegative(),
  my_areas: z.array(rankingAreaSchema),
});

export const playerRankSchema: z.ZodType<PlayerRank> = z.object({
  type: matchType,
  area: rankingAreaSchema,
  rank: z.number().int(),
  of: z.number().int(),
});
