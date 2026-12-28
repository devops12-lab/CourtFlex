import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DashboardState, QueueParticipant } from "../open-play-types";
import type { PlannedMatch, SavedSchedule } from "../schedule";
import {
  applyConsoleSteps,
  applyStepsToSchedule,
  getOfflineDb,
  groupProblem,
  idsFromTeams,
  nextOfflineMatch,
  offlineManager,
  recordConsoleStep,
  setOfflineSyncEnabled,
  suggestLineup,
  teamsFromIds,
  unsentConsoleSteps,
} from "./index";

vi.spyOn(offlineManager, "afterQueued").mockResolvedValue(undefined);

const waiter = (n: number): QueueParticipant => ({
  participant_id: `p${n}`,
  player: { id: `u${n}`, name: `Player ${n}` },
  position: n,
  state: "waiting",
  games_played: 0,
  fairness_score: 0,
  waiting_since: "2026-12-25T08:00:00Z",
});

/** Two free courts and six players waiting, in order. */
function dashboard(): DashboardState {
  return {
    session: { id: "9", play_mode: "doubles", players_per_match: 4 },
    courts: [
      { court_id: "c1", court_name: "Court 1", status: "available", current_match: null },
      { court_id: "c2", court_name: "Court 2", status: "available", current_match: null },
    ],
    up_next: [],
    queue: { total_waiting: 6, avg_wait_minutes: 0, participants: [1, 2, 3, 4, 5, 6].map(waiter) },
    standings: [],
    recent_matches: [],
    timer: {},
  } as unknown as DashboardState;
}

describe("offline run console", () => {
  beforeEach(async () => {
    setOfflineSyncEnabled(true);
    const db = getOfflineDb();
    await db.delete();
    await db.open();
  });

  it("splits a manual match into teams exactly as the server does", () => {
    expect(teamsFromIds(["a1", "b1", "b2", "a2"])).toEqual({ team_a: ["a1", "a2"], team_b: ["b1", "b2"] });
    expect(teamsFromIds(idsFromTeams(["x", "y"], ["z", "w"]))).toEqual({
      team_a: ["x", "y"],
      team_b: ["z", "w"],
    });
  });

  it("suggests the longest-waiting players, splitting partners who just played together", () => {
    const base = dashboard();
    expect(suggestLineup(base, 4)).toEqual({ team_a: ["p1", "p2"], team_b: ["p3", "p4"] });

    base.recent_matches = [
      {
        id: "m0",
        team_a: [base.queue.participants[0]!.player, base.queue.participants[1]!.player],
        team_b: [base.queue.participants[4]!.player, base.queue.participants[5]!.player],
        score: "11-5",
        winner_side: 0,
        ended_at: "2026-12-25T08:30:00Z",
      },
    ];
    const lineup = suggestLineup(base, 4)!;
    expect(lineup.team_a).not.toEqual(["p1", "p2"]);
    expect([...lineup.team_a, ...lineup.team_b].sort()).toEqual(["p1", "p2", "p3", "p4"]);
  });

  it("puts a match on its court, then back in line with a game played and a win counted", () => {
    const made = applyConsoleSteps(dashboard(), [
      {
        kind: "create_match",
        temp_match_id: "tmp_m",
        court_id: "c1",
        body: { participant_ids: ["p1", "p3", "p4", "p2"], court_id: "c1" },
      },
      { kind: "match", match_id: "tmp_m", action: "start" },
    ]);
    expect(made.courts[0]!.current_match?.status).toBe("in_progress");
    expect(made.queue.total_waiting).toBe(2);
    expect(made.queue.participants.find((p) => p.participant_id === "p5")?.position).toBe(1);

    const done = applyConsoleSteps(made, [
      { kind: "match", match_id: "tmp_m", action: "complete", body: { team_a_score: 11, team_b_score: 7 } },
    ]);
    expect(done.courts[0]!.current_match).toBeNull();
    expect(done.queue.total_waiting).toBe(6);
    expect(done.queue.participants.find((p) => p.participant_id === "p1")).toMatchObject({
      games_played: 1,
      position: 3,
    });
    expect(done.recent_matches[0]).toMatchObject({ score: "11-7", winner_side: 0 });
    expect(done.standings.find((s) => s.player.id === "u1")).toMatchObject({ wins: 1, games: 1, rank: 1 });
  });

  it("rests, returns and checks in players", () => {
    const view = applyConsoleSteps(dashboard(), [
      { kind: "participant", participant_id: "p1", control: "rest" },
      {
        kind: "participant",
        participant_id: "p9",
        control: "check-in",
        player: { id: "u9", name: "Late Player" },
      },
    ]);
    expect(view.queue.participants.find((p) => p.participant_id === "p1")?.state).toBe("resting");
    expect(view.queue.participants.find((p) => p.participant_id === "p9")).toMatchObject({
      state: "waiting",
      position: 6,
    });
  });

  describe("with skill groups", () => {
    /** p1, p3, p5 and p6 are beginners on court 1; p2 and p4 are advanced on court 2. */
    function grouped(): DashboardState {
      const base = dashboard();
      const beginner = ["p1", "p3", "p5", "p6"];
      const places = { b: 0, a: 0 };
      for (const p of base.queue.participants) {
        const line = beginner.includes(p.participant_id) ? "b" : "a";
        p.group_id = line;
        p.position = ++places[line];
      }
      const group = {
        levels: [],
        format_label: "",
        auto_match: true,
        waiting: 0,
        short_by: 0,
        alternatives: [],
      };
      base.groups = [
        { ...group, id: "b", name: "Beginner", court_ids: ["c1"] },
        { ...group, id: "a", name: "Advanced", court_ids: ["c2"] },
      ];
      base.allow_mixed = false;
      return base;
    }

    it("fills each court from its own group only", () => {
      const base = grouped();
      const lineup = suggestLineup(base, 4, "c1")!;
      expect([...lineup.team_a, ...lineup.team_b].sort()).toEqual(["p1", "p3", "p5", "p6"]);
      expect(suggestLineup(base, 4, "c2")).toBeNull();

      base.groups![0]!.auto_match = false;
      expect(suggestLineup(base, 4, "c1")).toBeNull();
    });

    it("counts places within each group, and leaves ungrouped arrivals out of line", () => {
      const view = applyConsoleSteps(grouped(), [
        { kind: "participant", participant_id: "p1", control: "rest" },
        { kind: "participant", participant_id: "p1", control: "return" },
        {
          kind: "participant",
          participant_id: "p8",
          control: "check-in",
          player: { id: "u8", name: "Advanced Arrival" },
          group_id: "a",
        },
        {
          kind: "participant",
          participant_id: "p9",
          control: "check-in",
          player: { id: "u9", name: "No Group" },
          group_id: null,
        },
      ]);
      const position = (id: string) => view.queue.participants.find((p) => p.participant_id === id)?.position;
      expect(["p3", "p5", "p6", "p1"].map(position)).toEqual([1, 2, 3, 4]);
      expect(["p2", "p4", "p8"].map(position)).toEqual([1, 2, 3]);
      expect(position("p9")).toBe(0);
      expect(view.groups!.map((g) => g.waiting)).toEqual([4, 3]);
    });

    it("refuses hand-made matches across groups or courts unless the host allows it", () => {
      const base = grouped();
      expect(groupProblem(base, ["p1", "p2", "p3", "p4"], "c1")).toMatch(/different groups/);
      expect(groupProblem(base, ["p1", "p3", "p5", "p6"], "c2")).toMatch(/for Advanced/);
      expect(groupProblem(base, ["p1", "p3", "p5", "p6"], null)).toBeNull();
      base.allow_mixed = true;
      expect(groupProblem(base, ["p1", "p2", "p3", "p4"], "c1")).toBeNull();
    });

    it("calls a waiting match only to its own group's court", () => {
      const base = grouped();
      base.courts[0]!.status = "maintenance";
      const steps = [
        {
          kind: "create_match" as const,
          temp_match_id: "tmp_b",
          court_id: null,
          body: { participant_ids: ["p1", "p3", "p5", "p6"], court_id: null },
        },
        { kind: "match" as const, match_id: "tmp_b", action: "call" as const },
      ];
      expect(applyConsoleSteps(base, steps).up_next).toHaveLength(1);
      base.courts[0]!.status = "available";
      expect(applyConsoleSteps(base, steps).courts[0]!.current_match?.id).toBe("tmp_b");
    });
  });

  it("gives no match to a court the host stopped, also once its match ends", () => {
    const base = dashboard();
    base.courts[0]!.status = "paused";
    base.courts[1]!.hold_status = "closed";
    const add = {
      kind: "create_match" as const,
      temp_match_id: "tmp_h",
      court_id: null,
      body: { participant_ids: ["p1", "p2", "p3", "p4"], court_id: null },
    };
    const call = { kind: "match" as const, match_id: "tmp_h", action: "call" as const };
    expect(applyConsoleSteps(base, [add, call]).up_next).toHaveLength(1);

    base.courts[1]!.hold_status = null;
    const playing = applyConsoleSteps(base, [add, call]);
    playing.courts[1]!.hold_status = "closed";
    const ended = applyConsoleSteps(playing, [
      { kind: "match", match_id: "tmp_h", action: "complete", body: { winner_side: 0 } },
    ]);
    expect(ended.courts[1]).toMatchObject({ status: "closed", current_match: null });
  });

  describe("following a schedule", () => {
    const slot = (
      id: string,
      round: number,
      players: number[],
      court: string | null = null,
    ): PlannedMatch => {
      const [a, b, c, d] = players.map((n) => `p${n}`) as [string, string, string, string];
      return { id, round, court_id: court, team_a: [a, b], team_b: [c, d], match_id: null };
    };
    const scheduled = (plan: PlannedMatch[], synchronized = false): DashboardState => ({
      ...dashboard(),
      queue: { ...dashboard().queue, participants: [1, 2, 3, 4, 5, 6, 7, 8].map(waiter) },
      schedules: [
        {
          group_id: null,
          group_name: null,
          total: plan.length,
          done: 0,
          open: plan.length,
          round: 1,
          last_round: 9,
          blocked: 0,
          unscheduled: 0,
          synchronized,
          plan,
        },
      ],
    });
    const next = (view: DashboardState, court: string) =>
      nextOfflineMatch(view, 4, court)?.body.schedule_match_id ?? null;

    it("plays the planned matches in order, on their own courts, with the planned partners", () => {
      const view = scheduled([slot("s1", 1, [8, 1, 7, 2], "c2"), slot("s2", 1, [3, 4, 5, 6], "c1")]);
      const step = nextOfflineMatch(view, 4, "c1")!;
      expect(step.body.schedule_match_id).toBe("s2");
      expect(teamsFromIds(step.body.participant_ids)).toEqual({ team_a: ["p3", "p4"], team_b: ["p5", "p6"] });

      const after = applyConsoleSteps(view, [step]);
      expect(next(after, "c2")).toBe("s1");
      expect(after.schedules![0]).toMatchObject({ open: 1, done: 0 });

      const ended = applyConsoleSteps(after, [
        { kind: "match", match_id: step.temp_match_id, action: "complete", body: { winner_side: 0 } },
      ]);
      expect(ended.schedules![0]).toMatchObject({ open: 1, done: 1, total: 2 });
      expect(ended.schedules![0]!.plan!.map((s) => s.id)).toEqual(["s1"]);
    });

    it("brings a later match forward only to fill an empty court, and never in synchronized rounds", () => {
      const plan = [slot("s1", 1, [1, 2, 3, 4]), slot("s2", 2, [1, 5, 2, 6]), slot("s3", 3, [5, 6, 7, 8])];
      const first = nextOfflineMatch(scheduled(plan), 4, "c1")!;
      expect(first.body.schedule_match_id).toBe("s1");
      expect(next(applyConsoleSteps(scheduled(plan), [first]), "c2")).toBe("s3");
      expect(next(applyConsoleSteps(scheduled(plan, true), [first]), "c2")).toBeNull();
    });

    it("skips a match with someone absent, and never fills a court from the queue instead", () => {
      const view = scheduled([slot("s1", 1, [1, 2, 3, 4]), slot("s2", 1, [5, 6, 7, 8])]);
      const away = applyConsoleSteps(view, [{ kind: "participant", participant_id: "p1", control: "rest" }]);
      expect(next(away, "c1")).toBe("s2");
      expect(nextOfflineMatch(scheduled([]), 4, "c1")).toBeNull();
    });

    it("shows what was played offline on the schedule", () => {
      const person = (n: number) => ({ id: `u${n}`, name: `Player ${n}` });
      const saved = [
        {
          group_id: null,
          rounds: [
            {
              number: 1,
              resting: [],
              matches: [
                {
                  id: "s1",
                  state: "planned",
                  match_id: null,
                  score: null,
                  winner_side: null,
                  team_a: [person(1), person(2)],
                  team_b: [person(3), person(4)],
                },
              ],
            },
          ],
        },
      ] as unknown as SavedSchedule[];
      const make = nextOfflineMatch(scheduled([slot("s1", 1, [1, 2, 3, 4])]), 4, "c1")!;
      const done = applyStepsToSchedule(saved, [
        make,
        {
          kind: "match",
          match_id: make.temp_match_id,
          action: "complete",
          body: { team_a_score: 9, team_b_score: 11 },
        },
      ]);
      expect(done[0]!.rounds[0]!.matches[0]).toMatchObject({ state: "done", score: "9-11", winner_side: 1 });
      expect(saved[0]!.rounds[0]!.matches[0]!.state).toBe("planned");
    });
  });

  it("keeps registered partners together, and waits when only one of a pair is free", () => {
    const base = dashboard();
    base.session.partner_pairs = [
      ["p1", "p4"],
      ["p2", "p9"],
      ["p3", "p5"],
    ];
    expect(suggestLineup(base, 4)).toEqual({ team_a: ["p1", "p4"], team_b: ["p3", "p5"] });
    base.session.partner_pairs = [["p1", "p4"]];
    expect(suggestLineup(base, 4)).toBeNull();
  });

  it("only the device that holds the session can record steps offline", async () => {
    await offlineManager.cacheAuthenticatedUser({ id: "host" });

    await expect(
      recordConsoleStep("9", { kind: "participant", participant_id: "p1", control: "rest" }),
    ).rejects.toThrow(/Prepare this session for offline use/);

    await getOfflineDb().local_settings.put({
      key: "offline_hold:host:open_play:9",
      value: {
        heldHere: true,
        holder: { userName: "Host", deviceLabel: "Chrome", since: null, expiresAt: "2999-01-01T00:00:00Z" },
        checkedAt: "",
      },
      updatedAt: "",
    });
    await recordConsoleStep("9", { kind: "participant", participant_id: "p1", control: "rest" });
    await recordConsoleStep("9", { kind: "participant", participant_id: "p1", control: "return" });

    const steps = await unsentConsoleSteps("9");
    expect(steps.map((s) => s.step.kind === "participant" && s.step.control)).toEqual(["rest", "return"]);
    expect(steps[1]!.op.dependsOnOperationId).toBe(steps[0]!.op.id);
    expect(steps[0]!.op.payload).toMatchObject({
      session_id: "9",
      kind: "participant",
      participant_id: "p1",
      control: "rest",
    });
  });

  it("a device the session was prepared on, like the front desk, can check players in but nothing else", async () => {
    await offlineManager.cacheAuthenticatedUser({ id: "desk" });
    await getOfflineDb().local_settings.put({
      key: "offline_ready:desk:open_play:9",
      value: { kind: "open_play", id: "9" },
      updatedAt: "",
    });

    await recordConsoleStep("9", { kind: "participant", participant_id: "p9", control: "check-in" });
    await expect(
      recordConsoleStep("9", { kind: "participant", participant_id: "p1", control: "rest" }),
    ).rejects.toThrow(/Prepare this session for offline use/);
    expect(
      (await unsentConsoleSteps("9")).map((s) => s.step.kind === "participant" && s.step.control),
    ).toEqual(["check-in"]);
  });
});
