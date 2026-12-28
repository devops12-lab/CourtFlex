import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getOfflineDb, queueOfflineTournamentCreate, setOfflineSyncEnabled } from "./offline";
import { postMatch } from "./match-hooks";

describe("scores without a connection", () => {
  beforeEach(async () => {
    setOfflineSyncEnabled(true);
    await getOfflineDb().delete();
    await getOfflineDb().open();
    vi.stubGlobal("window", { location: { origin: "http://localhost" } });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
  });

  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["score-events", { event_uuid: "e-1", winner: 0 }],
    ["undo", { event_uuid: "e-2" }],
    ["submit-result", { winner: 0, score: "11-4" }],
  ])("%s tells the scorer it failed and queues nothing", async (path, body) => {
    await expect(postMatch("12", path, body)).rejects.toMatchObject({ kind: "network" });

    expect(await getOfflineDb().table("sync_queue").count()).toBe(0);
  });

  it("asks the scorer to wait while the match itself is still uploading", async () => {
    await expect(postMatch("tmp_match_1", "score-events", {})).rejects.toThrow("still uploading");
  });

  it("keeps the chosen courts and rules of a tournament created offline", async () => {
    const game = { target: 15, win_by: 2, best_of: 3, scoring: "rally" };

    await queueOfflineTournamentCreate({
      userId: "1",
      hostType: "personal",
      hostId: "1",
      venueId: "9",
      name: "Cup",
      format: "single_elimination",
      matchType: "singles",
      startsAt: "2027-01-10T01:00:00Z",
      capacity: 8,
      entryFee: "0",
      courtIds: ["4", "5"],
      game,
    });

    const [queued] = await getOfflineDb().table("sync_queue").toArray();
    expect(queued.payload).toMatchObject({ court_ids: ["4", "5"], game });
  });
});
