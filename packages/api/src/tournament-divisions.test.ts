import { describe, expect, it } from "vitest";
import {
  bracketParts,
  defaultDivisionId,
  divisionRules,
  divisionView,
  drawMatches,
  formatStages,
  tournamentFeeLabel,
  tournamentKind,
  waitingFor,
} from "./tournament-divisions";
import type { TournamentDetail, TournamentMatchView } from "./tournament-types";

const match = (id: string, over: Partial<TournamentMatchView> = {}) =>
  ({
    id,
    stage: "knockout",
    bracket_side: "winners",
    round: 1,
    round_name: "Winners round 1",
    entries: [null, null],
    next: null,
    loser_next: null,
    ...over,
  }) as TournamentMatchView;

describe("drawMatches", () => {
  it.each([
    ["single_elimination", 8, null, 7],
    ["double_elimination", 8, null, 14],
    ["round_robin", 5, null, 10],
    // Two pools of four play 12, then four teams play 3 or 6.
    ["pool_knockout", 8, 2, 15],
    ["pool_double_elimination", 8, 2, 18],
  ] as const)("%s with %i entries", (format, entries, pools, expected) => {
    expect(drawMatches(format, entries, pools)).toBe(expected);
  });
});

it("offers only the stages a format plays", () => {
  expect(formatStages("round_robin")).toEqual(["group"]);
  expect(formatStages("single_elimination")).not.toContain("losers");
  expect(formatStages("pool_double_elimination")).toEqual(expect.arrayContaining(["group", "losers"]));
});

it("says who can enter a division", () => {
  expect(divisionRules({ gender_rule: "open", levels: null, min_rating: null, max_rating: null })).toBe(
    "Open to everyone",
  );
  expect(
    divisionRules({ gender_rule: "women", levels: ["novice"], min_rating: null, max_rating: 1300 }),
  ).toBe("Women · Novice · rated up to 1300");
});

describe("a tournament with divisions", () => {
  const division = (id: string, over = {}) => ({
    id,
    status: "registration",
    format: "round_robin",
    match_type: "singles",
    entry_fee: "100",
    entries_count: 1,
    podium: [],
    ...over,
  });
  const t = {
    status: "in_progress",
    format: "single_elimination",
    my_entry_id: "e2",
    entries: [
      { id: "e1", division_id: "a" },
      { id: "e2", division_id: "b" },
    ],
    matches: [match("m1", { division_id: "a" }), match("m2", { division_id: "b" })],
    standings: [
      { pool: null, division_id: "a", rows: [] },
      { pool: null, division_id: "b", rows: [] },
    ],
    divisions: [division("x", { status: "cancelled" }), division("a"), division("b")],
  } as unknown as TournamentDetail;

  it("opens on the viewer's own division, or the first still on", () => {
    expect(defaultDivisionId(t)).toBe("b");
    expect(defaultDivisionId({ ...t, my_entry_id: null })).toBe("a");
  });

  it("shows one division's entries, matches and rules", () => {
    const view = divisionView(t, "a");
    expect(view).toMatchObject({ format: "round_robin", entry_fee: "100", my_entry_id: null });
    expect(view.entries.map((e) => e.id)).toEqual(["e1"]);
    expect(view.matches.map((m) => m.id)).toEqual(["m1"]);
    expect(view.standings).toHaveLength(1);
  });

  it("is left alone without divisions", () => {
    const plain = { ...t, divisions: [] };
    expect(divisionView(plain, null)).toBe(plain);
  });
});

describe("a double elimination", () => {
  const winners = match("w1", {
    next: { id: "gf", side: 0 },
    loser_next: { id: "l1", side: 1 },
  });
  const losers = match("l1", { bracket_side: "losers", round_name: "Losers round 1" });
  const final = match("gf", { bracket_side: "grand_final", round_name: "Grand final" });
  const all = [winners, losers, final];

  it("is drawn as winners, losers and the grand final", () => {
    expect(bracketParts(all, "Bracket").map((p) => p.key)).toEqual(["winners", "losers", "finals"]);
    expect(bracketParts([winners], "Bracket")).toEqual([
      { key: "all", title: "Bracket", matches: [winners] },
    ]);
  });

  it("says who each empty place waits for", () => {
    expect(waitingFor(all, final, 0)).toBe("Winner of Winners round 1");
    expect(waitingFor(all, losers, 1)).toBe("Loser of Winners round 1");
    expect(waitingFor(all, losers, 0)).toBe("Awaiting opponent");
  });
});

it("labels cards with divisions and their range of fees", () => {
  const base = { match_type: "doubles", format: "round_robin", entry_fee: "0" } as const;
  expect(tournamentKind(base)).toBe("Doubles · Round robin");
  expect(tournamentKind({ ...base, division_names: ["A", "B"] })).toBe("2 divisions");
  expect(tournamentFeeLabel(base)).toBe("Free");
  expect(tournamentFeeLabel({ ...base, entry_fee_max: "300" })).toMatch(/^Free to .*300/);
});
