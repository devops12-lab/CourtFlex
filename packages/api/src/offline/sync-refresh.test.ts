import "fake-indexeddb/auto";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi, type Mock } from "vitest";
import {
  broadcastSyncEvent,
  enqueueSyncOperation,
  getOfflineDb,
  setOfflineSyncEnabled,
  syncEngine,
} from "./index";
import { SYNC_TAB_ID } from "./sync-lock";
import { syncStatusStore } from "./sync-status";

let changes: unknown[];
let queryClient: QueryClient;
let load: Mock<() => Promise<string>>;
let close: () => void;

const settle = () => new Promise((resolve) => setTimeout(resolve, 60));

beforeEach(async () => {
  changes = [];
  vi.stubGlobal("window", { location: { origin: "http://localhost" } });
  vi.stubGlobal("document", { cookie: "" });
  vi.stubGlobal("navigator", { onLine: true });
  vi.stubGlobal("fetch", async (url: URL | string, init?: RequestInit) => {
    const path = String(url);
    if (path.includes("/sync/push")) {
      const { operations } = JSON.parse(String(init?.body)) as { operations: Array<{ id: string }> };
      return Response.json({
        success: true,
        data: {
          id_mappings: {},
          results: operations.map(({ id }) => ({ id, status: "applied", entity_type: "x" })),
        },
      });
    }
    if (path.includes("/sync/pull")) {
      return Response.json({
        success: true,
        data: { changes, tombstones: [], next_cursor: 2, has_more: false, permission_version: 1 },
      });
    }
    return Response.json({
      success: true,
      data: { available: true, permission_version: 1, open_conflicts: 0, cursor: 1, datasets: {} },
    });
  });
  setOfflineSyncEnabled(true);
  const db = getOfflineDb();
  await db.delete();
  await db.open();
  syncStatusStore.update({ browserOnline: true, backendReachable: true });

  // An open screen that has just loaded.
  queryClient = new QueryClient();
  load = vi.fn(async () => "data");
  close = new QueryObserver(queryClient, { queryKey: ["screen"], queryFn: load }).subscribe(() => {});
  await settle();
  syncEngine.configure({ userId: "u1", queryClient });
});

afterEach(() => {
  close();
  syncEngine.stop();
  setOfflineSyncEnabled(null);
  vi.unstubAllGlobals();
});

it("a routine sync with nothing new leaves a screen that just loaded alone", async () => {
  expect(await syncEngine.syncNow("startup")).toBe(true);
  await settle();
  expect(load).toHaveBeenCalledTimes(1);
});

it("a routine sync still refreshes what is getting old", async () => {
  queryClient.setQueryData(["screen"], "data", { updatedAt: Date.now() - 45_000 });
  await syncEngine.syncNow("periodic");
  await settle();
  expect(load).toHaveBeenCalledTimes(2);
});

it("changes from another device refresh the screen", async () => {
  changes = [{ entity_type: "booking", entity_id: "9", version: 2, tenant_id: "1", payload: { id: "9" } }];
  await syncEngine.syncNow("periodic");
  await settle();
  expect(load).toHaveBeenCalledTimes(2);
});

it("sending saved work refreshes the screen once", async () => {
  const step = await enqueueSyncOperation({
    userId: "u1",
    entityType: "open_play_console",
    entityId: "7",
    operation: "UPDATE",
    payload: { session_id: "7" },
  });
  await syncEngine.syncNow("startup");
  await settle();
  expect((await getOfflineDb().sync_queue.get(step.id))?.status).toBe("synced");
  expect(load).toHaveBeenCalledTimes(2);
});

it.each(["reconnect", "manual"])("a %s sync always refreshes", async (reason) => {
  await syncEngine.syncNow(reason);
  await settle();
  expect(load).toHaveBeenCalledTimes(2);
});

it("the first routine sync after the server was out of reach refreshes", async () => {
  syncStatusStore.update({ backendReachable: false });
  await syncEngine.syncNow("periodic");
  await settle();
  expect(load).toHaveBeenCalledTimes(2);
});

it("another tab's sync refreshes only when it changed something", async () => {
  broadcastSyncEvent({ type: "sync_completed", userId: "u1", tabId: SYNC_TAB_ID, changed: true });
  broadcastSyncEvent({ type: "sync_completed", userId: "u1", tabId: "other", changed: false });
  await settle();
  expect(load).toHaveBeenCalledTimes(1);

  broadcastSyncEvent({ type: "sync_completed", userId: "u1", tabId: "other", changed: true });
  await settle();
  expect(load).toHaveBeenCalledTimes(2);
});
