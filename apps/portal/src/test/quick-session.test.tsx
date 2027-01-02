import type { OpenPlaySession } from "@courtflex/api";
import { CreateSession, SessionRequestNote } from "@courtflex/features";
import { ToastProvider } from "@courtflex/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { type ComponentProps } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const court = { id: "7", name: "Court 1", indoor_outdoor: "indoor", price: "500.00" };
/** How many of the venue's own courts are free; the rest are taken. */
let freeCourts = 1;
const sent: Array<Record<string, unknown>> = [];

/** The venue's own courts, a search with one booked court at the second venue, and a refused save. */
function serve() {
  const venue = { address: "1 Rizal Street", city: "Lucena", distance_km: null };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      if (init?.method === "POST") {
        sent.push(JSON.parse(String(init.body)) as Record<string, unknown>);
        return new Response(
          JSON.stringify({ message: "Taken.", errors: { court_ids: ["Court 1 was just taken."] } }),
          { status: 422, headers: { "Content-Type": "application/json" } },
        );
      }
      const data = url.includes("court-search")
        ? {
            venues: [
              {
                id: "3",
                name: "Ask Club",
                ...venue,
                courts: [{ ...court, booked: false, needs_approval: true }],
              },
              {
                id: "4",
                name: "Booked Club",
                ...venue,
                courts: [{ ...court, id: "8", name: "Court 9", booked: true, needs_approval: false }],
              },
            ],
            page: 1,
            has_more: false,
          }
        : url.includes("court-options")
          ? [
              { ...court, available: true, reason: null },
              ...["Court 2", "Court 3"].map((name, i) => ({
                ...court,
                id: `${9 + i}`,
                name,
                available: i + 2 <= freeCourts,
                reason: i + 2 <= freeCourts ? null : "Taken 6 to 8 PM.",
              })),
            ]
          : [];
      return new Response(JSON.stringify({ data }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }),
  );
}

// These fill in the whole form, which takes a while when every test file runs at once.
vi.setConfig({ testTimeout: 20_000 });

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
});
beforeEach(() => {
  sent.length = 0;
  freeCourts = 1;
  serve();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const next = () => fireEvent.click(screen.getByRole("button", { name: "Next" }));

function open(props: Partial<ComponentProps<typeof CreateSession>> = {}) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ToastProvider>
        <CreateSession
          hosts={[{ type: "personal", id: "12", name: "Pat Player" }]}
          casualOnly
          onDone={() => undefined}
          onCancel={() => undefined}
          {...props}
        />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

const atVenue = (needsApproval: boolean) => ({
  hosts: [{ type: "venue" as const, id: "3", name: "Ask Club" }],
  ownVenue: { id: "3", name: "Ask Club", needsApproval },
  casualOnly: false,
});

describe("hosting in four steps", () => {
  it("sends a free court for approval, and goes back to the courts when it was just taken", async () => {
    open();
    next();
    next();
    expect(screen.getByRole("alert").textContent).toBe("Pick at least one court.");
    fireEvent.click(await screen.findByRole("checkbox", { name: /Court 1/ }));
    next();
    next();
    fireEvent.click(screen.getByRole("button", { name: "Send for approval" }));

    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Court 1 was just taken."));
    expect(sent[0]).toMatchObject({
      organizer_type: "personal",
      venue_id: "3",
      court_ids: ["7"],
      fee: "0",
      capacity: 6,
      is_ranked: false,
      play_mode: "doubles",
      target_score: 11,
    });
    expect(screen.getByRole("heading", { level: 2, name: "Where?" })).toBeTruthy();
    expect(await screen.findByRole("checkbox", { name: /Court 1/ })).toHaveProperty("checked", false);
  });

  it("publishes on a court the host booked, and keeps to one venue", async () => {
    open();
    next();
    fireEvent.click(await screen.findByRole("checkbox", { name: /Court 1/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Court 9/ }));
    expect(screen.getByRole("checkbox", { name: /Court 1/ })).toHaveProperty("checked", false);
    next();
    next();
    expect(screen.getByRole("button", { name: "Publish" })).toBeTruthy();
  });

  it.each([
    ["the owner", false, "Publish"],
    ["staff", true, "Send for approval"],
  ])("shows %s the venue's own free courts", async (_who, needsApproval, button) => {
    open(atVenue(needsApproval));
    next();
    fireEvent.click(await screen.findByRole("checkbox", { name: /Court 1/ }));
    expect(screen.queryByRole("checkbox", { name: /Court 2/ })).toBeNull();
    next();
    next();
    expect(screen.getByRole("button", { name: button })).toBeTruthy();
  });

  it("drops the courts when the time changes", async () => {
    open(atVenue(false));
    next();
    fireEvent.click(await screen.findByRole("checkbox", { name: /Court 1/ }));
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    fireEvent.change(screen.getByLabelText("Starts"), { target: { value: "480" } });
    next();
    expect(await screen.findByRole("checkbox", { name: /Court 1/ })).toHaveProperty("checked", false);
  });

  it("has four steps, with nothing hidden and no way to a longer form", async () => {
    open();
    const steps = within(screen.getByRole("navigation", { name: "Steps" })).getAllByRole("button");
    expect(steps.map((b) => b.getAttribute("aria-label"))).toEqual([
      "Step 1: When",
      "Step 2: Where",
      "Step 3: Play",
      "Step 4: Details",
    ]);
    const nothingHidden = () => {
      expect(document.querySelector("details, dialog")).toBeNull();
      expect(screen.queryByText(/^(More|Advanced) (options|settings|styles)/)).toBeNull();
    };
    nothingHidden();
    next();
    fireEvent.click(await screen.findByRole("checkbox", { name: /Court 1/ }));
    nothingHidden();
    // What a player's own account can't use isn't there at all.
    expect(screen.queryByRole("radio", { name: /Somewhere else/ })).toBeNull();
    next();
    nothingHidden();
    next();
    nothingHidden();
    expect(screen.queryByRole("checkbox", { name: /rankings/ })).toBeNull();
    expect(screen.queryByLabelText("Members pay")).toBeNull();
  });

  it("shows what doesn't apply yet, with the reason", async () => {
    open();
    expect(screen.getByLabelText("How many dates")).toHaveProperty("disabled", true);
    next();
    fireEvent.click(await screen.findByRole("checkbox", { name: /Court 1/ }));
    next();
    expect(screen.getByRole("checkbox", { name: /Split the courts by level/ })).toHaveProperty(
      "disabled",
      true,
    );
    expect(screen.getByText(/Pick two or more courts/)).toBeTruthy();
    expect(screen.getAllByText("Choose a bracket first.").length).toBeGreaterThan(0);
    const longestWait = () => screen.getByRole("radio", { name: /^Longest wait/ });
    expect(longestWait().closest("fieldset")).toHaveProperty("disabled", false);
    fireEvent.click(screen.getByRole("radio", { name: /^Singles/ }));
    expect(longestWait().closest("fieldset")).toHaveProperty("disabled", true);
    next();
    expect(screen.getByLabelText("Time to pay")).toHaveProperty("disabled", true);
    fireEvent.change(screen.getByLabelText("Fee per player"), { target: { value: "150" } });
    expect(screen.getByLabelText("Time to pay")).toHaveProperty("disabled", false);
  });
});

describe("choosing how to play", () => {
  async function toPlay(courts = [/Court 1/]) {
    open(atVenue(false));
    next();
    for (const name of courts) fireEvent.click(await screen.findByRole("checkbox", { name }));
    next();
  }
  const publish = async () => {
    next();
    fireEvent.click(screen.getByRole("button", { name: "Publish" }));
    await waitFor(() => expect(sent).toHaveLength(1));
    return sent[0];
  };

  it.each([
    [/^Mix partners/, { play_mode: "doubles", team_mode: "ad_hoc", match_format: "round_robin" }],
    [/^Fixed partners/, { play_mode: "doubles", team_mode: "fixed_partners" }],
    [/^Winners stay/, { team_mode: "ad_hoc", match_format: "winners_stay", max_consecutive_games: null }],
    [/^Singles/, { play_mode: "singles", team_mode: "ad_hoc" }],
  ])("sends %s", async (name, settings) => {
    await toPlay();
    fireEvent.click(screen.getByRole("radio", { name }));
    expect(await publish()).toMatchObject({
      ...settings,
      group_setup: null,
      playoff_config: { enabled: false },
    });
  });

  it("sends who plays next, the score and the details typed", async () => {
    await toPlay();
    fireEvent.click(screen.getByRole("radio", { name: /^Longest wait/ }));
    fireEvent.click(screen.getByRole("radio", { name: "15" }));
    fireEvent.click(screen.getByRole("radio", { name: "1 point" }));
    next();
    fireEvent.change(screen.getByLabelText("Rules (optional)"), { target: { value: "Be on time." } });
    fireEvent.click(screen.getByRole("radio", { name: /^You approve/ }));
    fireEvent.change(screen.getByLabelText("Guests each player can bring"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({
      status: "draft",
      match_format: "fair_queue",
      target_score: 15,
      win_by: 1,
      rules: "Be on time.",
      join_rules: { approval: "manual", waitlist: "automatic", guests_per_player: 2, payment_hours: null },
    });
  });

  it("counts teams in the bracket, starts it by itself after three games, and explains it", async () => {
    await toPlay();
    fireEvent.click(screen.getByRole("radio", { name: /^Fixed partners/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Top 4 teams" }));
    // Pairs are made before the bracket, so there are no teams to choose.
    expect(screen.getByRole("radio", { name: /^I pick the teams/ }).closest("fieldset")).toHaveProperty(
      "disabled",
      true,
    );
    const how = screen.getByRole("region", { name: "How it works" }).textContent;
    expect(how).toContain("Everyone plays 3 games first.");
    expect(how).toContain("The top 4 pairs play a knockout at the end.");
    expect(await publish()).toMatchObject({
      max_qualifying_games: 3,
      playoff_config: {
        enabled: true,
        entry: "stats",
        auto_generate: true,
        qualify_mode: "top_n",
        qualify_count: 8,
      },
    });
  });

  it("goes straight to playoffs with everyone, and lets the host pick the teams", async () => {
    await toPlay();
    fireEvent.click(screen.getByRole("radio", { name: "Top 4 teams" }));
    fireEvent.click(screen.getByRole("radio", { name: /^Straight to playoffs/ }));
    fireEvent.click(screen.getByRole("radio", { name: /^I pick the teams/ }));
    expect(screen.getByLabelText("Games for each player first")).toHaveProperty("disabled", true);
    expect(await publish()).toMatchObject({
      max_qualifying_games: null,
      playoff_config: {
        entry: "straight",
        auto_generate: false,
        qualify_mode: "all_checked_in",
        qualify_count: null,
      },
    });
  });

  /** Tap a court's levels until exactly these are on. */
  const setLevels = (court: string, ...levels: string[]) => {
    const box = screen.getByRole("group", { name: court });
    for (const input of within(box).getAllByRole<HTMLInputElement>("checkbox"))
      if (input.checked !== levels.includes(input.closest("label")!.textContent)) fireEvent.click(input);
  };
  const split = () => fireEvent.click(screen.getByRole("checkbox", { name: /Split the courts by level/ }));

  it.each([
    [["Novice"], ["Beginner"], "Novice", "Beginner"],
    [["Beginner", "Novice"], ["Advanced", "Pro"], "Beginner and Novice", "Advanced and Pro"],
  ])("gives court 1 %s and court 2 %s, each with its own bracket", async (one, two, first, second) => {
    freeCourts = 2;
    await toPlay([/Court 1/, /Court 2/]);
    split();
    setLevels("Court 1", ...one);
    setLevels("Court 2", ...two);
    fireEvent.click(screen.getByRole("radio", { name: "Top 4 teams" }));
    expect(screen.getByRole("region", { name: "How it works" }).textContent).toContain(
      `${first} players have their own bracket on Court 1.`,
    );
    expect(screen.getByRole("status").textContent).toContain("Intermediate");
    const lower = (names: string[]) => names.map((n) => n.toLowerCase());
    expect(await publish()).toMatchObject({
      playoff_config: { enabled: false },
      max_qualifying_games: null,
      group_setup: {
        assignment: "automatic",
        allow_mixed: false,
        groups: [
          {
            name: first,
            levels: lower(one),
            courts: [0],
            games_per_player: 3,
            playoff_config: { enabled: true, entry: "stats", auto_generate: true, qualify_count: 8 },
          },
          { name: second, levels: lower(two), courts: [1], playoff_config: { qualify_count: 8 } },
        ],
      },
    });
  });

  it("makes one group of courts with the same levels", async () => {
    freeCourts = 3;
    await toPlay([/Court 1/, /Court 2/, /Court 3/]);
    split();
    setLevels("Court 1", "Beginner");
    setLevels("Court 2", "Novice", "Intermediate", "Advanced", "Pro");
    setLevels("Court 3", "Beginner");
    expect(screen.getByText(/Court 1 and Court 3 have the same levels/)).toBeTruthy();
    expect(await publish()).toMatchObject({
      group_setup: { groups: [{ courts: [0, 2] }, { courts: [1] }] },
    });
  });

  it("won't split into a single level or leave a court without one", async () => {
    freeCourts = 2;
    await toPlay([/Court 1/, /Court 2/]);
    split();
    setLevels("Court 1", "Beginner");
    setLevels("Court 2", "Beginner");
    expect(screen.getByRole("status").textContent).toContain("Novice, Intermediate, Advanced, and Pro");
    next();
    expect(screen.getByRole("alert").textContent).toContain("the same levels");
    setLevels("Court 2");
    next();
    expect(screen.getByRole("alert").textContent).toContain("at least one level for Court 2");
  });
});

describe("the answer to a request", () => {
  const session = {
    status: "rejected",
    status_reason: "Resurfacing",
    can_edit: true,
    can_manage: true,
    organizer: { type: "personal", id: "12", name: "Pat Player" },
    venue: { id: "3", name: "Ask Club" },
  } as unknown as OpenPlaySession;

  it("gives the host of a declined session the reason and a way to choose again", () => {
    render(
      <SessionRequestNote session={session} action={<a href="/edit">Choose another time or court</a>} />,
    );
    expect(screen.getByText("Ask Club turned this down")).toBeTruthy();
    expect(screen.getByText("“Resurfacing”")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Choose another time or court" })).toBeTruthy();
  });

  it("offers players nothing to change, and disappears once approved", () => {
    const { container, rerender } = render(
      <SessionRequestNote session={{ ...session, can_edit: false }} action={<a href="/edit">Choose</a>} />,
    );
    expect(screen.queryByRole("link")).toBeNull();
    rerender(<SessionRequestNote session={{ ...session, status: "published" }} />);
    expect(container.textContent).toBe("");
  });
});
