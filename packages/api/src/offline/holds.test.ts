import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getOfflineDb, isOfflineHolder, savedHold, setOfflineSyncEnabled, takeHold } from "./index";

const server = (status: number, body: unknown) => {
  vi.stubGlobal("window", { location: { origin: "http://localhost" } });
  vi.stubGlobal("document", { cookie: "XSRF-TOKEN=t" });
  vi.stubGlobal("fetch", async () => Response.json(body, { status }));
};

const hold = (deviceLabel: string, expiresAt: string) => ({
  device_id: "d",
  device_label: deviceLabel,
  user_id: "1",
  user_name: "Ana Cruz",
  since: "2026-12-25T08:00:00+08:00",
  expires_at: expiresAt,
});

describe("offline holds", () => {
  beforeEach(async () => {
    setOfflineSyncEnabled(true);
    const db = getOfflineDb();
    await db.delete();
    await db.open();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("lets this device run the event offline once the server gives it the hold", async () => {
    server(200, {
      success: true,
      data: {
        can_hold: true,
        held_here: true,
        hold: hold("Chrome on Android", "2999-01-01T00:00:00Z"),
        status: "taken",
      },
    });

    expect((await takeHold("u1", "open_play", "7")).heldHere).toBe(true);
    expect(await isOfflineHolder("u1", "open_play", "7")).toBe(true);
    expect(await isOfflineHolder("someone-else", "open_play", "7")).toBe(false);
  });

  it("remembers who runs it elsewhere, and doesn't let this device run it", async () => {
    server(409, {
      success: false,
      message: "Ana Cruz is running this offline on another device.",
      errors: {
        hold: [
          {
            can_hold: true,
            held_here: false,
            hold: hold("Safari on iPhone or iPad", "2999-01-01T00:00:00Z"),
          },
        ],
      },
    });

    const result = await takeHold("u1", "open_play", "7");

    expect(result.heldHere).toBe(false);
    expect(result.holder).toMatchObject({ userName: "Ana Cruz", deviceLabel: "Safari on iPhone or iPad" });
    expect((await savedHold("u1", "open_play", "7"))?.holder?.deviceLabel).toBe("Safari on iPhone or iPad");
    expect(await isOfflineHolder("u1", "open_play", "7")).toBe(false);
  });

  it("stops treating this device as the holder once the hold has lapsed", async () => {
    server(200, {
      success: true,
      data: { can_hold: true, held_here: true, hold: hold("Chrome on Windows", "2000-01-01T00:00:00Z") },
    });
    await takeHold("u1", "tournament", "3");

    expect(await isOfflineHolder("u1", "tournament", "3")).toBe(false);
  });
});
