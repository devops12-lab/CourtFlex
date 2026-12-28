// Finding events, the discussion inside them, ending a session and reading its report.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as Api from "@courtflex/api";
import type { CompletionCheck, EventMessage, EventReport } from "@courtflex/api";
import {
  EndSessionSheet,
  EventDiscussion,
  EventReportView,
  noEventFilters,
  whenRange,
} from "@courtflex/features";
import { ToastProvider } from "@courtflex/ui";

const state = vi.hoisted(() => ({
  messages: [] as EventMessage[],
  meta: {} as Record<string, unknown>,
  checks: [] as CompletionCheck[],
  post: vi.fn(),
  read: vi.fn(),
  control: vi.fn(),
}));

vi.mock("@courtflex/api", async (importOriginal) => {
  const idle = () => ({ mutate: vi.fn(), isPending: false, error: null });
  return {
    ...(await importOriginal<typeof Api>()),
    useEventMessages: () => ({
      data: { pages: [{ data: state.messages, meta: state.meta }] },
      isPending: false,
      error: null,
      hasNextPage: false,
    }),
    usePostEventMessage: () => ({ ...idle(), mutate: state.post }),
    useReadEventMessages: () => ({ ...idle(), mutate: state.read }),
    useRemoveEventMessage: idle,
    useRestoreEventMessage: idle,
    useMuteInEvent: idle,
    useCompletionChecks: () => ({ data: state.checks, isPending: false, error: null, refetch: vi.fn() }),
    useSessionControl: () => ({ ...idle(), mutate: state.control }),
  };
});

const person = (id: string, name: string) => ({
  id,
  name,
  avatar_url: null,
  avatar_style: null,
  avatar_frame: null,
  profile_open: true,
});
const message = (over: Partial<EventMessage>): EventMessage => ({
  id: "1",
  kind: "message",
  body: "Who brings balls?",
  status: "visible",
  hidden_reason: null,
  author: person("7", "Ana Cruz"),
  is_host: false,
  is_mine: false,
  is_author_muted: false,
  can_remove: false,
  at: "2027-03-10T02:00:00Z",
  ...over,
});
const check = (key: string, over: Partial<CompletionCheck> = {}): CompletionCheck => ({
  key,
  ok: true,
  blocks: false,
  can_skip: false,
  message: `${key} is settled`,
  ...over,
});

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  state.post.mockReset();
  state.read.mockReset();
  state.control.mockReset();
  state.messages = [message({ id: "9" })];
  state.meta = {
    next_before: null,
    unread: 2,
    last_read_id: "7",
    can_post: true,
    can_announce: false,
    blocked_reason: null,
    is_member: true,
  };
});

describe("whenRange", () => {
  const range = (when: Parameters<typeof whenRange>[0]["when"], today: string) =>
    whenRange({ ...noEventFilters, when }, today);

  it("covers the days each choice names", () => {
    // 2027-03-10 is a Wednesday.
    expect(range("today", "2027-03-10")).toEqual({ dateFrom: "2027-03-10", dateTo: "2027-03-10" });
    expect(range("weekend", "2027-03-10")).toEqual({ dateFrom: "2027-03-13", dateTo: "2027-03-14" });
    expect(range("week", "2027-02-26")).toEqual({ dateFrom: "2027-02-26", dateTo: "2027-03-04" });
    expect(range("", "2027-03-10")).toEqual({});
  });

  it("keeps what is left of a weekend that has started", () => {
    expect(range("weekend", "2027-03-13")).toEqual({ dateFrom: "2027-03-13", dateTo: "2027-03-14" });
    expect(range("weekend", "2027-03-14")).toEqual({ dateFrom: "2027-03-14", dateTo: "2027-03-14" });
  });
});

describe("EventDiscussion", () => {
  const show = () =>
    render(
      <ToastProvider>
        <EventDiscussion type="open_play" eventId="1" />
      </ToastProvider>,
    );

  it("counts unread messages until they are opened, then marks the newest read", async () => {
    show();
    expect(screen.getByRole("status", { name: "2 unread messages" })).toBeInTheDocument();
    expect(state.read).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByText("Who brings balls?")).toBeInTheDocument();
    expect(state.read).toHaveBeenCalledWith("9");
  });

  it("sends a player's message, without offering announcements", async () => {
    show();
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Write a message"), " I do ");
    await userEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(state.post).toHaveBeenCalledWith({ body: "I do", kind: "message" }, expect.anything());
  });

  it("lets the host announce", async () => {
    state.meta = { ...state.meta, can_announce: true };
    show();
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    await userEvent.type(screen.getByLabelText("Write a message"), "Bring water");
    await userEvent.click(screen.getByRole("checkbox", { name: /announce it/i }));
    await userEvent.click(screen.getByRole("button", { name: "Announce" }));
    expect(state.post).toHaveBeenCalledWith({ body: "Bring water", kind: "announcement" }, expect.anything());
  });

  it("says why someone can't write", async () => {
    state.meta = { ...state.meta, can_post: false, blocked_reason: "Join the event to write here." };
    show();
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    expect(screen.getByText("Join the event to write here.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Write a message")).not.toBeInTheDocument();
  });
});

describe("EndSessionSheet", () => {
  const show = () =>
    render(
      <ToastProvider>
        <EndSessionSheet sessionId="1" open onClose={vi.fn()} />
      </ToastProvider>,
    );

  it("won't end while a result is missing", () => {
    state.checks = [check("matches", { ok: false, blocks: true, message: "1 match is still being played." })];
    show();
    expect(screen.getByText(/still being played/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "End session" })).toBeDisabled();
  });

  it("ends without the playoffs only once the host says so", async () => {
    state.checks = [check("matches"), check("bracket", { ok: false, blocks: true, can_skip: true })];
    show();
    expect(screen.getByRole("button", { name: "End session" })).toBeDisabled();
    await userEvent.click(screen.getByRole("checkbox", { name: /without finishing the playoffs/i }));
    await userEvent.click(screen.getByRole("button", { name: "End session" }));
    expect(state.control).toHaveBeenCalledWith(
      { action: "complete", skip_playoffs: true },
      expect.anything(),
    );
  });
});

describe("EventReportView", () => {
  const row = (id: string, wins: number, losses: number) => ({
    ids: [id],
    name: null,
    games: 1,
    wins,
    losses,
    win_pct: wins * 100,
    points_for: wins ? 11 : 5,
    points_against: wins ? 5 : 11,
    point_diff: wins ? 6 : -6,
  });
  const report: EventReport = {
    event_type: "open_play",
    event_id: "1",
    name: "Friday dinks",
    link: "/sessions/1",
    version: 1,
    generated_at: "2027-03-10T05:00:00Z",
    corrected_at: null,
    can_manage: false,
    summary: {
      started_at: "2027-03-10T02:00:00Z",
      ended_at: "2027-03-10T03:20:00Z",
      duration_minutes: 80,
      participants: 2,
      checked_in: 2,
      no_shows: 0,
      matches: 1,
      cancelled_matches: 0,
      rounds: 1,
      groups: [],
      is_ranked: false,
    },
    people: {
      "4": { ...person("7", "Ana Cruz"), group: null, is_guest: false },
      "5": { ...person("8", "Ben"), group: null, is_guest: false },
    },
    winners: [{ ids: ["4"], name: null, place: 1, label: "First place", group: null }],
    standings: [{ name: null, rows: [row("4", 1, 0), row("5", 0, 1)] }],
    player_stats: [row("4", 1, 0), row("5", 0, 1)],
    matches: [
      {
        id: "3",
        round: 1,
        label: null,
        group: null,
        court_id: "2",
        sides: [
          { ids: ["4"], name: null },
          { ids: ["5"], name: null },
        ],
        score: "11-5",
        winner_side: 0,
        started_at: "2027-03-10T02:00:00Z",
        ended_at: "2027-03-10T03:20:00Z",
      },
    ],
    courts: [{ id: "2", name: "Court 1", matches: 1, minutes: 80 }],
    payments: null,
  };

  it("shows winners, standings, court use and results, and no money to a player", () => {
    render(<EventReportView report={report} />);
    expect(within(screen.getByRole("region", { name: "Winners" })).getByText("Ana Cruz")).toBeInTheDocument();
    const table = screen.getByRole("table", { name: "Final standings" });
    expect(within(table).getAllByRole("row")).toHaveLength(3);
    expect(within(table).getByRole("row", { name: /^1 Ana Cruz/ })).toHaveTextContent("1–0");
    expect(screen.getByText(/1 match · 1 h 20 min played/)).toBeInTheDocument();
    expect(screen.getByText("11-5")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Payments" })).not.toBeInTheDocument();
  });

  it("says when a result was corrected, and shows money to whoever handles it", () => {
    render(
      <EventReportView
        report={{
          ...report,
          version: 2,
          corrected_at: "2027-03-11T01:00:00Z",
          payments: { collected: "1500.00", refunded: "0.00", waiting: "150.00", waiting_count: 1 },
        }}
      />,
    );
    expect(screen.getByRole("note")).toHaveTextContent(/corrected/i);
    const money = screen.getByRole("region", { name: "Payments" });
    expect(money).toHaveTextContent("₱1,500");
    expect(money).toHaveTextContent("₱0");
  });
});
