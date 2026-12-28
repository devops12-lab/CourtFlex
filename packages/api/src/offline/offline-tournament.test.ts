import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MatchDetail } from "../match-types";
import { defaultFormat, replay } from "../scoring";
import type { TournamentDetail, TournamentMatchView } from "../tournament-types";
import {
  advanceTournamentOffline,
  getOfflineDb,
  localTournamentView,
  offlineManager,
  readOfflineMatchDetail,
  recordOfflineResult,
  recordOfflineTap,
  setOfflineSyncEnabled,
  unsentTournamentSteps,
  upsertCachedRecords,
} from "./index";

vi.spyOn(offlineManager, "afterQueued").mockResolvedValue(undefined);

const entry = (n: number) => ({ id: `e${n}`, name: `Entry ${n}`, seed: n });

const slot = (
  id: string,
  round: number,
  entries: TournamentMatchView["entries"],
  matchId: string | null,
  next: TournamentMatchView["next"],
): TournamentMatchView => ({
  id,
  stage: "knockout",
  round,
  round_name: round === 2 ? "Final" : "Semifinals",
  pool: null,
  slot: 1,
  entries,
  bye: false,
  winner_entry_id: null,
  next,
  match: matchId ? { id: matchId, status: "in_progress", score: "", winner: null, court: "Court 1" } : null,
});

/** Two semifinals with live matches, both feeding the final (one to each side). */
function draw(): TournamentDetail {
  return {
    id: "7",
    slug: "dink-cup",
    champion: null,
    entries: [1, 2, 3, 4].map((n) => ({ ...entry(n), players: [{ id: `u${n}`, name: `Player ${n}` }] })),
    matches: [
      slot("s1", 1, [entry(1), entry(4)], "g1", { id: "f", side: 0 }),
      slot("s2", 1, [entry(2), entry(3)], "g2", { id: "f", side: 1 }),
      slot("f", 2, [null, null], null, null),
    ],
  } as unknown as TournamentDetail;
}

function liveMatch(id: string): MatchDetail {
  const format = { ...defaultFormat, scoring: "rally" as const };
  return {
    id,
    match_type: "singles",
    category: "tournament",
    status: "in_progress",
    format,
    first_serving: 0,
    state: replay([], format, "singles", 0),
    score: "",
    winner: null,
    version: 0,
    events: [],
    venue: { id: "5", name: "Riverside" },
    tournament: { id: "7", name: "Dink Cup", stage: "Semifinals" },
  } as unknown as MatchDetail;
}

async function save(detail: TournamentDetail, matches: MatchDetail[]) {
  await upsertCachedRecords("cached_tournaments", [
    { localId: "tournaments:one:dink-cup", data: { value: detail } },
  ]);
  await upsertCachedRecords(
    "cached_matches",
    matches.map((m) => ({ localId: `match:${m.id}`, data: { value: m } })),
  );
}

const holdHere = () =>
  getOfflineDb().local_settings.put({
    key: "offline_hold:host:tournament:7",
    value: {
      heldHere: true,
      holder: { userName: "Host", deviceLabel: "Tablet", since: null, expiresAt: "2999-01-01T00:00:00Z" },
      checkedAt: "",
    },
    updatedAt: "",
  });

describe("offline knockout draw", () => {
  beforeEach(async () => {
    setOfflineSyncEnabled(true);
    const db = getOfflineDb();
    await db.delete();
    await db.open();
    await offlineManager.cacheAuthenticatedUser({ id: "host" });
  });

  it("moves a winner saved here to the side of the next match the server would", async () => {
    await save(draw(), [liveMatch("g1"), liveMatch("g2")]);
    await recordOfflineResult({ base: liveMatch("g2"), winner: 1, score: "4-11" });

    const view = await localTournamentView(draw());
    expect(view.matches[1]).toMatchObject({
      winner_entry_id: "e3",
      match: { status: "completed", score: "4-11" },
    });
    expect(view.matches[2]!.entries).toEqual([null, entry(3)]);
    expect(view.offline_pending).toBe(1);
  });

  it("on the holding device, sets the final up once both semifinals are in, and plays it to a champion", async () => {
    await holdHere();
    await save(draw(), [liveMatch("g1"), liveMatch("g2")]);

    await recordOfflineResult({ base: liveMatch("g1"), winner: 0, score: "11-4" });
    expect(await advanceTournamentOffline((await readOfflineMatchDetail("g1"))!)).toBeNull();

    await recordOfflineResult({ base: liveMatch("g2"), winner: 0, score: "11-6" });
    const finalId = await advanceTournamentOffline((await readOfflineMatchDetail("g2"))!);
    expect(finalId).toMatch(/^tmp_tm_/);

    const { op, step } = (await unsentTournamentSteps("7"))[0]!;
    expect(step).toMatchObject({ kind: "next_match", slot_id: "f", entries: ["e1", "e2"] });
    const semi2Result = (await getOfflineDb().sync_queue.toArray()).find(
      (o) => o.entityType === "match_result" && o.entityId === "g2",
    );
    expect(op.dependsOnOperationId).toBe(semi2Result!.id);

    const final = (await readOfflineMatchDetail(finalId!))!;
    expect(final).toMatchObject({ status: "scheduled", events: [], tournament: { stage: "Final" } });
    expect(final.teams.map((t) => t.map((p) => p.id))).toEqual([["u1"], ["u2"]]);

    // The final's first tap waits for the step that links it to the server's match.
    await recordOfflineTap({ base: final, eventUuid: "f-1", type: "rally", winner: 0 });
    const firstTap = (await getOfflineDb().sync_queue.toArray()).find((o) => o.entityId === finalId);
    expect(firstTap!.dependsOnOperationId).toBe(op.id);

    await recordOfflineResult({ base: final, winner: 0, score: "11-9" });
    const view = await localTournamentView(draw());
    expect(view.matches[2]).toMatchObject({
      winner_entry_id: "e1",
      match: { id: finalId, status: "completed" },
    });
    expect(view.champion).toEqual(entry(1));
  });

  it("another device leaves the next match for the server to set up", async () => {
    await save(draw(), [liveMatch("g1"), liveMatch("g2")]);
    await recordOfflineResult({ base: liveMatch("g1"), winner: 0, score: "11-4" });
    await recordOfflineResult({ base: liveMatch("g2"), winner: 0, score: "11-6" });

    expect(await advanceTournamentOffline((await readOfflineMatchDetail("g2"))!)).toBeNull();
    expect(await unsentTournamentSteps("7")).toEqual([]);
  });

  describe("in a double elimination", () => {
    const side = (
      m: TournamentMatchView,
      bracket_side: TournamentMatchView["bracket_side"],
      loser_next: TournamentMatchView["next"] = null,
    ): TournamentMatchView => ({ ...m, bracket_side, loser_next });

    /** Three entries: a winners semifinal and final, one losers match and the grand final. */
    const doubleDraw = (): TournamentDetail => ({
      ...draw(),
      grand_final_reset: true,
      matches: [
        side(slot("w1", 1, [entry(2), entry(3)], "g1", { id: "w2", side: 1 }), "winners", {
          id: "l1",
          side: 0,
        }),
        side(slot("w2", 2, [entry(1), null], null, { id: "gf", side: 0 }), "winners", { id: "l1", side: 1 }),
        side(slot("l1", 1, [null, null], null, { id: "gf", side: 1 }), "losers"),
        side(slot("gf", 3, [null, null], null, null), "grand_final"),
        side(slot("r", 4, [null, null], null, null), "grand_final_reset"),
      ],
    });

    /** Plays a match saved here, then sets up whatever it leads to. */
    const play = async (id: string, winner: 0 | 1) => {
      await recordOfflineResult({
        base: (await readOfflineMatchDetail(id))!,
        winner,
        score: winner === 0 ? "11-4" : "4-11",
      });
      return advanceTournamentOffline((await readOfflineMatchDetail(id))!);
    };

    async function toGrandFinal() {
      await holdHere();
      await save(doubleDraw(), [liveMatch("g1")]);
      const winnersFinal = await play("g1", 0);
      expect((await localTournamentView(doubleDraw())).matches[2]!.entries).toEqual([entry(3), null]);
      const losersMatch = await play(winnersFinal!, 0);
      const { matches } = await localTournamentView(doubleDraw());
      expect(matches[2]!.entries).toEqual([entry(3), entry(2)]);
      expect(matches[3]!.entries).toEqual([entry(1), null]);
      return (await play(losersMatch!, 1))!;
    }

    it("moves losers to the losers bracket, and crowns an unbeaten winner in one grand final", async () => {
      const grandFinal = await toGrandFinal();
      await play(grandFinal, 0);
      expect((await localTournamentView(doubleDraw())).champion).toEqual(entry(1));
      const steps = await unsentTournamentSteps("7");
      expect(steps.map(({ step }) => (step as { slot_id: string }).slot_id)).toEqual(["w2", "l1", "gf"]);
    });

    it("names no champion when the grand final needs a reset", async () => {
      const grandFinal = await toGrandFinal();
      await play(grandFinal, 1);
      expect((await localTournamentView(doubleDraw())).champion).toBeNull();
    });
  });
});
