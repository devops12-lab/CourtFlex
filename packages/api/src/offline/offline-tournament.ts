import type { MatchDetail } from "../match-types";
import { replay } from "../scoring";
import type { EntryRef, TournamentDetail, TournamentMatchView } from "../tournament-types";
import { advanceDraw } from "../tournament-divisions";
import { listCachedRecords, upsertCachedRecords } from "./cache-manager";
import { getOfflineDb } from "./database";
import { isOfflineFeatureEnabled, isOfflineSyncEnabled, type SyncOperation } from "./database-schema";
import { readOfflineMatchDetail } from "./entity-readers";
import { isOfflineHolder } from "./holds";
import { offlineManager } from "./offline-manager";
import { enqueueSyncOperation } from "./sync-queue";

/**
 * A knockout draw run without internet on the device that holds the tournament.
 *
 * - A result saved here moves its winner to the next match, exactly as the server does
 *   (each match names the next match and side its winner goes to).
 * - Once both players of a knockout match are known, this device sets that match up
 *   locally so it can be scored here. When the earlier results sync, the server makes the
 *   same match itself; one sync step then gives the local match the server's id.
 * - If an earlier result comes out differently on the server, that step is refused as a
 *   conflict and the match, with its score, stays on this device for review.
 *
 * In a double elimination the loser moves on too, to the losers bracket.
 *
 * Round robin and pool matches already exist from the draw, so they're scored as usual;
 * seeding the knockout from the tables, crowning a round robin, and a grand final reset
 * resume online.
 */

const UNSENT: SyncOperation["status"][] = ["pending", "processing"];

interface NextMatchStep {
  tournament_id: string;
  kind: "next_match";
  slot_id: string;
  entries: [string, string];
  temp_match_id: string;
}

/** Steps for this tournament made here and not yet accepted, oldest first. */
export async function unsentTournamentSteps(
  tournamentId: string,
): Promise<Array<{ op: SyncOperation; step: NextMatchStep }>> {
  const rows = await getOfflineDb()
    .sync_queue.filter(
      (op) =>
        op.entityType === "tournament_console" &&
        String(op.payload.tournament_id ?? "") === tournamentId &&
        UNSENT.includes(op.status),
    )
    .toArray();
  rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return rows.map((op) => ({ op, step: op.payload as unknown as NextMatchStep }));
}

async function unsentResultOps(matchIds: Set<string>): Promise<SyncOperation[]> {
  const rows = await getOfflineDb()
    .sync_queue.filter(
      (op) =>
        op.entityType === "match_result" && matchIds.has(String(op.entityId)) && UNSENT.includes(op.status),
    )
    .toArray();
  rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return rows;
}

const stageOrder = (m: TournamentMatchView) => (m.stage === "knockout" ? 1 : 0) * 1000 + m.round;

/**
 * The draw as this device sees it: the server's draw, then the results saved here and the
 * knockout matches set up here, with winners moved on. Nothing here is official.
 */
export async function localTournamentView(detail: TournamentDetail): Promise<TournamentDetail> {
  if (!isOfflineSyncEnabled() || detail.matches.length === 0) return detail;
  const steps = await unsentTournamentSteps(detail.id);
  const linked = new Set(detail.matches.flatMap((m) => (m.match ? [m.match.id] : [])));
  for (const { step } of steps) linked.add(step.temp_match_id);
  const results = await unsentResultOps(linked);
  if (steps.length === 0 && results.length === 0) return detail;

  const entriesById = new Map<string, EntryRef>(
    detail.entries.map((e) => [e.id, { id: e.id, name: e.name, seed: e.seed }]),
  );
  const matches = detail.matches.map((m) => ({
    ...m,
    entries: [...m.entries] as TournamentMatchView["entries"],
    match: m.match ? { ...m.match } : null,
  }));
  const byId = new Map(matches.map((m) => [m.id, m]));

  for (const { step } of steps) {
    const slot = byId.get(step.slot_id);
    if (!slot || slot.match) continue;
    slot.entries = [entriesById.get(step.entries[0]) ?? null, entriesById.get(step.entries[1]) ?? null];
    slot.match = { id: step.temp_match_id, status: "scheduled", score: "", winner: null, court: null };
  }

  const saved = new Map<string, NonNullable<MatchDetail["pending_result"]>>();
  for (const id of new Set(results.map((op) => String(op.entityId)))) {
    const result = (await readOfflineMatchDetail(id))?.pending_result;
    if (result && result.winner !== null) saved.set(id, result);
  }
  // A match can wait for another bracket's result, so go round until nothing moves.
  let pending = 0;
  let waiting = [...matches].sort((a, b) => stageOrder(a) - stageOrder(b));
  for (let moved = true; moved;) {
    moved = false;
    waiting = waiting.filter((m) => {
      const result = m.match && !m.winner_entry_id ? saved.get(m.match.id) : undefined;
      if (!m.match || !result || result.winner === null) return false;
      const winner = m.entries[result.winner];
      if (!winner) return true;
      pending += 1;
      moved = true;
      m.match = { ...m.match, status: "completed", score: result.score, winner: result.winner };
      m.winner_entry_id = winner.id;
      if (m.stage === "knockout") advanceDraw(byId, m, winner, m.entries[result.winner === 0 ? 1 : 0]);
      return false;
    });
  }

  const knockout = matches.filter((m) => m.stage === "knockout");
  const lastRound = Math.max(0, ...knockout.map((m) => m.round));
  const last = knockout.find((m) => m.round === lastRound && !m.next);
  const grand = knockout.find((m) => m.bracket_side === "grand_final");
  // The unbeaten side wins the title in one grand final; the other side may have to win a reset.
  const final =
    grand && (last === grand || (grand.winner_entry_id && grand.winner_entry_id === grand.entries[0]?.id))
      ? grand
      : last;
  const champion =
    detail.champion ??
    // Each division has its own champion, named once CourtFlex has the results.
    (final?.winner_entry_id && !detail.divisions?.length
      ? (entriesById.get(final.winner_entry_id) ?? null)
      : null);

  return { ...detail, matches, champion, offline_pending: pending + steps.length };
}

/** The saved copy of a tournament's page, wherever it was opened from (id or link name). */
async function savedTournament(tournamentId: string): Promise<TournamentDetail | null> {
  const rows = await listCachedRecords<{ value?: TournamentDetail }>("cached_tournaments");
  const found = rows
    .filter((r) => r.data?.value && String(r.data.value.id) === tournamentId)
    .sort((a, b) => String(b.updatedAt ?? "").localeCompare(String(a.updatedAt ?? "")));
  return found[0]?.data.value ?? null;
}

/** A local id for a knockout match set up offline; the server's id replaces it when it syncs. */
export const tempTournamentMatchId = () =>
  `tmp_tm_${typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().slice(0, 12) : Date.now().toString(36)}`;

/**
 * After a result saved here: when it completes the line-up of the match its winner or its
 * loser goes to, sets that match up on this device and queues the step that links it to the
 * server's match. Returns the first new local match id, or null when there's nothing to set
 * up (or this device doesn't hold the tournament, in which case the server sets the match up
 * when the result syncs).
 */
export async function advanceTournamentOffline(finished: MatchDetail): Promise<string | null> {
  const tournamentId = finished.tournament?.id;
  if (!isOfflineFeatureEnabled("tournament") || !tournamentId) return null;
  const me = await offlineManager.getCachedAuthenticatedUser<{ id: string }>();
  if (!me?.id || !(await isOfflineHolder(me.id, "tournament", tournamentId))) return null;
  const saved = await savedTournament(tournamentId);
  if (!saved) return null;

  const view = await localTournamentView(saved);
  const slot = view.matches.find((m) => m.match?.id === finished.id);
  if (!slot || slot.stage !== "knockout") return null;

  const made: string[] = [];
  for (const link of [slot.next, slot.loser_next]) {
    const next = link ? view.matches.find((m) => m.id === link.id) : undefined;
    const id = next ? await setUpNextMatch(me.id, finished, saved, view, next) : null;
    if (id) made.push(id);
  }
  if (made.length === 0) return null;
  await offlineManager.afterQueued();
  return made[0]!;
}

async function setUpNextMatch(
  userId: string,
  finished: MatchDetail,
  saved: TournamentDetail,
  view: TournamentDetail,
  next: TournamentMatchView,
): Promise<string | null> {
  const [one, two] = next.entries;
  if (next.match || !one || !two) return null;

  const feeders = new Set(
    view.matches
      .filter((m) => (m.next?.id === next.id || m.loser_next?.id === next.id) && m.match)
      .map((m) => m.match!.id),
  );
  const after = (await unsentResultOps(feeders)).at(-1);
  const tempId = tempTournamentMatchId();
  const players = (entryId: string) => saved.entries.find((e) => e.id === entryId)?.players ?? [];

  const local: MatchDetail = {
    ...finished,
    id: tempId,
    status: "scheduled",
    teams: [players(one.id), players(two.id)],
    score: "",
    winner: null,
    awaiting_side: null,
    court: null,
    tournament: { ...finished.tournament!, stage: next.round_name },
    started_at: null,
    ended_at: null,
    first_serving: 0,
    state: replay([], finished.format, finished.match_type, 0),
    version: 0,
    events: [],
    unsent_taps: 0,
    pending_result: null,
    result: null,
    ratings: [],
    report: null,
  };

  await enqueueSyncOperation({
    entityType: "tournament_console",
    entityId: saved.id,
    clientTempId: tempId,
    dependsOnOperationId: after?.id,
    operation: "UPDATE",
    userId,
    payload: {
      tournament_id: saved.id,
      kind: "next_match",
      slot_id: next.id,
      entries: [one.id, two.id],
      temp_match_id: tempId,
    },
  });
  await upsertCachedRecords("cached_matches", [
    { localId: `match:${tempId}`, syncStatus: "pending_create", data: { value: local } },
  ]);
  return tempId;
}
