// @vitest-environment jsdom
import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enqueueSyncOperation, fetchAndStoreConflicts, getOfflineDb, setOfflineSyncEnabled } from "./index";

const settled = {
  id: "12",
  entity_type: "desk",
  entity_id: "tmp_bk_1",
  reason: "slot_taken",
  local_version: 1,
  server_version: 1,
  local_payload: {},
  server_payload: {},
  status: "resolved_apply_local",
  resolved_at: "2026-12-28T04:00:00Z",
  resolution_notes: null,
  created_at: "2026-12-28T03:00:00Z",
  summary: "Walk-in booking for Late Guest",
  client_operation_id: "op-walk",
  waiting: [{ client_operation_id: "op-cash", entity_type: "desk", summary: "Cash payment of ₱400.00" }],
  actions: ["retry", "keep_server", "dismiss"],
};

describe("a conflict settled on CourtFlex", () => {
  beforeEach(async () => {
    setOfflineSyncEnabled(true);
    const db = getOfflineDb();
    await db.delete();
    await db.open();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ success: true, data: { conflicts: [settled] } }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
      ),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("closes its change and the ones waiting on it on this device, even one waiting to retry", async () => {
    const walk = await enqueueSyncOperation({
      entityType: "desk",
      entityId: "tmp_bk_1",
      operation: "UPDATE",
      userId: "desk",
      payload: {},
    });
    const cash = await enqueueSyncOperation({
      entityType: "desk",
      entityId: "tmp_bk_1",
      operation: "UPDATE",
      userId: "desk",
      payload: {},
    });
    const other = await enqueueSyncOperation({
      entityType: "desk",
      entityId: "b9",
      operation: "UPDATE",
      userId: "desk",
      payload: {},
    });
    const db = getOfflineDb();
    await db.sync_queue.delete(walk.id);
    await db.sync_queue.put({ ...walk, id: "op-walk", status: "conflict" });
    await db.sync_queue.delete(cash.id);
    await db.sync_queue.put({ ...cash, id: "op-cash", status: "pending" });

    const open = await fetchAndStoreConflicts("desk");

    expect(open).toEqual([]);
    expect((await db.sync_queue.get("op-walk"))?.status).toBe("resolved");
    expect((await db.sync_queue.get("op-cash"))?.status).toBe("resolved");
    expect((await db.sync_queue.get(other.id))?.status).toBe("pending");
    expect((await db.sync_conflicts.get("srv_12"))?.review?.summary).toBe("Walk-in booking for Late Guest");
  });
});
