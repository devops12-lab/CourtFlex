import type { TournamentInput } from "@courtflex/api";
import { setOfflineSyncEnabled } from "@courtflex/api";
import { TournamentWizard } from "@courtflex/features";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const sent = vi.fn<(input: TournamentInput) => void>();
let refusal: Record<string, string[]> | null = null;

beforeAll(() => {
  // There is no IndexedDB here. Creating one offline is covered by the API tests.
  setOfflineSyncEnabled(false);
  Element.prototype.scrollIntoView = vi.fn();
});
beforeEach(() => {
  sent.mockClear();
  refusal = null;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST" && String(url).includes("/tournaments")) {
        sent(JSON.parse(String(init.body)) as TournamentInput);
        if (refusal)
          return new Response(JSON.stringify({ message: "Check the form.", errors: refusal }), {
            status: 422,
          });
      }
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
const type = (label: string, value: string, scope: ReturnType<typeof within> | typeof screen = screen) =>
  fireEvent.change(scope.getByLabelText(label), { target: { value } });
const card = (name: string) => within(screen.getByRole("region", { name }));

/** Opens the wizard and fills it in up to the players, with two courts somewhere else. */
function upToPlayers() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <TournamentWizard
        hosts={[{ type: "personal", id: "7", name: "Ana Host", venue_id: null }]}
        timeZone="Asia/Manila"
        onCreated={() => undefined}
        onCancel={() => undefined}
      />
    </QueryClientProvider>,
  );
  type("Name", "Marikina Open");
  next();
  fireEvent.click(screen.getByRole("radio", { name: /Somewhere else/ }));
  type("Venue name", "San Roque Gym");
  type("Complete address", "12 Mabini Street");
  type("City or municipality", "Marikina");
  next();
  fireEvent.click(screen.getByRole("button", { name: /Add court/ }));
  next();
}

/** Two divisions, then a finals-only court for the second, up to the review. */
function withDivisions() {
  upToPlayers();
  fireEvent.click(screen.getByRole("radio", { name: /Several divisions/ }));
  next();
  expect(screen.getByRole("alert").textContent).toMatch(/Name every division/);
  type("Division name", "Novice");
  fireEvent.click(card("Novice").getByRole("checkbox", { name: "Novice" }));
  fireEvent.click(screen.getByRole("button", { name: "Add division" }));
  type("Division name", "Championship", card("Division 2"));
  next();
  type("Format", "double_elimination", card("Championship"));
  type("Court 2", "some");
  const rule = within(screen.getByRole("group", { name: "Divisions" }));
  fireEvent.click(rule.getByRole("checkbox", { name: "Championship" }));
  next();
  next();
  type("Entry fee per team", "300", card("Championship"));
  next();
}

describe("the tournament wizard", () => {
  it("creates a double elimination without asking for a court booking", async () => {
    upToPlayers();
    expect(heading("Players and divisions")).toBeTruthy();
    next();
    fireEvent.click(screen.getByRole("radio", { name: /^Double elimination/ }));
    next();
    type("Score cap", "15");
    next();
    next();
    fireEvent.click(screen.getByRole("button", { name: "Open registration" }));
    await waitFor(() => expect(sent).toHaveBeenCalled());

    const input = sent.mock.calls[0]![0];
    expect(input).toMatchObject({
      name: "Marikina Open",
      venue_mode: "external",
      format: "double_elimination",
      grand_final_reset: true,
      capacity: 8,
      game: { target: 11, cap: 15 },
    });
    expect(input.divisions).toBeUndefined();
    expect(input.court_rules).toBeUndefined();
    // Walks through all eight steps, which is slow on a busy machine.
  }, 20_000);

  it("sends each division's own rules, and court rules by position", async () => {
    withDivisions();
    fireEvent.click(screen.getByRole("button", { name: "Open registration" }));
    await waitFor(() => expect(sent).toHaveBeenCalled());

    const input = sent.mock.calls[0]![0];
    expect(input.divisions).toMatchObject([
      { name: "Novice", levels: ["novice"], format: "single_elimination", entry_fee: "0" },
      { name: "Championship", levels: null, format: "double_elimination", entry_fee: "300" },
    ]);
    expect(input.court_rules).toMatchObject([{ court_id: 1, open: true, division_ids: [1] }]);
  }, 20_000);

  it("goes back to the step the server refused", async () => {
    refusal = { "divisions.1.format": ["This format needs at least 6 entries."] };
    withDivisions();
    fireEvent.click(screen.getByRole("button", { name: "Open registration" }));
    await waitFor(() => expect(heading("Format")).toBeTruthy());
    expect(card("Championship").getByText("This format needs at least 6 entries.")).toBeTruthy();
  }, 20_000);
});
