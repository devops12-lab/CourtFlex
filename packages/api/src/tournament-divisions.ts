import { formatMoney } from "./format";
import type {
  CourtRuleStage,
  DivisionGenderRule,
  EntryRef,
  TournamentDetail,
  TournamentDivision,
  TournamentFormat,
  TournamentMatchView,
} from "./tournament-types";

export const tournamentFormatLabels: Record<TournamentFormat, string> = {
  single_elimination: "Single elimination",
  double_elimination: "Double elimination",
  round_robin: "Round robin",
  pool_knockout: "Pools, then knockout",
  pool_double_elimination: "Pools, then double elimination",
};

export const divisionGenderLabels: Record<DivisionGenderRule, string> = {
  open: "Open to everyone",
  men: "Men",
  women: "Women",
  mixed: "Mixed",
};

export const courtStageLabels: Record<CourtRuleStage, string> = {
  group: "Round robin and pools",
  early_rounds: "Early rounds",
  quarterfinals: "Quarterfinals",
  semifinals: "Semifinals",
  finals: "Finals",
  losers: "Losers bracket",
};

export const formatHasPools = (format: TournamentFormat) =>
  format === "pool_knockout" || format === "pool_double_elimination";

export const formatIsDouble = (format: TournamentFormat) =>
  format === "double_elimination" || format === "pool_double_elimination";

/** The kinds of match a format makes, for choosing courts. */
export function formatStages(format: TournamentFormat): CourtRuleStage[] {
  if (format === "round_robin") return ["group"];
  return [
    ...(formatHasPools(format) ? (["group"] as const) : []),
    "early_rounds",
    "quarterfinals",
    "semifinals",
    "finals",
    ...(formatIsDouble(format) ? (["losers"] as const) : []),
  ];
}

/** Matches a full draw plays, leaving out a grand final reset that may not be needed. */
export function drawMatches(format: TournamentFormat, entries: number, pools: number | null): number {
  const groups = Math.max(2, pools ?? 2);
  const inPools = () =>
    Array.from({ length: groups }, (_, i) => Math.floor((entries + i) / groups)).reduce(
      (sum, size) => sum + (size * (size - 1)) / 2,
      0,
    );
  switch (format) {
    case "round_robin":
      return (entries * (entries - 1)) / 2;
    case "double_elimination":
      return 2 * entries - 2;
    case "pool_knockout":
      return inPools() + groups * 2 - 1;
    case "pool_double_elimination":
      return inPools() + groups * 4 - 2;
    default:
      return entries - 1;
  }
}

/** Who can enter, such as "Women · Novice, Intermediate · up to 1300". */
export function divisionRules(
  d: Pick<TournamentDivision, "gender_rule" | "levels" | "min_rating" | "max_rating">,
): string {
  const levels = d.levels?.map((l) => l.charAt(0).toUpperCase() + l.slice(1)).join(", ");
  const rating =
    d.min_rating !== null && d.max_rating !== null
      ? `rated ${d.min_rating} to ${d.max_rating}`
      : d.min_rating !== null
        ? `rated ${d.min_rating} and up`
        : d.max_rating !== null
          ? `rated up to ${d.max_rating}`
          : null;
  return (
    [d.gender_rule === "open" ? null : divisionGenderLabels[d.gender_rule], levels, rating]
      .filter(Boolean)
      .join(" · ") || divisionGenderLabels.open
  );
}

/** The division to open first: the viewer's own, or the first that wasn't cancelled. */
export function defaultDivisionId(t: TournamentDetail): string | null {
  const divisions = t.divisions ?? [];
  const mine = t.entries.find((e) => e.id === t.my_entry_id)?.division_id;
  return mine ?? (divisions.find((d) => d.status !== "cancelled") ?? divisions[0])?.id ?? null;
}

/**
 * The tournament narrowed to one division, so everything that shows a draw, a
 * table or a list of entries works for either. Unchanged without divisions.
 */
export function divisionView(t: TournamentDetail, divisionId: string | null): TournamentDetail {
  const division = t.divisions?.find((d) => d.id === divisionId);
  if (!division) return t;
  const entries = t.entries.filter((e) => e.division_id === division.id);
  return {
    ...t,
    format: division.format,
    match_type: division.match_type,
    pools: division.pools,
    game: division.game,
    capacity: division.capacity,
    entry_fee: division.entry_fee,
    entry_fee_max: division.entry_fee,
    entries_count: division.entries_count,
    status: division.status,
    cancel_reason: division.cancel_reason,
    entries,
    matches: t.matches.filter((m) => m.division_id === division.id),
    standings: t.standings.filter((s) => s.division_id === division.id),
    leaderboard: division.leaderboard,
    podium: division.podium,
    champion: division.champion,
    my_entry_id: entries.some((e) => e.id === t.my_entry_id) ? t.my_entry_id : null,
  };
}

export interface BracketPart {
  key: "all" | "winners" | "losers" | "finals";
  title: string;
  matches: TournamentMatchView[];
}

/** A knockout as the brackets players follow: one, or winners, losers and grand final. */
export function bracketParts(knockout: TournamentMatchView[], title: string): BracketPart[] {
  const on = (...sides: Array<TournamentMatchView["bracket_side"]>) =>
    knockout.filter((m) => sides.includes(m.bracket_side ?? "winners"));
  const losers = on("losers");
  const finals = on("grand_final", "grand_final_reset");
  if (losers.length === 0 && finals.length === 0) return [{ key: "all", title, matches: knockout }];
  const parts: BracketPart[] = [
    { key: "winners", title: "Winners bracket", matches: on("winners") },
    { key: "losers", title: "Losers bracket", matches: losers },
    { key: "finals", title: "Grand final", matches: finals },
  ];
  return parts.filter((part) => part.matches.length > 0);
}

/** Who an empty place is waiting for, such as "Loser of Winners round 1". */
export function waitingFor(matches: TournamentMatchView[], match: TournamentMatchView, side: 0 | 1): string {
  const leadsHere = (link: TournamentMatchView["next"]) => link?.id === match.id && link.side === side;
  const winner = matches.find((m) => leadsHere(m.next));
  if (winner) return `Winner of ${winner.round_name}`;
  const loser = matches.find((m) => leadsHere(m.loser_next));
  if (loser) return `Loser of ${loser.round_name}`;
  if (match.bracket_side === "grand_final_reset") return "Played if the losers bracket winner wins";
  return "Awaiting opponent";
}

/** Winners and losers move on, on a copy of the draw this device keeps. */
export function advanceDraw(
  byId: Map<string, TournamentMatchView>,
  match: TournamentMatchView,
  winner: EntryRef,
  loser: EntryRef | null,
): void {
  for (const [link, entry] of [
    [match.next, winner],
    [match.loser_next, loser],
  ] as const) {
    const next = link ? byId.get(link.id) : undefined;
    if (link && entry && next && !next.entries[link.side]) next.entries[link.side] = entry;
  }
}

/** What is played, for a card: "3 divisions", or "Doubles · Round robin". */
export function tournamentKind(
  t: Pick<TournamentDetail, "division_names" | "match_type" | "format">,
): string {
  const count = t.division_names?.length ?? 0;
  return count > 0
    ? `${count} ${count === 1 ? "division" : "divisions"}`
    : `${t.match_type === "singles" ? "Singles" : "Doubles"} · ${tournamentFormatLabels[t.format]}`;
}

/** The entry fee, or the range when divisions charge differently. */
export function tournamentFeeLabel(t: Pick<TournamentDetail, "entry_fee" | "entry_fee_max">): string {
  const label = (fee: string) => (Number(fee) > 0 ? formatMoney(fee) : "Free");
  const most = t.entry_fee_max ?? t.entry_fee;
  return Number(most) === Number(t.entry_fee) ? label(most) : `${label(t.entry_fee)} to ${label(most)}`;
}

/** Whether any way in costs money. */
export const tournamentHasFee = (t: Pick<TournamentDetail, "entry_fee" | "entry_fee_max">) =>
  Number(t.entry_fee) > 0 || Number(t.entry_fee_max ?? 0) > 0;
