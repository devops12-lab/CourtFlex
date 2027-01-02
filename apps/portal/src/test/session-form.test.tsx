import { CreateSession } from "@courtflex/features";
import { ToastProvider } from "@courtflex/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

interface Sent {
  path: string;
  body: Record<string, unknown>;
}
const sent: Sent[] = [];

// These fill in the whole form, which takes a while when every test file runs at once.
vi.setConfig({ testTimeout: 20_000 });

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});
beforeEach(() => {
  sent.length = 0;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST")
        sent.push({ path: String(input), body: JSON.parse(String(init.body)) as Sent["body"] });
      return new Response(JSON.stringify({ data: [] }), { status: 200 });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const next = () => fireEvent.click(screen.getByRole("button", { name: "Next" }));
const heading = (name: string) => screen.getByRole("heading", { level: 2, name });
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

function open() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ToastProvider>
        <CreateSession
          hosts={[{ type: "personal", id: "7", name: "Ana Host" }]}
          onDone={() => undefined}
          onCancel={() => undefined}
        />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

/** Up to Play, at a place that isn't on CourtFlex. */
function toPlay() {
  type("Or pick a date", new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10));
  next();
  fireEvent.click(screen.getByRole("radio", { name: /Somewhere else/ }));
  type("Venue name", "San Roque Gym");
  type("Complete address", "12 Mabini Street");
  type("City or municipality", "Marikina");
}

describe("the session form at a place that isn't on CourtFlex", () => {
  it("stays on a step until it's filled in, and says what's missing", () => {
    open();
    type("Or pick a date", "");
    next();
    expect(screen.getByRole("alert").textContent).toMatch(/Choose a date/);
    expect(heading("When do you want to play?")).toBeTruthy();
    type("Or pick a date", new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10));
    next();
    fireEvent.click(screen.getByRole("radio", { name: /Somewhere else/ }));
    next();
    expect(screen.getByRole("alert").textContent).toMatch(/Enter the venue name/);
    // Steps not reached yet can't be opened.
    expect(screen.getByRole("button", { name: "Step 4: Details" })).toHaveProperty("disabled", true);
  });

  it("publishes doubles with changing partners by default, with its levels and weekly dates", async () => {
    open();
    type("Repeat", "1");
    type("How many dates", "3");
    toPlay();
    fireEvent.click(screen.getByRole("button", { name: /Add court/ }));
    next();
    fireEvent.click(screen.getByRole("checkbox", { name: /Split the courts by level/ }));
    const boxes = within(screen.getByRole("group", { name: "Court 1" })).getAllByRole("checkbox", {
      checked: true,
    });
    boxes.forEach((box) => fireEvent.click(box));
    next();
    expect(screen.getByRole("alert").textContent).toMatch(/at least one level for Court 1/);
    boxes.forEach((box) => fireEvent.click(box));
    next();
    type("Session name", "Friday Games");
    expect(screen.getByRole("region", { name: "Check it over" }).textContent).toContain("3 dates");
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));

    await waitFor(() => expect(sent.length).toBeGreaterThan(0));
    expect(sent[0]!.body).toMatchObject({
      status: "published",
      title: "Friday Games",
      venue_mode: "external",
      play_mode: "doubles",
      team_mode: "ad_hoc",
      match_format: "round_robin",
      target_score: 11,
      win_by: 2,
      group_setup: { groups: [{ courts: [0] }, { courts: [1] }] },
    });
  });
});
