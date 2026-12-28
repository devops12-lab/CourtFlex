import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  enqueueSyncOperation,
  getEventReadiness,
  getOfflineDb,
  listPreparedEvents,
  prepareForOffline,
  setOfflineSyncEnabled,
} from "./index";

const match = (id: string) => ({ id, session_id: "7", status: "completed", version: 1 });

/** The server's answer to "prepare session 7", with the matches it says it sent. */
function serverSends(datasets: Record<string, unknown[]>, matches: number) {
  vi.stubGlobal("window", { location: { origin: "http://localhost" } });
  vi.stubGlobal("document", { cookie: "" });
  vi.stubGlobal("fetch", async (url: URL) => {
    expect(url.searchParams.get("prepare_type")).toBe("open_play");
    expect(url.searchParams.get("prepare_id")).toBe("7");
    return Response.json({
      success: true,
      data: {
        cursor: 10,
        permission_version: 1,
        datasets,
        prepared: {
          type: "open_play",
          id: "7",
          updated_at: "2026-12-25T08:00:00+08:00",
          matches,
          participants: 8,
        },
      },
    });
  });
}

const prepareSession = (failed = 0) =>
  prepareForOffline({
    userId: "u1",
    kind: "open_play",
    id: "7",
    title: "Friday Night Dinks",
    refreshPages: async () => ({ failed }),
  });

describe("prepare for offline use", () => {
  beforeEach(async () => {
    setOfflineSyncEnabled(true);
    const db = getOfflineDb();
    await db.delete();
    await db.open();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("is ready once every match the server sent is on this device", async () => {
    serverSends({ open_play_matches: [match("1"), match("2")] }, 2);

    const readiness = await prepareSession();

    expect(readiness.state).toBe("ready");
    expect(readiness.prepared).toMatchObject({
      title: "Friday Night Dinks",
      matches: 2,
      participants: 8,
      missingMatches: 0,
    });
    expect((await listPreparedEvents("u1")).map((e) => e.id)).toEqual(["7"]);
  });

  it("is incomplete when matches are missing or a page's data failed", async () => {
    serverSends({ open_play_matches: [match("1")] }, 2);
    expect((await prepareSession()).state).toBe("incomplete");

    serverSends({ open_play_matches: [match("1"), match("2")] }, 2);
    expect((await prepareSession(1)).state).toBe("incomplete");
  });

  it("shows changes made here as waiting to sync", async () => {
    serverSends({ open_play_matches: [match("1")] }, 1);
    await prepareSession();
    await enqueueSyncOperation({
      entityType: "open_play_participant",
      entityId: "p9",
      operation: "UPDATE",
      payload: { session_id: "7" },
      userId: "u1",
    });

    expect(await getEventReadiness("u1", "open_play", "7")).toMatchObject({
      state: "pending_sync",
      pendingChanges: 1,
    });
  });

  it("is outdated after a while, or when the event changed since", async () => {
    serverSends({ open_play_matches: [match("1")] }, 1);
    await prepareSession();

    expect((await getEventReadiness("u1", "open_play", "7", "2026-12-25T09:30:00+08:00")).state).toBe(
      "outdated",
    );
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 13 * 3_600_000);
    expect((await getEventReadiness("u1", "open_play", "7")).state).toBe("outdated");
  });

  it("keeps each person's prepared events to themselves", async () => {
    serverSends({ open_play_matches: [match("1")] }, 1);
    await prepareSession();

    expect(await listPreparedEvents("someone-else")).toEqual([]);
    expect((await getEventReadiness("someone-else", "open_play", "7")).state).toBe("not_prepared");
  });
});
