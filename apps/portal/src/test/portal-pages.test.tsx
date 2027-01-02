import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { keepPortalOffline, lazyPage, openPage, PageSuspense, savePortalPages } from "@courtflex/features";

const missing = () => Promise.reject(new TypeError("Failed to fetch dynamically imported module"));
const online = (value: boolean) => vi.spyOn(navigator, "onLine", "get").mockReturnValue(value);

describe("pages loaded on demand", () => {
  beforeEach(() => {
    sessionStorage.clear();
    online(true);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("holds the page's place, then shows the page", async () => {
    const Page = lazyPage(async () => () => <h1>Bookings</h1>);
    render(
      <PageSuspense>
        <Page />
      </PageSuspense>,
    );
    expect(screen.getByRole("status").textContent).toContain("Loading page");
    expect(await screen.findByRole("heading", { name: "Bookings" })).toBeTruthy();
  });

  it("reloads once for a file an update removed, then stops and says so", async () => {
    const reload = vi.fn();
    void openPage(missing, reload);
    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));

    const { default: Shown } = await openPage(missing, reload);
    render(<Shown />);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert").textContent).toContain("didn't load");
  });

  it("never reloads without internet, and explains the page isn't saved", async () => {
    online(false);
    const reload = vi.fn();
    const { default: Shown } = await openPage(missing, reload);
    render(<Shown />);
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("isn't saved on this device yet");
  });

  it("never reloads when the browser blocks storage, so it can't loop", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    const reload = vi.fn();
    await openPage(missing, reload);
    expect(reload).not.toHaveBeenCalled();
  });

  it("downloads unopened pages in the background, and counts the ones preparing couldn't get", async () => {
    const unopened = vi.fn(async () => () => null);
    lazyPage(unopened);
    // Before the portal saves itself (the player app never does), preparing has nothing to add.
    expect(await savePortalPages()).toEqual({ failed: 0 });
    expect(unopened).not.toHaveBeenCalled();

    await keepPortalOffline("owner");
    expect(unopened).toHaveBeenCalledTimes(1);

    lazyPage(missing);
    expect(await savePortalPages()).toEqual({ failed: 1 });
  });

  it("never keeps a web page the server sent in place of a missing file", async () => {
    const put = vi.fn();
    vi.stubGlobal("caches", { open: async () => ({ put, match: async () => undefined }) });
    const file = (name: string) => `${window.location.origin}/owner/assets/${name}`;
    performance.getEntriesByType = () => [{ name: file("Here.js") }, { name: file("Gone.js") }] as never;
    vi.stubGlobal("fetch", async (url: string) => {
      const type = url.endsWith("Here.js") ? "text/javascript" : "text/html";
      return new Response("x", { headers: { "content-type": type } });
    });

    await keepPortalOffline("owner");

    const saved = put.mock.calls.map(([url]) => String(url));
    expect(saved).toContain(file("Here.js"));
    expect(saved).not.toContain(file("Gone.js"));
  });
});
