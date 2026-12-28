import type { SaveSessionInput } from "@courtflex/api";
import { SessionForm } from "@courtflex/features";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});
beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify({ data: [] }), { status: 200 })),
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
  const onSubmit = vi.fn<(input: SaveSessionInput) => void>();
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SessionForm
        hosts={[{ type: "personal", id: "7", name: "Ana Host" }]}
        venues={[]}
        pending={false}
        error={null}
        onSubmit={onSubmit}
        onCancel={() => undefined}
      />
    </QueryClientProvider>,
  );
  return onSubmit;
}

/** Fills in the steps up to the players, at a place that isn't on CourtFlex. */
function upToPlayers() {
  type("Session name", "Friday Games");
  next();
  fireEvent.click(screen.getByRole("radio", { name: /Somewhere else/ }));
  type("Venue name", "San Roque Gym");
  type("Complete address", "12 Mabini Street");
  type("City or municipality", "Marikina");
  const later = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
  type("Or pick a date", later);
}

describe("the session form", () => {
  it("stays on a step until it's filled in, and says what's missing", () => {
    open();
    next();
    expect(screen.getByRole("alert").textContent).toMatch(/Give your session a name/);
    expect(heading("Event information")).toBeTruthy();
    type("Session name", "Friday Games");
    next();
    expect(heading("Schedule and venue")).toBeTruthy();
    // Steps not reached yet can't be opened.
    expect(screen.getByRole("button", { name: "Step 8: Review" })).toHaveProperty("disabled", true);
  });

  it("publishes rotating-partner doubles by default, with its groups and weekly dates", () => {
    const onSubmit = open();
    upToPlayers();
    type("Repeats", "1");
    type("How many dates", "3");
    next();
    fireEvent.click(screen.getByRole("button", { name: /Add court/ }));
    next();
    fireEvent.click(screen.getByRole("button", { name: "Split by level" }));
    next();
    expect(screen.getByRole("alert").textContent).toMatch(/at least one court for every group/);
    fireEvent.click(screen.getAllByRole("button", { name: "Court 1" })[0]!);
    fireEvent.click(screen.getAllByRole("button", { name: "Court 2" })[1]!);
    for (let i = 0; i < 4; i++) next();
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));

    const { input, dates, cover } = onSubmit.mock.calls[0]![0];
    expect(dates).toHaveLength(2);
    expect(cover).toBeUndefined();
    expect(input).toMatchObject({
      status: "published",
      title: "Friday Games",
      venue_mode: "external",
      play_mode: "doubles",
      team_mode: "ad_hoc",
      match_format: "round_robin",
      target_score: 11,
      win_by: 2,
    });
    expect(input.group_setup?.groups.map((g) => g.courts)).toEqual([[0], [1]]);
    // Walks through all eight steps, which is slow on a busy machine.
  }, 20_000);

  it("saves a draft", () => {
    const onSubmit = open();
    upToPlayers();
    next();
    next();
    type("Guests each player can bring", "2");
    for (let i = 0; i < 4; i++) next();
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    const { input } = onSubmit.mock.calls[0]![0];
    expect(input.status).toBe("draft");
    // Everyone gets in at once unless the host says otherwise.
    expect(input.join_rules).toMatchObject({
      approval: "automatic",
      waitlist: "automatic",
      guests_per_player: 2,
      payment_hours: null,
    });
  });
});
