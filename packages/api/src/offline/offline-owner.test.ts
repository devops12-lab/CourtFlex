import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  enqueueSyncOperation,
  getCachedRecord,
  getOfflineDb,
  offlineManager,
  pruneStaleCache,
  setOfflineSyncEnabled,
  upsertCachedRecords,
} from "./index";

describe("one person's saved copy per device", () => {
  beforeEach(async () => {
    setOfflineSyncEnabled(true);
    const db = getOfflineDb();
    await db.delete();
    await db.open();
  });

  it("clears the previous person's saved pages when someone else signs in, and sets their unsent work aside", async () => {
    await offlineManager.cacheAuthenticatedUser({ id: "ana" });
    await upsertCachedRecords("cached_matches", [
      { localId: "match:42", data: { value: { id: "42", events: [] } } },
    ]);
    await getOfflineDb().local_settings.put({
      key: "offline_ready:ana:open_play:9",
      value: {},
      updatedAt: "",
    });
    await getOfflineDb().local_settings.put({ key: "courtflex_theme", value: "dark", updatedAt: "" });
    const unsent = await enqueueSyncOperation({
      entityType: "desk",
      entityId: "1",
      operation: "UPDATE",
      userId: "ana",
      payload: { kind: "cash_payment" },
    });

    // Signing in again as the same person keeps everything.
    await offlineManager.cacheAuthenticatedUser({ id: "ana" });
    expect(await getCachedRecord("cached_matches", "match:42")).toBeTruthy();

    await offlineManager.cacheAuthenticatedUser({ id: "ben" });
    expect(await getCachedRecord("cached_matches", "match:42")).toBeFalsy();
    expect(await getOfflineDb().local_settings.get("offline_ready:ana:open_play:9")).toBeUndefined();
    expect(await getOfflineDb().local_settings.get("courtflex_theme")).toBeTruthy();
    expect((await getOfflineDb().sync_queue.get(unsent.id))?.status).toBe("pending");
    expect((await offlineManager.getCachedAuthenticatedUser<{ id: string }>())?.id).toBe("ben");
  });

  it("drops accepted and reviewed changes from the history after a week, never unsent or refused ones", async () => {
    const make = async (
      status: "synced" | "resolved" | "pending" | "failed" | "conflict",
      daysAgo: number,
    ) => {
      const op = await enqueueSyncOperation({
        entityType: "desk",
        entityId: "1",
        operation: "UPDATE",
        userId: "ana",
        payload: {},
      });
      const at = new Date(Date.now() - daysAgo * 86_400_000).toISOString();
      await getOfflineDb().sync_queue.update(op.id, { status, updatedAt: at });
      return op.id;
    };
    const oldSent = await make("synced", 8);
    const oldReviewed = await make("resolved", 8);
    const recentSent = await make("synced", 2);
    const keep = [await make("pending", 30), await make("failed", 30), await make("conflict", 30)];

    await pruneStaleCache();

    const left = (await getOfflineDb().sync_queue.toArray()).map((op) => op.id).sort();
    expect(left).toEqual([recentSent, ...keep].sort());
    expect(left).not.toContain(oldSent);
    expect(left).not.toContain(oldReviewed);
  });
});
