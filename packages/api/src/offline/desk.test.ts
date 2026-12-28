import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BookingDetail, CalendarDay } from "../types";
import {
  getOfflineDb,
  localBookingDetail,
  localCalendarDay,
  offlineManager,
  offlineWalkInSlots,
  recordOfflineCash,
  recordOfflineWalkIn,
  setOfflineSyncEnabled,
  unsentDeskSteps,
} from "./index";

vi.spyOn(offlineManager, "afterQueued").mockResolvedValue(undefined);

/** Court c1 open 8:00 to 12:00 UTC, booked 9:00 to 10:00. */
function day(): CalendarDay {
  return {
    date: "2026-12-28",
    opens_at: "2026-12-28T08:00:00.000Z",
    closes_at: "2026-12-28T12:00:00.000Z",
    courts: [],
    closures: [],
    blocks: [
      {
        reservation_id: "r1",
        court_id: "c1",
        reservation_type: "booking",
        starts_at: "2026-12-28T09:00:00.000Z",
        ends_at: "2026-12-28T10:00:00.000Z",
        status: "confirmed",
        label: "Ben Reyes",
        booking: {
          id: "b1",
          status: "confirmed",
          total: "400.00",
          amount_paid: "0.00",
          balance_due: "400.00",
          payment_status: "unpaid",
          currency: "PHP",
        } as BookingDetail,
      },
    ],
  };
}

const walkIn = (from: string, to: string) =>
  recordOfflineWalkIn({
    clubId: "5",
    body: { court_id: "c1", starts_at: from, ends_at: to, guest_name: "Walk In" },
    total: "400.00",
    currency: "PHP",
    player: null,
  });

describe("offline front desk", () => {
  beforeEach(async () => {
    setOfflineSyncEnabled(true);
    const db = getOfflineDb();
    await db.delete();
    await db.open();
    await offlineManager.cacheAuthenticatedUser({ id: "desk", name: "Dana Desk" });
  });

  it("offers court times from the saved day, leaving out booked time and walk-ins saved here", async () => {
    const court = { id: "c1", base_price: "400.00" };
    const free = async () =>
      (await offlineWalkInSlots("5", day(), court, 60)).filter((s) => s.available).map((s) => s.starts_at);

    expect(await free()).toEqual([
      "2026-12-28T08:00:00.000Z",
      "2026-12-28T10:00:00.000Z",
      "2026-12-28T11:00:00.000Z",
    ]);
    await walkIn("2026-12-28T10:00:00.000Z", "2026-12-28T11:00:00.000Z");
    expect(await free()).toEqual(["2026-12-28T08:00:00.000Z", "2026-12-28T11:00:00.000Z"]);
    expect((await offlineWalkInSlots("5", day(), court, 30))[0]!.price).toBe("200.00");
  });

  it("shows a walk-in made here as waiting for confirmation, with the cash taken for it", async () => {
    const booking = await walkIn("2026-12-28T10:00:00.000Z", "2026-12-28T11:00:00.000Z");
    expect(booking).toMatchObject({ status: "pending", offline_pending: true, balance_due: "400.00" });

    await recordOfflineCash({ clubId: "5", booking, amount: "150", idempotencyKey: "cash_1" });

    const block = (await localCalendarDay("5", day())).blocks.find((b) => b.reservation_id === booking.id);
    expect(block).toMatchObject({ status: "held", label: "Walk In" });
    expect(block!.booking).toMatchObject({
      amount_paid: "150.00",
      balance_due: "250.00",
      payment_status: "partially_paid",
    });

    const detail = await localBookingDetail("5", booking.id, null);
    expect(detail!.payments).toHaveLength(0);
    expect(detail!.amount_paid).toBe("150.00");
  });

  it("adds cash to a server booking and sends it after the earlier cash, each with its own key", async () => {
    const server = day().blocks[0]!.booking as BookingDetail;
    const withPayments = { ...server, payments: [] } as BookingDetail;
    await recordOfflineCash({ clubId: "5", booking: withPayments, amount: "100", idempotencyKey: "cash_1" });
    await recordOfflineCash({
      clubId: "5",
      booking: { ...withPayments, balance_due: "300.00" },
      amount: "300",
      idempotencyKey: "cash_2",
    });

    const detail = await localBookingDetail("5", "b1", withPayments);
    expect(detail).toMatchObject({
      amount_paid: "400.00",
      balance_due: "0.00",
      payment_status: "paid",
      offline_cash: 400,
    });
    expect(detail!.payments.map((p) => [p.method, p.amount])).toEqual([
      ["cash", "100.00"],
      ["cash", "300.00"],
    ]);

    const [first, second] = await unsentDeskSteps("5");
    expect(first!.op.idempotencyKey).toBe("cash_1");
    expect(second!.op.dependsOnOperationId).toBe(first!.op.id);
  });

  it("refuses cash beyond what is owed", async () => {
    const server = day().blocks[0]!.booking as BookingDetail;
    await expect(
      recordOfflineCash({ clubId: "5", booking: server, amount: "500", idempotencyKey: "cash_1" }),
    ).rejects.toThrow(/Only 400.00 is owed/);
    expect(await unsentDeskSteps("5")).toEqual([]);
  });
});
