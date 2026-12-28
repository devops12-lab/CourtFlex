import { afterEach, describe, expect, it, vi } from "vitest";
import { api, ApiError } from "./client";
import { meSchema } from "./schemas";

const browser = () => {
  vi.stubGlobal("window", { location: { origin: "http://localhost" } });
  vi.stubGlobal("document", { cookie: "" });
};

describe("requests that never get an answer", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("end with a connection message instead of waiting forever", async () => {
    vi.useFakeTimers();
    browser();
    // A connection that never answers, until the timeout aborts it.
    vi.stubGlobal(
      "fetch",
      (_url: URL, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
        }),
    );

    const call = api("/auth/login", { method: "POST", body: { email: "a@b.test", password: "x" } }).catch((e) => e);
    await vi.advanceTimersByTimeAsync(30_000);
    const error = await call;

    expect(error).toBeInstanceOf(ApiError);
    // "network", so a signed-in person keeps their offline copy instead of being signed out.
    expect((error as ApiError).kind).toBe("network");
    expect((error as ApiError).message).toMatch(/taking too long/);
  });
});

describe("too many attempts", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("says how long to wait when the server tells us", async () => {
    browser();
    vi.stubGlobal("fetch", async () =>
      Response.json({ message: "Too Many Attempts." }, { status: 429, headers: { "Retry-After": "45" } }),
    );

    await expect(api("/auth/login", { method: "POST", body: {} })).rejects.toThrow(
      "Too many attempts. Wait 45 seconds, then try again.",
    );
  });
});

describe("the signed-in account", () => {
  const me = {
    id: "1",
    name: "Cy",
    email: "cy@example.test",
    phone: null,
    avatar_url: null,
    global_roles: ["admin"],
    is_organizer: false,
    can_start_club: false,
    can_organize: false,
    has_player_profile: true,
    email_verified: true,
    needs_onboarding: false,
    needs_gender: false,
    memberships: [],
  };

  it("still reads when a field that grants nothing has a value the app doesn't know", () => {
    const parsed = meSchema.parse({ ...me, gender: "Male", auth_provider: "facebook" });

    expect(parsed.gender).toBeNull();
    expect(parsed.auth_provider).toBeUndefined();
  });

  it("drops unknown roles, permissions and memberships instead of granting them", () => {
    const parsed = meSchema.parse({
      ...me,
      global_roles: ["admin", "root"],
      memberships: [
        { club_id: "1", club_slug: "a", club_name: "A", role_key: "staff", staff_role: "cashier", permissions: ["viewBookings", "deleteEverything"] },
        { club_id: "2", club_slug: "b", club_name: "B", role_key: "emperor", permissions: [] },
      ],
    });

    expect(parsed.global_roles).toEqual(["admin"]);
    expect(parsed.memberships).toHaveLength(1);
    expect(parsed.memberships[0]).toMatchObject({ staff_role: "frontdesk", permissions: ["viewBookings"] });
  });
});
