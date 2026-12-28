import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../client";
import { getOfflineDb, offlineRead, setOfflineSyncEnabled } from "./index";

const networkDown = () => Promise.reject(new ApiError(0, { message: "offline" }, "network"));

describe("offlineRead", () => {
  beforeEach(async () => {
    setOfflineSyncEnabled(true);
    const db = getOfflineDb();
    await db.delete();
    await db.open();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("shows the last answer for the same query when the network is down", async () => {
    const venue = { id: "1", name: "Riverside" };
    expect(await offlineRead("cached_clubs", ["club", "1"], async () => venue)).toEqual(venue);
    // The write to IndexedDB is not awaited by the reader; give it a moment.
    await new Promise((r) => setTimeout(r, 20));

    expect(await offlineRead("cached_clubs", ["club", "1"], networkDown)).toEqual(venue);
  });

  it("never answers one query with another's saved answer", async () => {
    await offlineRead("cached_clubs", ["club", "1"], async () => ({ id: "1" }));
    await new Promise((r) => setTimeout(r, 20));

    await expect(offlineRead("cached_clubs", ["club", "2"], networkDown)).rejects.toThrow("offline");
  });

  it("passes on a real server refusal instead of showing saved data", async () => {
    await offlineRead("cached_clubs", ["club", "1"], async () => ({ id: "1" }));
    await new Promise((r) => setTimeout(r, 20));

    const refused = () => Promise.reject(new ApiError(403, { message: "No access." }));
    await expect(offlineRead("cached_clubs", ["club", "1"], refused)).rejects.toThrow("No access.");
  });

  it("stores nothing when offline mode is switched off", async () => {
    setOfflineSyncEnabled(false);
    await offlineRead("cached_clubs", ["club", "1"], async () => ({ id: "1" }));
    setOfflineSyncEnabled(true);
    await new Promise((r) => setTimeout(r, 20));

    await expect(offlineRead("cached_clubs", ["club", "1"], networkDown)).rejects.toThrow("offline");
  });
});
