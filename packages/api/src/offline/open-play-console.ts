import type {
  CourtMatch,
  DashboardCourt,
  DashboardState,
  QueueParticipant,
  RecentMatch,
  SessionDetail,
  StandingsEntry,
  UpNextMatch,
} from "../open-play-types";
import type { DashboardSchedule, PlannedMatch, SavedSchedule } from "../schedule";
import type { PersonWithAvatar } from "../types";
import { getOfflineDb } from "./database";
import { isOfflineFeatureEnabled, type SyncOperation } from "./database-schema";
import { isOfflineHolder, savedHold } from "./holds";
import { offlineManager } from "./offline-manager";
import { enqueueSyncOperation } from "./sync-queue";

/**
 * The run console without internet, on the one device that holds the session (Phase 3).
 *
 * Every step the host takes is saved here and queued as an `open_play_console` change. The
 * server replays each through the same endpoint the online console uses, so every rule is
 * checked again when the device reconnects. On screen, the session is the last dashboard the
 * server sent, with the unsent steps applied in order.
 *
 * A group (or session) with a round-robin schedule follows it, in the server's order. Others
 * follow the fair queue: the longest-waiting players first, split to repeat partners as
 * little as the matches this device knows about allow, or with their fixed partner. The
 * session's other rotation rules and playoffs need the server and resume once back online.
 */

/** Whether the host lets new matches start on a court. */
export const takesMatches = (court: Pick<DashboardCourt, "status" | "hold_status">) =>
  !court.hold_status && !["paused", "maintenance", "closed"].includes(court.status);

export type ParticipantControl = "check-in" | "rest" | "return" | "withdraw";
export type ConsoleMatchAction = "call" | "start" | "complete" | "cancel";

export type ConsoleStep =
  | {
      kind: "participant";
      participant_id: string;
      control: ParticipantControl;
      player?: PersonWithAvatar;
      /** Where the line on screen puts a player who checks in here. The server uses its own. */
      group_id?: string | null;
    }
  | {
      kind: "create_match";
      temp_match_id: string;
      court_id: string | null;
      /** As the server takes them: doubles [a1, b1, b2, a2], singles [a, b]. */
      body: { participant_ids: string[]; court_id: string | null; schedule_match_id?: string };
    }
  | {
      kind: "match";
      match_id: string;
      action: ConsoleMatchAction;
      body?: { winner_side?: 0 | 1; team_a_score?: number; team_b_score?: number };
    }
  | {
      kind: "court_scorer";
      court_id: string;
      body: {
        scoring_mode: "manual" | "live_scorer";
        scorer_user_id?: string | null;
        scorer_tag?: string | null;
      };
      scorer_name?: string | null;
    };

/** Thrown when this device may not run the session offline; the message says who does. */
export class NotOfflineHolderError extends Error {}

const UNSENT: SyncOperation["status"][] = ["pending", "processing"];

/** Steps for this session saved here and not yet accepted by CourtFlex, oldest first. */
export async function unsentConsoleSteps(
  sessionId: string,
): Promise<Array<{ op: SyncOperation; step: ConsoleStep }>> {
  const rows = await getOfflineDb()
    .sync_queue.filter(
      (op) =>
        op.entityType === "open_play_console" &&
        String(op.entityId) === sessionId &&
        UNSENT.includes(op.status),
    )
    .toArray();
  rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return rows.map((op) => ({ op, step: op.payload.step as ConsoleStep }));
}

/** Splits manual-match ids into teams exactly as the server does. */
export function teamsFromIds(ids: string[]): { team_a: string[]; team_b: string[] } {
  if (ids.length === 2) return { team_a: [ids[0]!], team_b: [ids[1]!] };
  return { team_a: [ids[0]!, ids[3]!], team_b: [ids[1]!, ids[2]!] };
}

/** The ids, in the server's manual-match order, for two chosen teams. */
export function idsFromTeams(teamA: string[], teamB: string[]): string[] {
  if (teamA.length === 1) return [teamA[0]!, teamB[0]!];
  return [teamA[0]!, teamB[0]!, teamB[1]!, teamA[1]!];
}

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** The dashboard after the unsent steps, as the holder sees it offline. */
export function applyConsoleSteps(
  base: DashboardState,
  steps: ConsoleStep[],
  now = new Date().toISOString(),
): DashboardState {
  const view = clone(base);
  const byParticipant = new Map(view.queue.participants.map((p) => [p.participant_id, p]));
  const byUser = new Map(view.queue.participants.map((p) => [p.player.id, p]));
  const person = (participantId: string): PersonWithAvatar =>
    byParticipant.get(participantId)?.player ?? { id: participantId, name: "Player" };
  const participantOf = (p: PersonWithAvatar) => byUser.get(p.id);
  const nextPosition = () => Math.max(0, ...view.queue.participants.map((p) => p.position)) + 1;

  const toQueue = (entry: QueueParticipant, played: boolean) => {
    entry.state = "waiting";
    entry.state_label = "Waiting";
    // Someone in no group isn't in any line until the host places them.
    entry.position = view.groups?.length && !entry.group_id ? 0 : nextPosition();
    entry.waiting_since = now;
    entry.match_id = null;
    entry.match_status = null;
    entry.court_id = null;
    if (played) {
      entry.games_played += 1;
      entry.last_played_at = now;
    }
  };
  const offQueue = (
    entry: QueueParticipant,
    state: string,
    label: string,
    matchId: string | null,
    courtId: string | null,
  ) => {
    entry.state = state;
    entry.state_label = label;
    entry.position = 0;
    entry.match_id = matchId;
    entry.court_id = courtId;
  };
  const courtsOf = (groupId: string) => view.groups?.find((g) => g.id === groupId)?.court_ids ?? [];
  const findMatch = (id: string) => {
    const court = view.courts.find((c) => c.current_match?.id === id);
    if (court) return { court, match: court.current_match! as CourtMatch | UpNextMatch };
    const upNext = view.up_next.find((m) => m.id === id);
    return upNext ? { court: null, match: upNext as CourtMatch | UpNextMatch } : null;
  };
  const freeCourt = (preferred?: string | null, groupId?: string | null) =>
    view.courts.find(
      (c) =>
        // A group's match waits for one of the group's own courts, as on the server.
        (preferred ? c.court_id === preferred : !groupId || courtsOf(groupId).includes(c.court_id)) &&
        c.current_match === null &&
        takesMatches(c),
    ) ?? null;

  for (const step of steps) {
    if (step.kind === "participant") {
      let entry = byParticipant.get(step.participant_id);
      if (!entry && step.control === "check-in" && step.player) {
        entry = {
          participant_id: step.participant_id,
          player: step.player,
          position: 0,
          games_played: 0,
          fairness_score: 0,
          waiting_since: now,
          group_id: step.group_id ?? null,
        };
        view.queue.participants.push(entry);
        byParticipant.set(entry.participant_id, entry);
        byUser.set(entry.player.id, entry);
      }
      if (!entry) continue;
      if (step.control === "check-in" || step.control === "return") toQueue(entry, false);
      else if (step.control === "rest") offQueue(entry, "resting", "Resting", null, null);
      else offQueue(entry, "withdrawn", "Withdrawn", null, null);
    } else if (step.kind === "create_match") {
      const { team_a, team_b } = teamsFromIds(step.body.participant_ids);
      const court = step.court_id ? freeCourt(step.court_id) : null;
      const match = {
        id: step.temp_match_id,
        team_a: team_a.map(person),
        team_b: team_b.map(person),
        status: court ? "called" : "generated",
        created_at: now,
      };
      if (court) {
        court.current_match = { ...match, score: null, started_at: null, duration_minutes: null };
        court.status = "assigned";
      } else {
        const lines = new Set([...team_a, ...team_b].map((id) => byParticipant.get(id)?.group_id ?? null));
        view.up_next.push({
          ...match,
          court_id: step.court_id,
          group_id: lines.size === 1 ? [...lines][0]! : null,
        });
      }
      const planned = plannedMatch(view, (slot) => slot.id === step.body.schedule_match_id);
      if (planned) planned.slot.match_id = step.temp_match_id;
      for (const id of [...team_a, ...team_b]) {
        const entry = byParticipant.get(id);
        if (entry)
          offQueue(
            entry,
            court ? "called" : "reserved",
            court ? "Called" : "Up next",
            step.temp_match_id,
            court?.court_id ?? null,
          );
      }
    } else if (step.kind === "match") {
      const found = findMatch(step.match_id);
      if (!found) continue;
      const players = [...found.match.team_a, ...found.match.team_b];
      if (step.action === "call" && !found.court) {
        const upNext = found.match as UpNextMatch;
        const court = freeCourt(upNext.court_id, upNext.group_id);
        if (!court) continue;
        view.up_next = view.up_next.filter((m) => m.id !== step.match_id);
        court.current_match = {
          ...(found.match as UpNextMatch),
          status: "called",
          score: null,
          started_at: null,
          duration_minutes: null,
        };
        court.status = "assigned";
        players.forEach(
          (p) =>
            participantOf(p) &&
            offQueue(participantOf(p)!, "called", "Called", step.match_id, court.court_id),
        );
      } else if (step.action === "start" && found.court) {
        found.court.current_match!.status = "in_progress";
        found.court.current_match!.started_at = now;
        found.court.status = "in_play";
        players.forEach(
          (p) =>
            participantOf(p) &&
            offQueue(participantOf(p)!, "playing", "Playing", step.match_id, found.court!.court_id),
        );
      } else if (step.action === "complete" || step.action === "cancel") {
        const winner = step.body?.winner_side ?? scoreWinner(step.body);
        const score =
          step.body?.team_a_score !== undefined && step.body?.team_b_score !== undefined
            ? `${step.body.team_a_score}-${step.body.team_b_score}`
            : null;
        if (found.court) {
          found.court.current_match = null;
          found.court.status = found.court.hold_status ?? "available";
        } else {
          view.up_next = view.up_next.filter((m) => m.id !== step.match_id);
        }
        players.forEach((p) => participantOf(p) && toQueue(participantOf(p)!, step.action === "complete"));
        const planned = plannedMatch(view, (slot) => slot.match_id === step.match_id);
        if (planned) {
          planned.line.plan = planned.line.plan!.filter((slot) => slot !== planned.slot);
          // A cancelled match counts as skipped, as on the server.
          if (step.action === "complete") planned.line.done += 1;
          else planned.line.total -= 1;
        }
        if (step.action === "complete") {
          view.recent_matches.unshift({
            id: step.match_id,
            team_a: found.match.team_a,
            team_b: found.match.team_b,
            score,
            winner_side: winner,
            ended_at: now,
          } satisfies RecentMatch);
          if (winner !== null) recordStanding(view, found.match.team_a, found.match.team_b, winner, byUser);
        }
      }
    } else if (step.kind === "court_scorer") {
      const court = view.courts.find((c) => c.court_id === step.court_id);
      if (court) {
        court.scoring_mode = step.body.scoring_mode;
        court.scorer_tag = step.body.scorer_tag ?? null;
        court.scorer = step.body.scorer_user_id
          ? { id: step.body.scorer_user_id, name: step.scorer_name ?? "Umpire" }
          : null;
      }
    }
  }

  const waiting = view.queue.participants
    .filter((p) => p.position > 0)
    .sort((a, b) => a.position - b.position);
  // Places count within a skill group; without groups there is one line.
  const places = new Map<string, number>();
  for (const p of waiting) {
    const line = p.group_id ?? "";
    p.position = (places.get(line) ?? 0) + 1;
    places.set(line, p.position);
  }
  view.queue.total_waiting = waiting.length;
  for (const group of view.groups ?? []) group.waiting = places.get(group.id) ?? 0;
  for (const line of view.schedules ?? []) {
    if (!line.plan) continue;
    line.open = line.plan.filter((slot) => slot.match_id === null).length;
    line.round = line.plan[0]?.round ?? null;
  }
  return view;
}

function plannedMatch(view: DashboardState, find: (slot: PlannedMatch) => boolean) {
  for (const line of view.schedules ?? []) {
    const slot = line.plan?.find(find);
    if (slot) return { line, slot };
  }
  return null;
}

/** The schedule after the unsent steps, so the Schedule tab shows what was played offline. */
export function applyStepsToSchedule(saved: SavedSchedule[], steps: ConsoleStep[]): SavedSchedule[] {
  const next = clone(saved);
  const matches = next.flatMap((line) => line.rounds.flatMap((round) => round.matches));
  for (const step of steps) {
    if (step.kind === "create_match") {
      const slot = matches.find((m) => m.id === step.body.schedule_match_id);
      if (slot) Object.assign(slot, { match_id: step.temp_match_id, state: "live" });
    } else if (step.kind === "match") {
      const slot = matches.find((m) => m.match_id === step.match_id);
      if (!slot) continue;
      if (step.action === "cancel") slot.state = "skipped";
      if (step.action === "complete") {
        const { team_a_score: a, team_b_score: b } = step.body ?? {};
        slot.state = "done";
        slot.score = a !== undefined && b !== undefined ? `${a}-${b}` : null;
        slot.winner_side = step.body?.winner_side ?? scoreWinner(step.body);
      }
    }
  }
  return next;
}

/** How far a match can come forward to fill an empty court, as on the server. */
const ROUNDS_AHEAD = 2;

/**
 * The planned matches a schedule can put on court now, in the server's order: players in an
 * earlier match wait for it, unless that would leave a court empty, and a match with someone
 * absent holds nobody up.
 */
export function readyPlanned(view: DashboardState, line: DashboardSchedule): PlannedMatch[] {
  const people = new Map(view.queue.participants.map((p) => [p.participant_id, p]));
  const isHere = (id: string) => {
    const player = people.get(id);
    return (
      !!player &&
      (player.group_id ?? null) === line.group_id &&
      ["waiting", "reserved", "called", "on_court", "playing"].includes(player.state ?? "waiting")
    );
  };
  const isFree = (id: string) => (people.get(id)?.state ?? "waiting") === "waiting";
  const playersOf = (slot: PlannedMatch) => [...slot.team_a, ...slot.team_b];
  const open = (line.plan ?? []).filter((slot) => slot.match_id !== null || playersOf(slot).every(isHere));
  const lastRound = (open[0]?.round ?? 0) + (line.synchronized ? 0 : ROUNDS_AHEAD);
  const planned = open.filter((slot) => slot.match_id === null && slot.round <= lastRound);
  const ready: PlannedMatch[] = [];
  const playing = new Set<string>();
  for (const isInTurn of [true, false]) {
    const spokenFor = new Set(playing);
    for (const slot of planned) {
      const ids = playersOf(slot);
      if (!ready.includes(slot) && ids.every((id) => !spokenFor.has(id) && isFree(id))) {
        ready.push(slot);
        ids.forEach((id) => (playing.add(id), spokenFor.add(id)));
      } else if (isInTurn) ids.forEach((id) => spokenFor.add(id));
    }
  }
  return ready;
}

/** The schedule a court follows, if its group (or the session) has one. */
const scheduleFor = (view: DashboardState, groupId: string | null) =>
  view.schedules?.find((line) => line.group_id === groupId && line.plan !== undefined);

/** The step that puts a planned match on a court. */
export function plannedStep(
  slot: PlannedMatch,
  courtId: string,
): Extract<ConsoleStep, { kind: "create_match" }> {
  return {
    kind: "create_match",
    temp_match_id: tempMatchId(),
    court_id: courtId,
    body: {
      participant_ids: idsFromTeams(slot.team_a, slot.team_b),
      court_id: courtId,
      schedule_match_id: slot.id,
    },
  };
}

/** The next automatic match for a free court: from its schedule, or else from its line. */
export function nextOfflineMatch(
  view: DashboardState,
  playersPerMatch: number,
  courtId: string,
): Extract<ConsoleStep, { kind: "create_match" }> | null {
  const group = view.groups?.find((g) => g.court_ids.includes(courtId));
  if (view.groups?.length && !group?.auto_match) return null;
  const schedule = scheduleFor(view, group?.id ?? null);
  if (schedule) {
    const ready = readyPlanned(view, schedule);
    // Its own court when that is free, as planned; otherwise the first that is ready.
    const slot = ready.find((s) => s.court_id === courtId) ?? ready[0];
    return slot ? plannedStep(slot, courtId) : null;
  }
  const lineup = suggestLineup(view, playersPerMatch, courtId);
  if (!lineup) return null;
  return {
    kind: "create_match",
    temp_match_id: tempMatchId(),
    court_id: courtId,
    body: { participant_ids: idsFromTeams(lineup.team_a, lineup.team_b), court_id: courtId },
  };
}

function scoreWinner(body?: { team_a_score?: number; team_b_score?: number }): 0 | 1 | null {
  if (
    body?.team_a_score === undefined ||
    body.team_b_score === undefined ||
    body.team_a_score === body.team_b_score
  )
    return null;
  return body.team_a_score > body.team_b_score ? 0 : 1;
}

/** Wins and losses for a match finished offline. Provisional: the server's standings rule decides points. */
function recordStanding(
  view: DashboardState,
  teamA: PersonWithAvatar[],
  teamB: PersonWithAvatar[],
  winner: 0 | 1,
  byUser: Map<string, QueueParticipant>,
) {
  const rows = new Map(view.standings.map((s) => [s.player.id, s]));
  const bump = (p: PersonWithAvatar, won: boolean) => {
    let row = rows.get(p.id);
    if (!row) {
      row = {
        participant_id: byUser.get(p.id)?.participant_id ?? p.id,
        player: p,
        games: 0,
        wins: 0,
        losses: 0,
        win_pct: 0,
      } as StandingsEntry;
      view.standings.push(row);
      rows.set(p.id, row);
    }
    row.games += 1;
    if (won) row.wins += 1;
    else row.losses += 1;
    row.win_pct = row.games > 0 ? Math.round((row.wins / row.games) * 1000) / 10 : 0;
  };
  teamA.forEach((p) => bump(p, winner === 0));
  teamB.forEach((p) => bump(p, winner === 1));
  view.standings.sort((a, b) => b.wins - a.wins || b.win_pct - a.win_pct || a.losses - b.losses);
  view.standings.forEach((row, index) => (row.rank = index + 1));
}

/**
 * The fair-queue lineup for one court: the longest-waiting players, split so teammates
 * have partnered as rarely as possible in the matches this device knows about.
 */
export function suggestLineup(
  view: DashboardState,
  playersPerMatch: number,
  courtId?: string,
): { team_a: string[]; team_b: string[] } | null {
  // A court plays its own skill group. One no group uses is filled by hand only.
  const group = view.groups?.length
    ? view.groups.find((g) => courtId !== undefined && g.court_ids.includes(courtId))
    : undefined;
  if (view.groups?.length && !group?.auto_match) return null;
  const waiting = view.queue.participants
    .filter((p) => p.position > 0 && (p.state ?? "waiting") === "waiting")
    .filter((p) => !group || p.group_id === group.id)
    .sort((a, b) => a.position - b.position);
  if (waiting.length < playersPerMatch) return null;
  const pairs = view.session.partner_pairs;
  if (pairs && playersPerMatch === 4) {
    const place = new Map(waiting.map((p) => [p.participant_id, p.position]));
    const [first, second] = pairs
      .filter((pair) => pair.every((id) => place.has(id)))
      .sort(
        (x, y) => Math.min(...x.map((id) => place.get(id)!)) - Math.min(...y.map((id) => place.get(id)!)),
      );
    return first && second ? { team_a: first, team_b: second } : null;
  }
  const chosen = waiting.slice(0, playersPerMatch);
  if (playersPerMatch === 2)
    return { team_a: [chosen[0]!.participant_id], team_b: [chosen[1]!.participant_id] };

  const partnered = new Map<string, number>();
  const pairKey = (a: string, b: string) => [a, b].sort().join("|");
  for (const match of view.recent_matches) {
    for (const team of [match.team_a, match.team_b]) {
      if (team.length === 2) {
        const key = pairKey(team[0]!.id, team[1]!.id);
        partnered.set(key, (partnered.get(key) ?? 0) + 1);
      }
    }
  }
  const [a, b, c, d] = chosen;
  const splits: Array<[QueueParticipant[], QueueParticipant[]]> = [
    [
      [a!, b!],
      [c!, d!],
    ],
    [
      [a!, c!],
      [b!, d!],
    ],
    [
      [a!, d!],
      [b!, c!],
    ],
  ];
  const repeats = ([x, y]: QueueParticipant[]) => partnered.get(pairKey(x!.player.id, y!.player.id)) ?? 0;
  const best = splits.reduce((winner, split) =>
    repeats(split[0]) + repeats(split[1]) < repeats(winner[0]) + repeats(winner[1]) ? split : winner,
  );
  return { team_a: best[0].map((p) => p.participant_id), team_b: best[1].map((p) => p.participant_id) };
}

/** Why a hand-made match breaks the group rules, in the server's words. Null when it's fine. */
export function groupProblem(
  view: DashboardState,
  participantIds: string[],
  courtId: string | null,
): string | null {
  if (!view.groups?.length || view.allow_mixed) return null;
  const lines = new Set(
    participantIds.map(
      (id) => view.queue.participants.find((p) => p.participant_id === id)?.group_id ?? null,
    ),
  );
  const [groupId] = lines;
  if (lines.size !== 1 || !groupId)
    return "These players are in different groups. Turn on mixed matches in the group settings to play them together.";
  const owner = courtId ? view.groups.find((g) => g.court_ids.includes(courtId)) : undefined;
  return owner && owner.id !== groupId
    ? `That court is for ${owner.name}. Choose one of this group's courts.`
    : null;
}

/** The roster after the unsent check-ins and changes, so the players list matches offline. */
export function applyConsoleStepsToSession(
  detail: SessionDetail,
  steps: ConsoleStep[],
  now = new Date().toISOString(),
): SessionDetail {
  const next = clone(detail);
  for (const step of steps) {
    if (step.kind !== "participant") continue;
    const row = next.participants.find((p) => p.id === step.participant_id);
    if (!row) continue;
    if (step.control === "check-in") {
      row.status = "checked_in" as typeof row.status;
      row.checked_in_at = now;
      row.queue_state = "waiting";
    } else if (step.control === "rest") row.queue_state = "resting";
    else if (step.control === "return") row.queue_state = "waiting";
    else row.status = "withdrawn" as typeof row.status;
  }
  return next;
}

async function signedInUserId(): Promise<string> {
  const me = await offlineManager.getCachedAuthenticatedUser<{ id: string }>();
  if (!me?.id) throw new NotOfflineHolderError("Sign in again to run this session offline.");
  return me.id;
}

/** Whether this device may run the session offline right now. */
export async function canRunSessionOffline(sessionId: string): Promise<boolean> {
  if (!isOfflineFeatureEnabled("console")) return false;
  const me = await offlineManager.getCachedAuthenticatedUser<{ id: string }>();
  return !!me?.id && isOfflineHolder(me.id, "open_play", sessionId);
}

/**
 * Whether this device may check players in offline: the one running the session, or any
 * device it was prepared on, such as the front desk. A check-in can't clash with the device
 * running the session, so the server accepts it from either (as it does online).
 */
export async function canCheckInOffline(sessionId: string): Promise<boolean> {
  if (!isOfflineFeatureEnabled("console")) return false;
  const me = await offlineManager.getCachedAuthenticatedUser<{ id: string }>();
  if (!me?.id) return false;
  if (await isOfflineHolder(me.id, "open_play", sessionId)) return true;
  return !!(await getOfflineDb().local_settings.get(`offline_ready:${me.id}:open_play:${sessionId}`));
}

const isCheckIn = (step: ConsoleStep) => step.kind === "participant" && step.control === "check-in";

/** Saves one console step here and queues it after the session's previous one. */
export async function recordConsoleStep(sessionId: string, step: ConsoleStep): Promise<void> {
  if (!isOfflineFeatureEnabled("console")) {
    throw new NotOfflineHolderError(
      "Running open play offline is turned off right now. Connect to make changes.",
    );
  }
  const userId = await signedInUserId();
  const allowed =
    (await isOfflineHolder(userId, "open_play", sessionId)) ||
    (isCheckIn(step) && (await canCheckInOffline(sessionId)));
  if (!allowed) {
    const hold = await savedHold(userId, "open_play", sessionId);
    throw new NotOfflineHolderError(
      hold?.holder
        ? `${hold.holder.userName} runs this session offline on ${hold.holder.deviceLabel ?? "another device"}. Here it's view-only until you're back online.`
        : "Prepare this session for offline use while online to run it without internet.",
    );
  }
  const previous = (await unsentConsoleSteps(sessionId)).at(-1)?.op.id;
  await enqueueSyncOperation({
    entityType: "open_play_console",
    entityId: sessionId,
    clientTempId: step.kind === "create_match" ? step.temp_match_id : undefined,
    dependsOnOperationId: previous,
    operation: "UPDATE",
    userId,
    payload: {
      session_id: sessionId,
      kind: step.kind,
      ...(step.kind === "participant" ? { participant_id: step.participant_id, control: step.control } : {}),
      ...(step.kind === "match"
        ? { match_id: step.match_id, action: step.action, body: step.body ?? {} }
        : {}),
      ...(step.kind === "create_match" ? { body: step.body } : {}),
      ...(step.kind === "court_scorer" ? { court_id: step.court_id, body: step.body } : {}),
      // Kept for the screen; the server reads only the fields above.
      step,
    },
  });
  await offlineManager.afterQueued();
}

/** A local id for a match made offline; the server's id replaces it when it syncs. */
export const tempMatchId = () =>
  `tmp_opm_${typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().slice(0, 12) : Date.now().toString(36)}`;
