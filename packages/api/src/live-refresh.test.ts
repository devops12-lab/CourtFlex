import { describe, expect, it } from "vitest";
import { liveRefreshInterval } from "./open-play-hooks";

describe("liveRefreshInterval", () => {
  it("is quick while playing, slow before the start and stops at the end", () => {
    expect(liveRefreshInterval({ live: true, over: false }, false)).toBe(5_000);
    expect(liveRefreshInterval({ live: false, over: false }, false)).toBe(30_000);
    expect(liveRefreshInterval({ live: false, over: true }, false)).toBe(false);
  });

  it("keeps trying, less often, while the server can't be reached", () => {
    expect(liveRefreshInterval({ live: true, over: false }, true)).toBe(10_000);
    // Nothing loaded yet: the page shows its own "Try again".
    expect(liveRefreshInterval(undefined, true)).toBe(false);
  });
});
