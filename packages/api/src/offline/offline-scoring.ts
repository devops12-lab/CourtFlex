import type { MatchDetail, MatchTap } from "../match-types";
import { replay, type ScoreInput, type ScoreState, type Side } from "../scoring";
import { getOfflineDb } from "./database";
import { isOfflineSyncEnabled, type SyncOperation } from "./database-schema";
import { queueOfflineMatchResult, queueOfflineScoreEvent } from "./module-actions";
import { offlineManager } from "./offline-manager";

/**
 * Scoring without internet. The server's taps (sent in the match details to whoever can
 * score) plus the taps made here that haven't reached CourtFlex yet give the score on
 * screen, replayed with the match's own rules (points to win, win by, games, scoring
 * system). Nothing here is official: the server checks every tap and result again.
 */

const UNSENT: SyncOperation["status"][] = ["pending", "processing"];

/** Taps and results queued on this device for this match and not yet accepted, oldest first. */
async function unsentFor(matchId: string) {
  const rows = await getOfflineDb()
    .sync_queue.filter(
      (op) =>
        String(op.entityId) === matchId &&
        (op.entityType === "match_score_event" || op.entityType === "match_result") &&
        UNSENT.includes(op.status),
    )
    .toArray();
  rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return {
    taps: rows.filter((op) => op.entityType === "match_score_event"),
    result: rows.filter((op) => op.entityType === "match_result").at(-1) ?? null,
  };
}

/** For a match set up offline, the queued step that links it to the server's match. */
async function creatorOf(matchId: string): Promise<string | undefined> {
  if (!matchId.startsWith("tmp_")) return undefined;
  const op = await getOfflineDb()
    .sync_queue.filter((o) => o.clientTempId === matchId && UNSENT.includes(o.status))
    .first();
  return op?.id;
}

const startedKey = (matchId: string) => `match_started_offline:${matchId}`;

const toInput = (type: string, winner: unknown): ScoreInput =>
  type === "undo" ? { type: "undo" } : { type: "rally", winner: winner === 1 ? 1 : 0 };

export const scoreText = (state: ScoreState) =>
  state.games.map((g) => `${g.points[0]}-${g.points[1]}`).join(", ");

/**
 * The match as this device sees it: the server's taps, then the taps made here that the
 * server doesn't have yet. Taps the server already has (same id) are never counted twice.
 */
export async function localMatchView(base: MatchDetail): Promise<MatchDetail> {
  if (!isOfflineSyncEnabled()) return base;
  const { taps, result } = await unsentFor(base.id);
  const known = new Set((base.events ?? []).map((tap) => tap.uuid));
  const extra = taps.filter((op) => !known.has(String(op.payload.event_uuid ?? op.idempotencyKey)));
  const startedHere = !!(await getOfflineDb().local_settings.get(startedKey(base.id)));

  if (extra.length === 0 && !result && !(startedHere && base.status === "scheduled")) {
    return { ...base, unsent_taps: 0, pending_result: null };
  }

  let state = base.state;
  if (extra.length > 0 && base.events) {
    const inputs = [
      ...base.events.map((tap) => toInput(tap.type, tap.winner)),
      ...extra.map((op) => toInput(String(op.payload.type ?? "rally"), op.payload.winner)),
    ];
    state = replay(inputs, base.format, base.match_type, base.first_serving);
  }

  const pendingResult = result
    ? {
        winner: (result.payload.winner_side === 0 || result.payload.winner_side === 1
          ? result.payload.winner_side
          : state.winner) as Side | null,
        score: String(result.payload.score ?? scoreText(state)),
      }
    : null;

  return {
    ...base,
    state,
    score: extra.length > 0 ? scoreText(state) : base.score,
    winner: pendingResult?.winner ?? state.winner,
    status: base.status === "scheduled" && (extra.length > 0 || startedHere) ? "in_progress" : base.status,
    unsent_taps: extra.length,
    pending_result: pendingResult,
  };
}

async function signedInUserId(): Promise<string> {
  const me = await offlineManager.getCachedAuthenticatedUser<{ id: string }>();
  if (!me?.id) throw new Error("Sign in again to score offline. Your earlier taps are still on this device.");
  return me.id;
}

/**
 * The version every tap of one offline stretch is sent against: the server's tap count
 * when the first of them was made. The server then counts this device's own taps as its
 * own, and only taps from somewhere else as a clash.
 */
async function baseFor(base: MatchDetail, taps: SyncOperation[]): Promise<number> {
  const first = taps[0];
  return typeof first?.baseVersion === "number" ? first.baseVersion : base.version;
}

/** Saves one tap (a won rally, or an undo) on this device and queues it, chained after the last one. */
export async function recordOfflineTap(input: {
  base: MatchDetail;
  eventUuid: string;
  type: "rally" | "undo";
  winner?: Side;
}): Promise<MatchDetail> {
  const userId = await signedInUserId();
  const { taps } = await unsentFor(input.base.id);
  await queueOfflineScoreEvent({
    userId,
    clubId: input.base.venue?.id ?? null,
    matchId: input.base.id,
    eventUuid: input.eventUuid,
    type: input.type,
    winner: input.winner ?? null,
    seq: (input.base.events?.length ?? input.base.version) + taps.length + 1,
    baseVersion: await baseFor(input.base, taps),
    dependsOnOperationId: taps.at(-1)?.id ?? (await creatorOf(input.base.id)),
  });
  return localMatchView(input.base);
}

/** Starts the match on this device; the server starts it when the first tap arrives. */
export async function recordOfflineStart(base: MatchDetail): Promise<MatchDetail> {
  await getOfflineDb().local_settings.put({
    key: startedKey(base.id),
    value: true,
    updatedAt: new Date().toISOString(),
  });
  return localMatchView(base);
}

/**
 * Saves the result on this device and queues it after the match's last tap. It stays
 * provisional until CourtFlex accepts it; a different result from elsewhere goes to review.
 */
export async function recordOfflineResult(input: {
  base: MatchDetail;
  winner?: Side;
  score?: string;
}): Promise<MatchDetail> {
  const userId = await signedInUserId();
  const { taps } = await unsentFor(input.base.id);
  const op = await queueOfflineMatchResult({
    userId,
    clubId: input.base.venue?.id ?? null,
    matchId: input.base.id,
    winner: input.winner,
    score: input.score,
    baseVersion: await baseFor(input.base, taps),
  });
  const after = taps.at(-1)?.id ?? (await creatorOf(input.base.id));
  if (after) await getOfflineDb().sync_queue.update(op.id, { dependsOnOperationId: after });
  return localMatchView(input.base);
}

/** Forgets the offline start once the server shows the match started. */
export async function clearOfflineStart(matchId: string): Promise<void> {
  await getOfflineDb().local_settings.delete(startedKey(matchId));
}

export type { MatchTap };
