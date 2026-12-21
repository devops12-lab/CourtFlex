import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api, ApiError } from "./client";
import { z } from "zod";
import { isOfflineSyncEnabled, withOfflineQueryCache } from "./offline";
import type { MatchType } from "./match-types";
import type { Leaderboard, RankingArea, RankingScope } from "./ranking-types";
import { leaderboardSchema, rankingAreaSchema } from "./ranking-schemas";

/** A leaderboard. Without `area`, signed-in players get their own area; visitors the country. */
export function useLeaderboard(search: { type: MatchType; scope: RankingScope; area?: string }) {
  return useQuery({
    queryKey: ["rankings", search],
    queryFn: () =>
      withOfflineQueryCache(
        isOfflineSyncEnabled(),
        "cached_rankings",
        `rankings:${search.type}:${search.scope}:${search.area ?? "self"}`,
        () =>
          api<Leaderboard>("/rankings", {
            query: { type: search.type, scope: search.scope, area: search.area || undefined },
            schema: leaderboardSchema,
          }),
        (err) => err instanceof ApiError && err.kind === "network",
      ),
    enabled: search.scope !== "global",
    placeholderData: keepPreviousData,
    retry: false,
  });
}

/**
 * Areas that have rated players. `all` lists every barangay, city and province at once,
 * which is what the rankings location search box offers. With `query` the server searches
 * the whole country instead, so a place with no board yet is still findable.
 */
export function useRankingAreas(scope: RankingScope | "all", query?: string) {
  const q = (query ?? "").trim();
  return useQuery({
    queryKey: ["rankings", "areas", scope, q],
    queryFn: () =>
      api<RankingArea[]>("/rankings/areas", {
        query: { scope, q: q || undefined },
        schema: z.array(rankingAreaSchema),
      }),
    // One letter matches too much to be worth a round trip; the picker waits for two.
    enabled: (scope === "all" || (scope !== "global" && scope !== "country")) && (q === "" || q.length >= 2),
    staleTime: 5 * 60_000,
  });
}
