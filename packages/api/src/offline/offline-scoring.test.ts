import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { MatchDetail, MatchTap } from "../match-types";
import { defaultFormat, replay, type Side } from "../scoring";
import {
  getOfflineDb,
  localMatchView,
  offlineManager,
  recordOfflineResult,
  recordOfflineTap,
  setOfflineSyncEnabled,
} from "./index";

// Queued changes would try to send; these tests only look at what's saved on the device.
vi.spyOn(offlineManager, "afterQueued").mockResolvedValue(undefined);

const tap = (seq: number, winner: Side, uuid = `srv-${seq}`): MatchTap => ({
  uuid,
  seq,
  type: "rally",
  winner,
});

/** A match as the server sent it to the scorer: three rallies so far, two to side 0. */
function serverMatch(events: MatchTap[] = [tap(1, 0), tap(2, 1), tap(3, 0)]): MatchDetail {
  const format = { ...defaultFormat, scoring: "rally" as const };
  const state = replay(
    events.map((e) => (e.type === "undo" ? { type: "undo" } : { type: "rally", winner: e.winner ?? 0 })),
    format,
    "singles",
    0,
  );
  return {
    id: "42",
    match_type: "singles",
    category: "casual",
    status: "in_progress",
    format,
    first_serving: 0,
    state,
    score: "2-1",
    winner: null,
    version: events.length,
    events,
    venue: { id: "5", name: "Riverside" },
  } as unknown as MatchDetail;
}

describe("offline scoring", () => {
  beforeEach(async () => {
    setOfflineSyncEnabled(true);
    const db = getOfflineDb();
    await db.delete();
    await db.open();
    await offlineManager.cacheAuthenticatedUser({ id: "u1", name: "Scorer" });
  });

  it("goes on from the server's score, with the match's own rules", async () => {
    const base = serverMatch();
    await recordOfflineTap({ base, eventUuid: "t1", type: "rally", winner: 0 });
    const view = await recordOfflineTap({ base, eventUuid: "t2", type: "rally", winner: 0 });

    expect(view.state.games[0]?.points).toEqual([4, 1]);
    expect(view.score).toBe("4-1");
    expect(view.unsent_taps).toBe(2);
  });

  it("queues the taps in order, chained, against the score they started from", async () => {
    const base = serverMatch();
    await recordOfflineTap({ base, eventUuid: "t1", type: "rally", winner: 0 });
    await recordOfflineTap({ base, eventUuid: "t2", type: "rally", winner: 1 });

    const queued = (await getOfflineDb().sync_queue.toArray()).sort((a, b) =>
      a.createdAt.localeCompare(b.createdAt),
    );
    expect(queued.map((op) => op.idempotencyKey)).toEqual(["t1", "t2"]);
    expect(queued.map((op) => op.baseVersion)).toEqual([3, 3]);
    expect(queued[1]?.dependsOnOperationId).toBe(queued[0]?.id);
    // The tap and its queue entry are saved together.
    expect(await getOfflineDb().cached_scores.count()).toBe(2);
  });

  it("never counts a tap twice once the server has it", async () => {
    await recordOfflineTap({ base: serverMatch(), eventUuid: "t1", type: "rally", winner: 0 });

    // The server now lists t1 itself, but the queue hasn't heard back yet.
    const view = await localMatchView(serverMatch([tap(1, 0), tap(2, 1), tap(3, 0), tap(4, 0, "t1")]));

    expect(view.state.games[0]?.points).toEqual([3, 1]);
    expect(view.unsent_taps).toBe(0);
  });

  it("can undo a rally the server already has", async () => {
    const view = await recordOfflineTap({ base: serverMatch(), eventUuid: "u1", type: "undo" });

    expect(view.state.games[0]?.points).toEqual([1, 1]);
  });

  it("keeps an offline result as provisional, after the last tap", async () => {
    const base = serverMatch();
    await recordOfflineTap({ base, eventUuid: "t1", type: "rally", winner: 0 });
    const view = await recordOfflineResult({ base, winner: 0 });

    expect(view.pending_result).toEqual({ winner: 0, score: "3-1" });
    expect(view.status).toBe("in_progress");
    const queued = await getOfflineDb().sync_queue.toArray();
    const result = queued.find((op) => op.entityType === "match_result");
    expect(result?.dependsOnOperationId).toBe(queued.find((op) => op.entityType === "match_score_event")?.id);
  });
});
