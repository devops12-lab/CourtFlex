import type { DashboardCourt, GroupBoard, GroupStanding, MatchDetail } from "@courtflex/api";
import {
  blankGroup,
  EndMatchEarly,
  GroupBoardTable,
  GroupCard,
  LiveCourtGrid,
  MatchClock,
  type GroupDraft,
} from "@courtflex/features";
import { ToastProvider } from "@courtflex/ui";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

// jsdom has no native dialogs.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const court = (more: Partial<DashboardCourt>): DashboardCourt => ({
  court_id: "1",
  court_name: "Court 1",
  status: "available",
  current_match: null,
  ...more,
});

const team = (...names: string[]) => names.map((name) => ({ id: name, name, avatar_url: null }));

function showCourt(c: DashboardCourt, onPickPlayers = vi.fn()) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ToastProvider>
        <LiveCourtGrid
          courts={[c]}
          manage
          sessionId="9"
          groups={[]}
          waitingFor={() => 8}
          playersPerMatch={4}
          onPickPlayers={onPickPlayers}
          now={Date.parse("2026-12-29T10:21:00Z")}
        />
      </ToastProvider>
    </QueryClientProvider>,
  );
}

const inPlay = (more: Partial<DashboardCourt> = {}) =>
  court({
    status: "in_play",
    current_match: {
      id: "5",
      team_a: team("Ana Cruz", "Ben Lim"),
      team_b: team("Cara Uy", "Dan Go"),
      score: "9-8",
      status: "in_progress",
      started_at: "2026-12-29T10:00:00Z",
      duration_minutes: null,
      round_number: 3,
      rules: { target: 11, win_by: 2, best_of: 1, scoring: "rally", cap: 15, time_limit_minutes: 20 },
    },
    ...more,
  });

describe("a live-scored match started offline", () => {
  const isOnline = (online: boolean) => vi.spyOn(navigator, "onLine", "get").mockReturnValue(online);
  afterEach(() => vi.restoreAllMocks());

  it("takes the score on the card, because it has no live scorer yet", () => {
    isOnline(false);
    showCourt(inPlay({ scoring_mode: "live_scorer" }));
    expect(screen.getByLabelText("Ana & Ben score")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Record Result" })).toBeTruthy();
  });

  it("waits for the live scorer when online", () => {
    isOnline(true);
    showCourt(inPlay({ scoring_mode: "live_scorer" }));
    expect(screen.queryByRole("button", { name: "Record Result" })).toBeNull();
  });
});

describe("stopping a court", () => {
  it("offers no players on a paused court and says why it is paused", () => {
    showCourt(court({ status: "paused", hold_reason: "Wet floor" }));
    expect(screen.getAllByText("Paused").length).toBeGreaterThan(0);
    expect(screen.getByText("Wet floor")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Assign Players" })).toBeNull();
  });

  it("says when a court stops after its match", () => {
    showCourt(inPlay({ hold_status: "closed" }));
    expect(screen.getByText("Closed after this match.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Queue Next" })).toHaveProperty("disabled", true);
  });

  it("sends the new status and reason", async () => {
    const fetched = vi.fn(async (..._args: [RequestInfo | URL, RequestInit?]) =>
      Response.json({ success: true, message: "ok", data: {} }),
    );
    vi.stubGlobal("fetch", fetched);
    showCourt(court({}));
    fireEvent.click(screen.getByRole("button", { name: "Change the status of Court 1" }));
    fireEvent.click(screen.getByRole("radio", { name: /Unavailable/ }));
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: " Broken net " } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(fetched.mock.calls.some(([, init]) => init?.method === "PATCH")).toBe(true));
    const [url, init] = fetched.mock.calls.find(([, i]) => i?.method === "PATCH")!;
    expect(String(url)).toMatch(/\/open-play\/9\/courts\/1\/status$/);
    expect(JSON.parse(String(init!.body))).toEqual({ status: "maintenance", reason: "Broken net" });
  });

  it("shows the round, the rules and that time is up", () => {
    showCourt(inPlay());
    expect(screen.getByText("Round 3 · Played to 11, win by 2, cap 15")).toBeTruthy();
    expect(screen.getByText("Time's up · 21 min")).toBeTruthy();
  });
});

describe("match time limit", () => {
  const match = (points: [number, number], minutesAgo: number) =>
    ({
      teams: [team("Ana Cruz"), team("Ben Lim")],
      started_at: new Date(Date.now() - minutesAgo * 60_000).toISOString(),
      format: { target: 11, win_by: 2, best_of: 1, scoring: "rally", time_limit_minutes: 15 },
      score: points.join("-"),
      state: { games: [{ points, winner: null }], current: 0, games_won: [0, 0] },
    }) as unknown as MatchDetail;

  it("names the leader once time is up, and never picks one itself", () => {
    const onPick = vi.fn();
    render(<EndMatchEarly m={match([7, 9], 16)} pending={false} disabled={false} onPick={onPick} />);
    expect(screen.getByRole("status").textContent).toMatch(/Time's up.*Ben lead 7-9/);
    expect(onPick).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Ben won" }));
    expect(onPick).toHaveBeenCalledWith(1);
  });

  it("asks for one more point when the score is level", () => {
    render(<EndMatchEarly m={match([9, 9], 16)} pending={false} disabled={false} onPick={vi.fn()} />);
    expect(screen.getByText(/The score is level/)).toBeTruthy();
  });

  it("counts up and changes to time's up on its own", () => {
    vi.useFakeTimers();
    render(<MatchClock startedAt={new Date(Date.now() - 299_000).toISOString()} limitMinutes={5} />);
    expect(screen.getByRole("timer").textContent).toBe("4:59");
    act(() => void vi.advanceTimersByTime(2_000));
    expect(screen.getByText("Time's up")).toBeTruthy();
  });
});

describe("group standings", () => {
  const row = (rank: number, more: Partial<GroupStanding>): GroupStanding => ({
    rank,
    games: 2,
    wins: 1,
    losses: 1,
    win_pct: 50,
    points_for: 20,
    points_against: 18,
    point_diff: 2,
    qualified: null,
    ...more,
  });
  const board = (more: Partial<GroupBoard>): GroupBoard => ({
    group_id: "1",
    name: "Beginner",
    stage: "qualifying",
    tie_breakers: ["win_pct", "head_to_head"],
    teams: [],
    players: [],
    ...more,
  });

  it("lists fixed partners as one team", () => {
    render(
      <GroupBoardTable
        board={board({ teams: [row(1, { name: "Pair 1", players: team("Ana", "Ben"), qualified: true })] })}
      />,
    );
    expect(screen.getByRole("columnheader", { name: "Team" })).toBeTruthy();
    expect(screen.getByText("Playoff place")).toBeTruthy();
    expect(screen.getByText(/Ranked by win rate, then matches between the tied sides/)).toBeTruthy();
  });

  it("keeps a moved player's results and says so", () => {
    render(
      <GroupBoardTable board={board({ players: [row(1, { player: team("Ana")[0], has_moved: true })] })} />,
    );
    expect(screen.getByText("Moved to another group")).toBeTruthy();
  });
});

describe("group playoff settings", () => {
  function Card({
    fixedPartners = false,
    onDraft,
  }: {
    fixedPartners?: boolean;
    onDraft: (g: GroupDraft) => void;
  }) {
    const [group, setGroup] = useState(blankGroup("Beginner", ["beginner"], ["1"]));
    return (
      <GroupCard
        group={group}
        index={0}
        courts={[{ id: "1", name: "Court 1" }]}
        taken={new Set(["1"])}
        disabled={false}
        error={() => undefined}
        fixedPartners={fixedPartners}
        onChange={(patch) => {
          const next = { ...group, ...patch };
          setGroup(next);
          onDraft(next);
        }}
        onRemove={() => undefined}
      />
    );
  }

  it("is off at first, and doubles players must say how partners are made", () => {
    const onDraft = vi.fn();
    render(<Card onDraft={onDraft} />);
    expect(screen.queryByLabelText("Playoff partners")).toBeNull();
    fireEvent.click(screen.getByLabelText("Finish this group with playoffs"));
    expect(screen.getByLabelText("Playoff partners")).toHaveProperty("value", "");
    fireEvent.change(screen.getByLabelText("Playoff partners"), { target: { value: "ranked" } });
    expect(onDraft.mock.lastCall![0].playoff_config).toMatchObject({
      enabled: true,
      qualify_count: 8,
      format: "single_elimination",
      pairing_strategy: "ranked",
    });
  });

  it("doesn't ask fixed partners how teams are made", () => {
    render(<Card fixedPartners onDraft={vi.fn()} />);
    fireEvent.click(screen.getByLabelText("Finish this group with playoffs"));
    expect(screen.queryByLabelText("Playoff partners")).toBeNull();
  });
});
