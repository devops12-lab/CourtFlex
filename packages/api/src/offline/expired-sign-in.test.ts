import "fake-indexeddb/auto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { enqueueSyncOperation, getOfflineDb, setOfflineSyncEnabled, syncEngine } from "./index";

/** The connection check passes, then every request answers with this status. */
function serverAnswers(status: number, code: string) {
  vi.stubGlobal("window", { location: { origin: "http://localhost" } });
  vi.stubGlobal("document", { cookie: "" });
  vi.stubGlobal("navigator", { onLine: true });
  const sent = vi.fn();
  vi.stubGlobal("fetch", async (url: URL | string) => {
    if (!String(url).includes("/sync/push")) {
      return Response.json({
        success: true,
        data: { available: true, permission_version: 1, open_conflicts: 0, cursor: 1, datasets: {} },
      });
    }
    sent();
    return Response.json({ success: false, message: "Refused.", errors: [], code }, { status });
  });
  return sent;
}

const queueStep = () =>
  enqueueSyncOperation({
    userId: "u1",
    entityType: "open_play_console",
    entityId: "7",
    operation: "UPDATE",
    payload: { session_id: "7", kind: "match", match_id: "5", action: "start" },
  });

beforeEach(async () => {
  setOfflineSyncEnabled(true);
  const db = getOfflineDb();
  await db.delete();
  await db.open();
});

afterEach(() => {
  syncEngine.stop();
  setOfflineSyncEnabled(null);
  vi.unstubAllGlobals();
});

it.each([
  [401, "unauthenticated", "pending"],
  [422, "invalid_status", "failed"],
])("an answer of %i (%s) leaves unsent work %s", async (status, code, expected) => {
  const sent = serverAnswers(status, code);
  const step = await queueStep();
  syncEngine.configure({ userId: "u1" });
  await syncEngine.syncNow("test");

  expect(sent).toHaveBeenCalledOnce();
  expect((await getOfflineDb().sync_queue.get(step.id))?.status).toBe(expected);
});
