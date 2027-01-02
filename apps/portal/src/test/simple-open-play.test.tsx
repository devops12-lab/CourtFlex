import type { DashboardState, PlayoffBracketPayload, SessionDetail } from "@courtflex/api";
import { teamsFromIds } from "@courtflex/api";
import {
  blankGroup,
  type CourtLevels,
  EditSession,
  guideSteps,
  groupsFromLevels,
  howItWorks,
  levelsOfGroups,
  MatchMaker,
  noBracket,
  type PlayStyle,
  PlayoffBracketPanel,
  playStyleOf,
  playStyles,
  SessionTeamsPanel,
} from "@courtflex/features";
import { ToastProvider } from "@courtflex/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/** What the page sent, and what the server answers to a path that contains the key. */
const sent: Array<{ method: string; path: string; body: unknown }> = [];
let answers: Record<string, unknown> = {};

// These fill in the whole form, which takes a while when every test file runs at once.
vi.setConfig({ testTimeout: 20_000 });

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  // jsdom has no native dialogs.
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});
beforeEach(() => {
  sent.length = 0;
  answers = {};
  hold = null;
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input instanceof Request ? input.url : input).replace(/^.*\/api\/v1/, "");
      const method = init?.method ?? "GET";
      if (method !== "GET")
        sent.push({ method, path, body: init?.body ? JSON.parse(String(init.body)) : undefined });
      if (method !== "GET" && refuse && path.endsWith(refuse)) {
        refuse = null;
        return new Response(JSON.stringify({ message: "Pick a court for every level.", errors: {} }), {
          status: 422,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (method !== "GET" && hold && path.endsWith(hold.path)) await hold.until;
      const key = Object.keys(answers)
        .filter((k) => path.includes(k))
        .sort((a, b) => b.length - a.length)[0];
      return new Response(JSON.stringify({ data: key ? answers[key] : {} }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** The end of a path that is refused once. */
let refuse: string | null = null;
/** Answers held back until the test lets them go. */
let hold: { path: string; until: Promise<void> } | null = null;
const newClient = () => new QueryClient({ defaultOptions: { queries: { retry: false } } });
const show = (ui: ReactNode, client = newClient()) =>
  render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter>{ui}</MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

describe("ways to play", () => {
  it("reads every style back from its own settings", () => {
    for (const style of Object.keys(playStyles) as PlayStyle[])
      expect(playStyleOf(playStyles[style].settings)).toBe(style);
  });

  it("never sends winners off early", () => {
    expect(playStyles.winners.settings.max_consecutive_games).toBeNull();
  });

  it("explains the game in short sentences", () => {
    const game = { target_score: 11, win_by: 2 };
    expect(
      howItWorks({ ...playStyles.fixed.settings, ...game, bracket: { size: "4", entry: "stats", games: 3 } }),
    ).toEqual([
      "Doubles to 11, win by 2.",
      "You keep the same partner.",
      "Your pair plays a new pair every game.",
      "Nobody plays more than 2 games in a row.",
      "Everyone plays 3 games first.",
      "The top 4 pairs play a knockout at the end.",
    ]);
    expect(howItWorks({ ...playStyles.winners.settings, ...game, max_wins: 3, bracket: noBracket })).toEqual([
      "Doubles to 11, win by 2.",
      "Winners stay on the court, up to 3 wins in a row.",
    ]);
  });

  it("keeps a saved level's own settings when its courts change", () => {
    const saved = [
      { ...blankGroup("Beginner", ["beginner", "novice"], ["1"]), id: "g1", key: "g1", max_players: 8 },
      { ...blankGroup("Moonballers", ["pro"], ["2"]), id: "g2", key: "g2" },
    ];
    const levels: CourtLevels = { ...levelsOfGroups(saved), "3": ["novice", "beginner"] };
    expect(groupsFromLevels(["1", "2", "3"], levels, saved)).toMatchObject([
      { id: "g1", max_players: 8, court_ids: ["1", "3"] },
      { id: "g2", name: "Moonballers", court_ids: ["2"] },
    ]);
  });

  it("keeps the players of a level whose court takes one more", () => {
    const saved = [{ ...blankGroup("Novice", ["novice"], ["1"]), id: "g1", key: "g1", max_players: 8 }];
    expect(groupsFromLevels(["1", "2"], { "1": ["novice", "beginner"], "2": ["pro"] }, saved)).toMatchObject([
      { id: "g1", name: "Beginner and Novice", levels: ["beginner", "novice"], max_players: 8 },
      { name: "Pro", court_ids: ["2"] },
    ]);
  });

  it("makes room for a real Beginner group beside an older one that also took novices", () => {
    const saved = [{ ...blankGroup("Beginner", ["beginner", "novice"], ["1"]), id: "g1", key: "g1" }];
    const names = groupsFromLevels(["1", "2"], { "1": ["beginner", "novice"], "2": ["beginner"] }, saved).map(
      (g) => g.name,
    );
    expect(names).toEqual(["Beginner and Novice", "Beginner"]);
  });
});

describe("making a match by hand", () => {
  const names = ["Ana", "Ben", "Cara", "Dan", "Eli", "Fay"];
  function openMaker(playersPerMatch = 4, partnerPairs: string[][] | null = null) {
    const onStart = vi.fn();
    show(
      <MatchMaker
        queue={
          {
            participants: names.map((name, i) => ({
              participant_id: name,
              player: { id: `u-${name}`, name },
              position: i + 1,
              state: "waiting",
              games_played: 0,
            })),
          } as unknown as DashboardState["queue"]
        }
        courts={[]}
        upNext={[]}
        groups={[]}
        allowMixed
        partnerPairs={partnerPairs}
        open
        courtId={null}
        playersPerMatch={playersPerMatch}
        pending={false}
        onClose={vi.fn()}
        onStart={onStart}
      />,
    );
    return onStart;
  }
  const inTeam = (team: string) =>
    within(screen.getByRole("region", { name: team }))
      .getAllByRole("listitem")
      .map((li) => li.textContent);

  it("puts the first two players in Team A and the next two in Team B", () => {
    const onStart = openMaker();
    expect(screen.getByRole("status").textContent).toBe("Pick 2 players for Team A");
    tap(/^Ana/);
    tap(/^Ben/);
    expect(screen.getByRole("status").textContent).toBe("Now pick 2 players for Team B");
    tap(/^Cara/);
    tap(/^Dan/);
    expect([inTeam("Team A"), inTeam("Team B")]).toEqual([
      ["Ana", "Ben"],
      ["Cara", "Dan"],
    ]);
    tap("Add the match");
    // The server and the offline queue split the ids the same way.
    expect(teamsFromIds(onStart.mock.calls[0]![0])).toEqual({
      team_a: ["Ana", "Ben"],
      team_b: ["Cara", "Dan"],
    });
  });

  it("moves nobody when a player is taken out, and fills the empty place next", () => {
    const onStart = openMaker();
    for (const name of ["Ana", "Ben", "Cara", "Dan"]) tap(new RegExp(`^${name}`));
    tap(/^Ana/);
    expect(inTeam("Team A")).toEqual(["Empty", "Ben"]);
    expect(inTeam("Team B")).toEqual(["Cara", "Dan"]);
    tap(/^Eli/);
    tap("Add the match");
    expect(teamsFromIds(onStart.mock.calls[0]![0])).toEqual({
      team_a: ["Eli", "Ben"],
      team_b: ["Cara", "Dan"],
    });
  });

  it("takes a whole pair with one tap", () => {
    const onStart = openMaker(4, [
      ["Ana", "Dan"],
      ["Ben", "Fay"],
    ]);
    tap(/^Ben & Fay/);
    tap(/^Ana & Dan/);
    tap("Add the match");
    expect(teamsFromIds(onStart.mock.calls[0]![0])).toEqual({
      team_a: ["Ben", "Fay"],
      team_b: ["Ana", "Dan"],
    });
  });

  it("puts one player on each side in singles", () => {
    const onStart = openMaker(2);
    tap(/^Cara/);
    tap(/^Ana/);
    tap("Add the match");
    expect(teamsFromIds(onStart.mock.calls[0]![0])).toEqual({ team_a: ["Cara"], team_b: ["Ana"] });
  });
});

const player = (id: string, more = {}) => ({
  id,
  player: { id: `u-${id}`, name: id, skill_level: "all" },
  status: "registered",
  ...more,
});
const session = (more: Record<string, unknown> = {}) =>
  ({
    id: "9",
    title: "Friday dinks",
    description: "",
    status: "published",
    lifecycle_stage: "published",
    organizer: { type: "venue", id: "3", name: "Ask Club" },
    venue: { id: "3", name: "Ask Club" },
    courts: [
      { id: "1", name: "Court 1" },
      { id: "2", name: "Court 2" },
    ],
    starts_at: "2027-03-05T10:00:00.000Z",
    ends_at: "2027-03-05T12:00:00.000Z",
    capacity: 12,
    registered_count: 0,
    skill_level: "all",
    fee: "100.00",
    member_fee: "100.00",
    play_mode: "doubles",
    team_mode: "ad_hoc",
    participants: [],
    can_manage: true,
    can_edit: true,
    skill_groups: { assignment: "hybrid", allow_mixed: false, groups: [], my_group_id: null, my_options: [] },
    setup: {
      automation_mode: "full_auto",
      match_format: "round_robin",
      min_qualifying_games: null,
      max_qualifying_games: null,
      max_consecutive_games: 2,
      min_rest_minutes: 0,
      playoff_config: { enabled: true, qualify_mode: "top_n", qualify_count: 8, third_place_match: true },
      target_score: 11,
      win_by: 2,
    },
    ...more,
  }) as unknown as SessionDetail;

describe("changing a session", () => {
  const free = (...names: string[]) =>
    ["Court 1", "Court 2"].map((name, i) => ({
      id: String(i + 1),
      name,
      indoor_outdoor: "indoor",
      price: "500.00",
      available: names.includes(name),
      reason: names.includes(name) ? null : "Taken 6 to 8 PM.",
    }));
  const saveable = (more = {}) =>
    session({
      session_type: "open_play",
      rules: null,
      registration_deadline: "2027-03-05T09:00:00.000Z",
      payment_channels: [],
      host: { id: "5", name: "Ana", avatar_url: null },
      organizer: { type: "venue", id: "3", slug: "ask-club", name: "Ask Club", logo_url: null },
      venue: { id: "3", slug: "ask-club", name: "Ask Club", city: "Cebu" },
      waitlist_count: 0,
      checked_in_count: 0,
      currency: "PHP",
      members_only: false,
      status_reason: null,
      court_fee: "0.00",
      court_fee_paid: "0.00",
      my_registration: null,
      cancellation_hours: 2,
      roster: [],
      ...more,
    });
  const edit = (more = {}, props = {}) => {
    answers = {
      "court-options": free("Court 1", "Court 2"),
      "open-play/9": saveable(more),
      lifecycle: { status: "published" },
      ...answers,
    };
    const onDone = vi.fn();
    show(<EditSession session={saveable(more)} onDone={onDone} onCancel={vi.fn()} {...props} />);
    return onDone;
  };
  const go = (step: string) => tap(new RegExp(`^Step \\d: ${step}`));
  const saved = async (count = 1) => {
    await waitFor(() => expect(sent).toHaveLength(count));
    return sent.at(-1);
  };

  it("opens any of the four steps, and saves only the field that changed", async () => {
    edit();
    expect(screen.getByRole("button", { name: "Save changes" })).toHaveProperty("disabled", true);
    for (const step of ["Where", "Play", "Details", "When"]) {
      go(step);
      expect(document.querySelector("details, dialog")).toBeNull();
      expect(screen.getByRole("button", { name: "Save changes" })).toBeTruthy();
    }
    go("Details");
    fireEvent.change(screen.getByLabelText("Session name"), { target: { value: "Saturday dinks" } });
    go("Play");
    tap("Save changes");
    expect(await saved()).toEqual({
      method: "PATCH",
      path: "/open-play/9",
      body: { title: "Saturday dinks" },
    });
  });

  it.each([
    ["a venue's own session", {}, {}],
    [
      "a club session, split by level",
      {
        organizer: { type: "community", id: "4", slug: "c", name: "Club", logo_url: null },
        member_fee: "0.00",
      },
      { dupr: { available: true } },
    ],
  ])("has an explanation in the guide for every input: %s", (_, more, extra) => {
    edit({ ...more, ...extra });
    const known = new Set(guideSteps("form", "organizer").flatMap((s) => s.on));
    // Headings around inputs that each have their own explanation.
    const headings = ["About section", "Players section", "Fee section", "Rankings section"];
    const seen = new Set<string>();
    for (const step of ["When", "Where", "Play", "Details"]) {
      go(step);
      if (step === "Play") {
        const split = screen.getByRole("checkbox", { name: /Split the courts by level/ });
        if (!(split as HTMLInputElement).checked) fireEvent.click(split);
      }
      for (const el of document.querySelectorAll("form [data-guide]"))
        seen.add(el.getAttribute("data-guide")!);
      // Nothing to fill in may be outside a marked part.
      for (const input of document.querySelectorAll("form :is(input, select, textarea)"))
        expect(input.closest("[data-guide]:not(section)"), input.outerHTML).not.toBeNull();
    }
    expect([...seen].filter((name) => !known.has(name) && !headings.includes(name))).toEqual([]);
    expect(seen.has("Levels on each court")).toBe(true);
  });

  it("keeps settings the form doesn't ask about", async () => {
    const setup = { ...session().setup!, score_cap: 15, time_limit_minutes: 20, min_rest_minutes: 5 };
    edit({ setup: { ...setup, automation_mode: "semi_auto" } });
    go("Play");
    expect(screen.getByRole("region", { name: "How it works" }).textContent).toContain(
      "The first to 15 wins",
    );
    fireEvent.click(screen.getByRole("radio", { name: "1 point" }));
    tap("Save changes");
    expect((await saved())?.body).toEqual({ win_by: 1 });
  });

  it("keeps the same number of teams, and the other bracket settings, when doubles becomes singles", async () => {
    edit();
    go("Play");
    fireEvent.click(screen.getByRole("radio", { name: /^Singles/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Top 4 players" }));
    fireEvent.click(screen.getByRole("radio", { name: /^By stats/ }));
    tap("Save changes");
    expect((await saved())?.body).toMatchObject({
      play_mode: "singles",
      playoff_config: { qualify_count: 4, third_place_match: true },
    });
  });

  it("moves the bracket to each level when the courts are split", async () => {
    edit();
    go("Play");
    fireEvent.click(screen.getByRole("radio", { name: /^By stats/ }));
    fireEvent.click(screen.getByRole("radio", { name: "Top 4 teams" }));
    fireEvent.click(screen.getByRole("checkbox", { name: /Split the courts by level/ }));
    tap("Save changes");
    expect(await saved(2)).toMatchObject({
      method: "PUT",
      path: "/open-play/9/groups",
      body: {
        assignment: "automatic",
        groups: [
          {
            name: "Beginner and Novice",
            court_ids: ["1"],
            playoff_config: { enabled: true, qualify_count: 8 },
          },
          { name: "Intermediate, Advanced, and Pro", court_ids: ["2"] },
        ],
      },
    });
  });

  it("says so when only a part saved, and sends just the rest the next time", async () => {
    refuse = "/groups";
    const onDone = edit();
    fireEvent.change(screen.getByLabelText("Starts"), { target: { value: "1140" } });
    go("Play");
    fireEvent.click(screen.getByRole("checkbox", { name: /Split the courts by level/ }));
    tap("Save changes");
    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toBe(
        "Some of your changes were saved. This one wasn't: Pick a court for every level.",
      ),
    );
    expect(sent.map((s) => s.method)).toEqual(["PATCH", "PUT"]);
    expect(onDone).not.toHaveBeenCalled();
    tap("Save changes");
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(sent.map((s) => s.method)).toEqual(["PATCH", "PUT", "PUT"]);
  });

  it("names the court that isn't free at a new time", async () => {
    answers = { "court-options": free("Court 1") };
    edit();
    fireEvent.change(screen.getByLabelText("Starts"), { target: { value: "480" } });
    go("Where");
    expect(await screen.findByRole("checkbox", { name: /Court 2/ })).toHaveProperty("checked", true);
    go("When");
    tap("Save changes");
    expect(screen.getByRole("alert").textContent).toContain("Court 2 isn't free then.");
    fireEvent.click(screen.getByRole("checkbox", { name: /Court 2/ }));
    tap("Save changes");
    expect((await saved())?.body).toMatchObject({
      starts_at: "2027-03-05T00:00:00.000Z",
      ends_at: "2027-03-05T02:00:00.000Z",
      court_ids: ["1"],
    });
  });

  it("shows locked answers with the reason once matches run", () => {
    edit({ status: "live", team_mode: "fixed_partners" });
    go("Play");
    expect(screen.getAllByText("Matches have started, so this can't change.").length).toBeGreaterThan(0);
    expect(screen.getByRole("radio", { name: /^Fixed partners/ })).toHaveProperty("checked", true);
    expect(screen.getByRole("radio", { name: /^Singles/ }).closest("fieldset")).toHaveProperty(
      "disabled",
      true,
    );
  });

  it("still publishes a draft", async () => {
    const onDone = edit({ lifecycle_stage: "draft" });
    tap("Publish");
    expect((await saved())?.path).toContain("/open-play/9");
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });
});

describe("pairing players", () => {
  it("pairs the first player tapped with the second", async () => {
    answers = { "/teams": [] };
    show(
      <SessionTeamsPanel
        session={session({
          team_mode: "fixed_partners",
          participants: ["Ana", "Ben", "Cara"].map((n) => player(n)),
        })}
        canManage
      />,
    );
    expect(await screen.findByText("3 players need a partner")).toBeTruthy();
    tap("Ana");
    expect(screen.getByRole("status").textContent).toBe("Now tap Ana's partner.");
    tap("Cara");
    await waitFor(() => expect(sent[0]?.body).toEqual({ participant_ids: ["Ana", "Cara"] }));
  });

  it("asks for a new partner when one leaves, and never offers to split a pair during play", async () => {
    const members = (...ids: string[]) =>
      ids.map((id) => ({ participant_id: id, player: { id, name: id }, status: "checked_in" }));
    answers = {
      "/teams": [
        {
          id: "1",
          name: "Team 1",
          seed: null,
          status: "active",
          complete: true,
          members: members("Ana", "Ben"),
        },
        {
          id: "2",
          name: "Team 2",
          seed: null,
          status: "active",
          complete: false,
          members: members("Cara", "Dan"),
        },
      ],
    };
    show(
      <SessionTeamsPanel
        session={session({
          status: "live",
          team_mode: "fixed_partners",
          participants: ["Ana", "Ben", "Cara"].map((n) => player(n, { status: "checked_in" })),
        })}
        canManage
      />,
    );
    expect(await screen.findByText("1 player needs a partner")).toBeTruthy();
    expect(screen.getByText("Ana & Ben")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Split/ })).toBeNull();
  });
});

describe("the bracket", () => {
  const drafts = (...teams: string[][]) =>
    ({
      competition_stage: "playoff_pending",
      format: "single_elimination",
      teams: teams.map((names, i) => ({
        id: `t${i}`,
        name: names.join(" & "),
        seed: i + 1,
        members: names.map((name, n) => ({ participant_id: `${i * 2 + n + 1}`, name })),
      })),
      winners_rounds: [],
      losers_rounds: [],
      grand_final: null,
      grand_final_reset: null,
      third_place: null,
      podium: { first: null, second: null, third: null },
    }) as unknown as PlayoffBracketPayload;
  const status = { status: { active_participants_count: 12, active_qualifying_matches: 0 }, standings: [] };

  it("asks how many go through in teams, and sends players", async () => {
    answers = { "qualifying-status": status, "playoffs/bracket": drafts() };
    show(<PlayoffBracketPanel session={session({ status: "live" })} canManage />);
    expect(await screen.findByLabelText("Who goes through?")).toHaveProperty("value", "4");
    tap("Make the bracket");
    await waitFor(() =>
      expect(sent[0]).toMatchObject({
        path: "/open-play/9/playoffs/teams",
        body: { qualify_count: 8, pairing_strategy: "balanced_seed" },
      }),
    );
  });

  it("opens a player's own level first", async () => {
    answers = { "qualifying-status": status, "playoffs/bracket": drafts() };
    const group = (id: string, name: string) => ({
      ...blankGroup(name, [], []),
      id,
      courts: [],
      player_count: 4,
      playoff_config: { enabled: true },
    });
    const live = session({
      status: "live",
      skill_groups: {
        assignment: "automatic",
        allow_mixed: false,
        my_group_id: "2",
        my_options: [],
        groups: [group("1", "Low"), group("2", "High")],
      },
    } as unknown as Partial<SessionDetail>);
    show(<PlayoffBracketPanel session={live} canManage={false} />);
    expect(screen.getByRole("button", { name: "High" }).getAttribute("aria-pressed")).toBe("true");
    expect(await screen.findByText("No bracket yet")).toBeTruthy();
  });

  it("keeps the first tap when the teams show up before the save is answered", async () => {
    let answer = () => {};
    hold = { path: "/playoffs/teams", until: new Promise((done) => (answer = done)) };
    answers = { "qualifying-status": status, "playoffs/bracket": drafts() };
    const client = newClient();
    show(<PlayoffBracketPanel session={session({ status: "live" })} canManage />, client);
    fireEvent.click(await screen.findByRole("button", { name: "Make the bracket" }));

    // A live update brings the teams first.
    answers["playoffs/bracket"] = drafts(["Ana", "Ben"], ["Cara", "Dan"]);
    await client.invalidateQueries();
    fireEvent.click(await screen.findByRole("button", { name: "Ana" }));
    answer();
    await waitFor(() => expect(client.isMutating()).toBe(0));
    await new Promise((done) => setTimeout(done, 50));
    expect(screen.getByRole("button", { name: "Ana" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("lets the host make the teams: the first two tapped are Team 1", async () => {
    answers = {
      "qualifying-status": status,
      "playoffs/bracket": drafts(["Ana", "Ben"], ["Cara", "Dan"]),
    };
    const live = session({ status: "live" });
    live.setup!.playoff_config = { enabled: true, entry: "stats", auto_generate: false, qualify_count: 8 };
    show(<PlayoffBracketPanel session={live} canManage />);
    expect((await screen.findByRole("status")).textContent).toBe("Tap the first player for Team 1.");
    for (const name of ["Dan", "Ana", "Cara"]) tap(new RegExp(`^${name}`));
    expect(screen.getByRole("button", { name: "Start the bracket" })).toHaveProperty("disabled", true);
    tap(/^Ben/);
    expect(screen.getByRole("listitem", { name: "Team 1" }).textContent).toBe("Team 1DanAna");
    tap("Start the bracket");
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[0]).toMatchObject({
      method: "PUT",
      path: "/open-play/9/playoffs/teams",
      body: {
        teams: [
          [4, 1],
          [3, 2],
        ],
      },
    });
    expect(sent[1]!.path).toBe("/open-play/9/playoffs/bracket");
  });

  it("swaps two players, then starts without a count, which would make new teams", async () => {
    answers = {
      "qualifying-status": status,
      "playoffs/bracket": drafts(["Ana", "Ben"], ["Cara", "Dan"]),
    };
    show(<PlayoffBracketPanel session={session({ status: "live" })} canManage />);
    fireEvent.click(await screen.findByRole("button", { name: "Ana" }));
    expect(screen.getByRole("button", { name: "Ben" })).toHaveProperty("disabled", true);
    tap("Dan");
    await waitFor(() =>
      expect(sent[0]).toMatchObject({
        path: "/open-play/9/playoffs/teams/swap",
        body: { participant_ids: [1, 4] },
      }),
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Start the bracket" })).toHaveProperty("disabled", false),
    );
    tap("Start the bracket");
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent[1]!.path).toBe("/open-play/9/playoffs/bracket");
    expect(sent[1]!.body ?? {}).not.toHaveProperty("qualify_count");
  });
});
