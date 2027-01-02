import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  forgetPageAddresses,
  learnPageAddresses,
  learnServerIds,
  pageAddress,
  pagePath,
  recordIdFor,
  subscribePageAddresses,
} from "./page-addresses";

beforeEach(() => forgetPageAddresses());

describe("page addresses", () => {
  it("learns names from anywhere in an answer and uses them for links", () => {
    learnPageAddresses({
      data: [
        {
          id: "5",
          public_path: "/sessions/friday-dinks-x7k9qp",
          court: { id: "5", public_path: "/courts/smash-1-ab12cd" },
        },
        { kind: "booking", booking_id: "9", public_path: "/bookings/bkg-abc123" },
      ],
    });

    expect(pagePath("sessions", "5")).toBe("/sessions/friday-dinks-x7k9qp");
    expect(pagePath("courts", "5")).toBe("/courts/smash-1-ab12cd");
    expect(pagePath("bookings", "9")).toBe("/bookings/bkg-abc123");
    expect(recordIdFor("sessions", "friday-dinks-x7k9qp")).toBe("5");
  });

  it("falls back to the number, and never guesses a name's number", () => {
    learnPageAddresses({ id: "7", public_path: "/players/7" });
    learnPageAddresses({ id: "8", public_path: null });

    expect(pagePath("players", "7")).toBe("/players/7");
    expect(pagePath("players", "8")).toBe("/players/8");
    expect(recordIdFor("players", "usr-unknown")).toBeUndefined();
    expect(recordIdFor("sessions", "tmp_1")).toBe("tmp_1");
    expect(pageAddress("sessions", "already-a-name")).toBe("already-a-name");
  });

  it("moves the page of a record made offline to the one the server made", () => {
    const told = vi.fn();
    const stop = subscribePageAddresses(told);
    learnServerIds({ tmp_1: "8" });
    expect(told).toHaveBeenCalledTimes(1);
    expect(recordIdFor("sessions", "tmp_1")).toBe("8");
    expect(pageAddress("sessions", "tmp_1")).toBe("8");

    learnPageAddresses({ id: "8", public_path: "/sessions/offline-night-ab12cd" });
    expect(pagePath("sessions", "tmp_1")).toBe("/sessions/offline-night-ab12cd");
    expect(recordIdFor("sessions", "tmp_2")).toBe("tmp_2");
    stop();
  });

  it("tells an open page once, when something new is learned", () => {
    const told = vi.fn();
    const stop = subscribePageAddresses(told);
    learnPageAddresses({ id: "5", public_path: "/feed/pst-abc" });
    learnPageAddresses({ id: "5", public_path: "/feed/pst-abc" });
    stop();
    learnPageAddresses({ id: "6", public_path: "/feed/pst-def" });

    expect(told).toHaveBeenCalledTimes(1);
  });

  it("leaves nothing behind after signing out", () => {
    learnPageAddresses({ id: "9", public_path: "/bookings/bkg-abc123" });
    forgetPageAddresses();

    expect(pagePath("bookings", "9")).toBe("/bookings/9");
    expect(recordIdFor("bookings", "bkg-abc123")).toBeUndefined();
  });
});
