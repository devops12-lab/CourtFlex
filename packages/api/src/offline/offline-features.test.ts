import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canScoreOffline } from "../match-hooks";
import {
  canRunSessionOffline,
  getEligiblePendingOperations,
  getOfflineDb,
  isOfflineFeatureEnabled,
  offlineManager,
  recordOfflineCash,
  setOfflineFeaturesOff,
  setOfflineSyncEnabled,
} from "./index";

vi.spyOn(offlineManager, "afterQueued").mockResolvedValue(undefined);

describe("turning one offline feature off", () => {
  beforeEach(async () => {
    setOfflineSyncEnabled(true);
    setOfflineFeaturesOff(null);
    const db = getOfflineDb();
    await db.delete();
    await db.open();
    await offlineManager.cacheAuthenticatedUser({ id: "desk", name: "Dana Desk" });
  });
  afterEach(() => setOfflineFeaturesOff(null));

  it("stops new offline work of that kind only, and what was saved before still goes out", async () => {
    await recordOfflineCash({
      clubId: "5",
      booking: { id: "b1", balance_due: "400.00" },
      amount: "100",
      idempotencyKey: "cash_1",
    });

    setOfflineFeaturesOff(["desk"]);
    expect(isOfflineFeatureEnabled("desk")).toBe(false);
    expect(isOfflineFeatureEnabled("scoring")).toBe(true);
    expect(canScoreOffline({ events: [] })).toBe(true);
    await expect(
      recordOfflineCash({
        clubId: "5",
        booking: { id: "b1", balance_due: "300.00" },
        amount: "50",
        idempotencyKey: "cash_2",
      }),
    ).rejects.toThrow(/need the internet/);

    const waiting = await getEligiblePendingOperations("desk");
    expect(waiting.map((op) => op.idempotencyKey)).toEqual(["cash_1"]);
  });

  it("turns everything off with offline sync itself", async () => {
    setOfflineSyncEnabled(false);
    expect(canScoreOffline({ events: [] })).toBe(false);
    expect(await canRunSessionOffline("9")).toBe(false);
  });
});
