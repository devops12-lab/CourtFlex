import { describe, expect, it } from "vitest";
import { bookingsCoverCourt, type HostCourtBooking } from "./host-booking-hooks";

const booking = (from: string, to: string, over: Partial<HostCourtBooking> = {}): HostCourtBooking => ({
  id: `${from}-${to}`,
  booking_code: "CF-1",
  venue: { id: "1", name: "Venue" },
  court: { id: "10", name: "Court 1" },
  starts_at: `2026-12-04T${from}:00+08:00`,
  ends_at: `2026-12-04T${to}:00+08:00`,
  timezone: "Asia/Manila",
  usable: true,
  problem: null,
  events: [],
  ...over,
});
const covers = (list: HostCourtBooking[]) =>
  // The form sends UTC and the server answers with an offset.
  bookingsCoverCourt(list, "10", "2026-12-04T02:00:00.000Z", "2026-12-04T04:00:00.000Z");

describe("bookingsCoverCourt", () => {
  it("accepts one booking, or several back to back in any order", () => {
    expect(covers([booking("10:00", "12:00")])).toBe(true);
    expect(covers([booking("11:00", "12:00"), booking("10:00", "11:00")])).toBe(true);
  });

  it("refuses a gap, a short booking, another court or a booking that can't be used", () => {
    expect(covers([booking("10:00", "10:30"), booking("11:00", "12:00")])).toBe(false);
    expect(covers([booking("10:00", "11:00")])).toBe(false);
    expect(covers([booking("10:00", "12:00", { court: { id: "11", name: "Court 2" } })])).toBe(false);
    expect(covers([booking("10:00", "12:00", { usable: false })])).toBe(false);
    expect(covers([])).toBe(false);
  });
});
