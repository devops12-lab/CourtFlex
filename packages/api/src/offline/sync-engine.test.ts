import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  applyBootstrapDatasets,
  applyIdMappings,
  applyPullResult,
  checkUnsyncedWorkForUser,
  clearSensitiveCacheOnLogout,
  computeNextRetryDelayMs,
  CourtFlexDatabase,
  enqueuePendingUpload,
  enqueueSyncOperation,
  getCachedRecord,
  getOfflineDb,
  getStoredCursor,
  isOfflineSessionExpired,
  isOfflineSyncEnabled,
  isPermanentSyncError,
  pruneStaleCache,
  queueOfflineScoreEvent,
  queueOrganizerOpenPlayMatchAction,
  queueOrganizerParticipantAction,
  queueOrganizerSessionUpdate,
  queueProvisionalBooking,
  resetOfflineDbInstance,
  setOfflineSyncEnabled,
  sortOperationsByDependency,
  touchOfflineSession,
  upsertCachedRecords,
  withSyncLeaderLock,
} from "./index";

describe("CourtFlex Offline Database & Sync Engine", () => {
  let dbName: string;

  beforeEach(async () => {
    dbName = `courtflex_test_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    await resetOfflineDbInstance(new CourtFlexDatabase(dbName));
    setOfflineSyncEnabled(true);
  });

  afterEach(async () => {
    const db = getOfflineDb();
    await db.delete();
    await resetOfflineDbInstance();
    setOfflineSyncEnabled(null);
  });

  it("defaults the production kill switch to false when unset", () => {
    setOfflineSyncEnabled(null);
    expect(isOfflineSyncEnabled()).toBe(false);
  });

  it("persists provisional offline bookings and remaps temp IDs on server acceptance", async () => {
    const created = await queueProvisionalBooking({
      userId: "user-1",
      clubId: "club-1",
      courtId: "court-1",
      startsAt: "2026-12-20T10:00:00Z",
      endsAt: "2026-12-20T11:00:00Z",
      notes: "Offline booking test",
    });

    expect(created.record.status).toBe("pending");
    expect(created.record.provisional).toBe(true);

    const cachedBefore = await getCachedRecord("cached_bookings", created.localId);
    expect(cachedBefore?.syncStatus).toBe("pending_create");
    expect(cachedBefore?.serverId).toBeNull();

    // Queue a dependent operation referencing the temp ID
    const childOp = await enqueueSyncOperation({
      entityType: "booking",
      entityId: created.localId,
      dependsOnOperationId: created.operation.id,
      operation: "UPDATE",
      userId: "user-1",
      payload: { booking_id: created.localId, notes: "Updated offline" },
    });

    // Simulate server returning serverId "42" for created.localId
    await applyIdMappings({ [created.localId]: "42" });

    const cachedAfter = await getCachedRecord("cached_bookings", "42");
    expect(cachedAfter?.serverId).toBe("42");
    expect(cachedAfter?.syncStatus).toBe("synced");

    const updatedChild = await getOfflineDb().sync_queue.get(childOp.id);
    expect(updatedChild?.entityId).toBe("42");
    expect(updatedChild?.payload.booking_id).toBe("42");
  });

  it("orders queued operations topologically by dependency before push", async () => {
    const parent = await enqueueSyncOperation({
      entityType: "match",
      entityId: "tmp_match_1",
      clientTempId: "tmp_match_1",
      operation: "CREATE",
      userId: "user-1",
      payload: { match_type: "singles" },
    });

    const child = await queueOfflineScoreEvent({
      userId: "user-1",
      matchId: "tmp_match_1",
      eventUuid: "ev-uuid-1",
      type: "rally",
      winner: 0,
      seq: 1,
      baseVersion: 1,
      dependsOnOperationId: parent.id,
    });

    // Pass child before parent intentionally; sorter must put parent first
    const ordered = sortOperationsByDependency([child, parent]);
    expect(ordered.map((o) => o.id)).toEqual([parent.id, child.id]);
  });

  it("computes bounded exponential backoff with jitter and distinguishes permanent errors", () => {
    const d0 = computeNextRetryDelayMs(0, () => 0.5);
    const d1 = computeNextRetryDelayMs(1, () => 0.5);
    const d2 = computeNextRetryDelayMs(2, () => 0.5);
    expect(d0).toBe(5_000);
    expect(d1).toBe(15_000);
    expect(d2).toBe(30_000);

    expect(isPermanentSyncError("payment_verification_required")).toBe(true);
    expect(isPermanentSyncError("unauthorized")).toBe(true);
    expect(isPermanentSyncError("server_error", 503)).toBe(false);
  });

  it("applies bootstrap datasets, incremental pull changes, and tombstones while advancing cursor", async () => {
    await applyBootstrapDatasets("user-1", 10, 1, {
      courts: [{ id: "101", tenant_id: "1", name: "Court A", version: 1 }],
      bookings: [{ id: "201", tenant_id: "1", user_id: "user-1", status: "confirmed", version: 1 }],
    });

    expect(await getStoredCursor("user-1")).toBe(10);
    expect((await getCachedRecord("cached_courts", "101"))?.data.name).toBe("Court A");

    await applyPullResult(
      "user-1",
      [
        {
          sequence: 11,
          entity_type: "court",
          entity_id: "101",
          tenant_id: "1",
          version: 2,
          origin_device_id: "other-device",
          payload: { id: "101", name: "Court A (Renovated)" },
          updated_at: new Date().toISOString(),
        },
      ],
      [
        {
          sequence: 12,
          entity_type: "booking",
          entity_id: "201",
          version: 2,
          deleted_at: new Date().toISOString(),
        },
      ],
      12,
      1,
    );

    expect(await getStoredCursor("user-1")).toBe(12);
    expect((await getCachedRecord("cached_courts", "101"))?.data.name).toBe("Court A (Renovated)");
    expect(await getCachedRecord("cached_bookings", "201")).toBeUndefined();
  });

  it("protects unsynced work during cache pruning and safe logout", async () => {
    // Seed an old synced club + a pending offline booking
    const db = getOfflineDb();
    await upsertCachedRecords("cached_clubs", [
      { localId: "club-old", serverId: "club-old", syncStatus: "synced", data: { id: "club-old" } },
    ]);
    await db.cached_clubs.update("club-old", { updatedAt: "2020-01-01T00:00:00.000Z" });

    const pending = await queueProvisionalBooking({
      userId: "user-1",
      clubId: "club-1",
      courtId: "court-1",
      startsAt: "2026-12-21T10:00:00Z",
      endsAt: "2026-12-21T11:00:00Z",
    });

    const pruned = await pruneStaleCache(1000);
    expect(pruned).toBe(1);
    expect(await getCachedRecord("cached_clubs", "club-old")).toBeUndefined();
    expect(await getCachedRecord("cached_bookings", pending.localId)).toBeDefined();

    // Logout safety check detects pending work
    const check = await checkUnsyncedWorkForUser("user-1");
    expect(check.hasUnsyncedWork).toBe(true);
    expect(check.pendingCount).toBe(1);

    // Safe logout clears synced user cache but preserves quarantined pending operation
    await upsertCachedRecords("cached_users", [
      {
        localId: "current_me",
        serverId: "user-1",
        userId: "user-1",
        syncStatus: "synced",
        data: { id: "user-1" },
      },
    ]);
    await clearSensitiveCacheOnLogout("user-1", { discardPending: false });

    expect(await getCachedRecord("cached_users", "current_me")).toBeUndefined();
    expect(await db.sync_queue.get(pending.operation.id)).toBeDefined();
  });

  it("enforces cross-tab leader lock, offline session TTL, upload caps, and Organizer Run Console queueing", async () => {
    // 1. Cross-tab leader lock prevents concurrent overlap
    let secondAcquired = true;
    await withSyncLeaderLock(async () => {
      const nested = await withSyncLeaderLock(async () => "nope");
      secondAcquired = nested.acquired;
      return "ok";
    });
    expect(secondAcquired).toBe(false);

    // 2. Offline session TTL tracking
    await touchOfflineSession("org-1", 72);
    expect(await isOfflineSessionExpired("org-1")).toBe(false);
    const db = getOfflineDb();
    await db.sync_metadata.put({
      key: "offline_session_expires_at:org-1",
      value: "2020-01-01T00:00:00.000Z",
      updatedAt: new Date().toISOString(),
    });
    expect(await isOfflineSessionExpired("org-1")).toBe(true);

    // 3. Organizer Run Console mutations queue cleanly
    const partOp = await queueOrganizerParticipantAction({
      userId: "org-1",
      sessionId: "sess-1",
      participantId: "part-1",
      checkInStatus: "checked_in",
      queueState: "resting",
    });
    const matchOp = await queueOrganizerOpenPlayMatchAction({
      userId: "org-1",
      sessionId: "sess-1",
      matchId: "match-1",
      status: "completed",
      score: "11-5",
      winnerSide: 0,
    });
    const sessOp = await queueOrganizerSessionUpdate({
      userId: "org-1",
      sessionId: "sess-1",
      status: "in_progress",
    });

    expect(partOp.entityType).toBe("open_play_participant");
    expect(matchOp.entityType).toBe("open_play_match");
    expect(sessOp.entityType).toBe("open_play_session");

    // 4. Offline attachment upload queueing & 5 MB size cap
    const smallBlob = new Blob(["fake-png-bytes"], { type: "image/png" });
    const upload = await enqueuePendingUpload({
      userId: "org-1",
      entityType: "booking_receipt",
      entityId: "42",
      file: smallBlob,
      fileName: "receipt.png",
    });
    expect(upload.status).toBe("pending");

    const oversizedBlob = new Blob([new Uint8Array(5 * 1024 * 1024 + 10)], { type: "image/png" });
    await expect(
      enqueuePendingUpload({
        userId: "org-1",
        entityType: "booking_receipt",
        file: oversizedBlob,
        fileName: "too-big.png",
      }),
    ).rejects.toThrow(/5 MB/);
  });
});
