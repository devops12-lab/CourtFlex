// Rankings API (Phase 5, M3; blueprint §9.6 /rankings).
import { http } from "msw";
import type { Leaderboard, MatchType, RankingArea, RankingScope } from "@courtflex/api";
import { users } from "./db";
import { geo } from "./geo";
import { areaName, board, homeAreas } from "./ranking-db";
import { ratingRules } from "./rating-db";
import { API, fail, invalid, ok, sessionUser } from "./http-helpers";

const isScope = (s: string | null): s is RankingScope =>
  s === "barangay" || s === "city" || s === "province" || s === "country" || s === "global";

/** Places per level a location search returns, matching the real API. */
const SEARCH_LIMIT = 25;

export const rankingHandlers = [
  /** Public: anyone can see the leaderboards. Signed-in players default to their own areas. */
  http.get(`${API}/rankings`, ({ request }) => {
    const url = new URL(request.url);
    const type = (url.searchParams.get("type") ?? "doubles") as MatchType;
    if (type !== "singles" && type !== "doubles") return invalid({ type: ["Choose singles or doubles."] });
    const scope = url.searchParams.get("scope") ?? "country";
    if (!isScope(scope)) return invalid({ scope: ["Choose barangay, city, province or country."] });
    if (scope === "global")
      return fail(409, "Global rankings aren't open yet. They start once CourtFlex covers more countries.");
    const viewer = sessionUser();
    const mine = viewer ? homeAreas(viewer.id) : [];
    const areaId =
      url.searchParams.get("area") ??
      mine.find((a) => a.scope === scope)?.id ??
      (scope === "country" ? "ph" : null);
    if (!areaId) return invalid({ area: ["Choose an area."] });
    const name = areaName(scope, areaId);
    if (!name) return fail(404, "That area doesn't exist.");
    const area: RankingArea = { scope, id: areaId, name };
    const b = board(type, scope, areaId, viewer?.id);
    const me = viewer
      ? ([...b.ranked, ...b.provisional].find((e) => e.player.id === viewer.id) ?? null)
      : null;
    const result: Leaderboard = {
      type,
      area,
      ranked: b.ranked.slice(0, 100),
      provisional: b.provisional,
      me,
      minimum_matches: ratingRules.provisional_matches,
      my_areas: mine,
    };
    return ok(result);
  }),

  /**
   * Areas that have rated players, for choosing another area's board. `all` returns
   * barangays, cities and provinces together for the location search box. `q` searches
   * every place by name instead, so boards nobody has played on yet are findable too.
   */
  http.get(`${API}/rankings/areas`, ({ request }) => {
    const url = new URL(request.url);
    const scope = url.searchParams.get("scope");
    if (scope !== "all" && (!isScope(scope) || scope === "global"))
      return invalid({ scope: ["Choose barangay, city, province, country or all."] });
    const levels: RankingScope[] = scope === "all" ? ["barangay", "city", "province"] : [scope];
    const query = (url.searchParams.get("q") ?? "").trim().toLowerCase();
    // Every word has to appear, in any order: names run "City of Cebu", people type "Cebu City".
    const tokens = query.split(/\s+/).filter(Boolean);
    // Names that start with what was typed come first ("Lapu-Lapu" over "Calapugan").
    const first = tokens[0] ?? "";
    const rank = (name: string) => (first && name.toLowerCase().startsWith(first) ? 0 : 1);
    const mine = users.filter((u) => u.has_player_profile).flatMap((u) => homeAreas(u.id));
    const areas: RankingArea[] = levels.flatMap((level) => {
      const ids = query ? null : new Set(mine.filter((a) => a.scope === level).map((a) => a.id));
      return geo
        .filter(
          (n) =>
            n.level === level &&
            (ids ? ids.has(n.id) : tokens.every((t) => n.name.toLowerCase().includes(t))),
        )
        .map((n) => ({ name: n.name, area: { scope: level, id: n.id, name: areaName(level, n.id)! } }))
        .sort((a, b) => rank(a.name) - rank(b.name) || a.area.name.localeCompare(b.area.name))
        .slice(0, query ? SEARCH_LIMIT : undefined)
        .map((place) => place.area);
    });
    return ok(areas);
  }),
];
