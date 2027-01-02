import { learnServerIds } from "../page-addresses";
import { markCachedRecordDeleted, upsertCachedRecords } from "./cache-manager";
import { getOfflineDb } from "./database";
import type { CachedTableName } from "./database-schema";

const ENTITY_TO_TABLE: Record<string, CachedTableName> = {
  club: "cached_clubs",
  clubs: "cached_clubs",
  community_clubs: "cached_clubs",
  court: "cached_courts",
  courts: "cached_courts",
  booking: "cached_bookings",
  bookings: "cached_bookings",
  match: "cached_matches",
  matches: "cached_matches",
  score: "cached_scores",
  scores: "cached_scores",
  match_score_event: "cached_scores",
  open_play: "cached_open_play",
  open_play_session: "cached_open_play",
  open_play_match: "cached_open_play_matches",
  open_play_matches: "cached_open_play_matches",
  open_play_team: "cached_open_play_teams",
  open_play_teams: "cached_open_play_teams",
  participant: "cached_participants",
  participants: "cached_participants",
  open_play_participant: "cached_participants",
  player: "cached_players",
  players: "cached_players",
  player_profile: "cached_profiles",
  player_profiles: "cached_profiles",
  tournament: "cached_tournaments",
  tournaments: "cached_tournaments",
  bracket: "cached_brackets",
  brackets: "cached_brackets",
  tournament_match: "cached_brackets",
  ranking: "cached_rankings",
  rankings: "cached_rankings",
  payment: "cached_payments",
  payments: "cached_payments",
  subscription: "cached_subscriptions",
  subscriptions: "cached_subscriptions",
};

export function tableForEntity(entityType: string): CachedTableName | undefined {
  return ENTITY_TO_TABLE[entityType];
}

export interface PullChangeItem {
  sequence: number;
  entity_type: string;
  entity_id: string;
  tenant_id: string | null;
  version: number;
  origin_device_id: string | null;
  payload: Record<string, unknown>;
  updated_at: string | null;
}

export interface PullTombstoneItem {
  sequence: number;
  entity_type: string;
  entity_id: string;
  version: number;
  deleted_at: string | null;
}

/**
 * Remaps client temporary IDs (`tmp_*`) to authoritative server IDs across
 * local cached tables and pending dependent operations in `sync_queue`.
 */
export async function applyIdMappings(idMappings: Record<string, string>): Promise<void> {
  const entries = Object.entries(idMappings);
  if (entries.length === 0) return;

  const db = getOfflineDb();

  for (const [tempId, serverId] of entries) {
    // Update pending dependent queue entries that reference this tempId
    const queued = await db.sync_queue.toArray();
    for (const op of queued) {
      let changed = false;
      const nextPayload = { ...op.payload };
      let nextEntityId = op.entityId;

      if (nextEntityId === tempId) {
        nextEntityId = serverId;
        changed = true;
      }
      for (const field of ["match_id", "booking_id", "session_id", "tournament_id", "participant_id"]) {
        if (nextPayload[field] === tempId) {
          nextPayload[field] = serverId;
          changed = true;
        }
      }
      if (changed) {
        await db.sync_queue.update(op.id, {
          entityId: nextEntityId,
          payload: nextPayload,
          updatedAt: new Date().toISOString(),
        });
      }
    }

    // Re-key cached provisional records if a localId existed
    for (const tableName of [
      "cached_bookings",
      "cached_matches",
      "cached_participants",
      "cached_open_play",
      "cached_tournaments",
    ] as const) {
      const table = db.table(tableName);
      const existing = await table.get(tempId);
      if (existing) {
        await table.delete(tempId);
        await table.put({
          ...existing,
          localId: serverId,
          serverId,
          syncStatus: "synced",
          lastSyncedAt: new Date().toISOString(),
        });
      }
    }
  }

  learnServerIds(idMappings);
}

/**
 * Applies a bootstrap dataset snapshot into IndexedDB and persists the cursor checkpoint.
 */
export async function applyBootstrapDatasets(
  userId: string,
  cursor: number,
  permissionVersion: number,
  datasets: Record<string, Array<Record<string, unknown>>>,
  coverageWindow?: { from: string; to: string } | null,
): Promise<void> {
  for (const [datasetKey, items] of Object.entries(datasets)) {
    const tableName = tableForEntity(datasetKey);
    if (!tableName || !Array.isArray(items) || items.length === 0) continue;

    await upsertCachedRecords(
      tableName,
      items.map((item) => {
        const id = String(item.id ?? "");
        return {
          localId: id,
          serverId: id,
          version: typeof item.version === "number" ? item.version : 1,
          userId: typeof item.user_id === "string" ? item.user_id : userId,
          clubId: typeof item.tenant_id === "string" ? item.tenant_id : null,
          syncStatus: "synced" as const,
          data: item,
          extra:
            tableName === "cached_scores"
              ? {
                  matchId: String(item.match_id ?? ""),
                  eventUuid: String(item.event_uuid ?? id),
                  seq: Number(item.seq ?? 0),
                }
              : tableName === "cached_participants" ||
                  tableName === "cached_open_play_matches" ||
                  tableName === "cached_open_play_teams"
                ? { sessionId: String(item.session_id ?? "") }
                : tableName === "cached_brackets"
                  ? { tournamentId: String(item.tournament_id ?? "") }
                  : undefined,
        };
      }),
    );
  }

  // Advance checkpoint ONLY after all datasets have been persisted locally
  const db = getOfflineDb();
  const now = new Date().toISOString();
  await db.sync_metadata.bulkPut([
    { key: `cursor:${userId}`, value: cursor, updatedAt: now },
    { key: `permission_version:${userId}`, value: permissionVersion, updatedAt: now },
    { key: `last_synced_at:${userId}`, value: now, updatedAt: now },
    { key: `bootstrapped:${userId}`, value: true, updatedAt: now },
    ...(coverageWindow
      ? [
          { key: `coverage_window_from:${userId}`, value: coverageWindow.from, updatedAt: now },
          { key: `coverage_window_to:${userId}`, value: coverageWindow.to, updatedAt: now },
          { key: "coverage_window_from", value: coverageWindow.from, updatedAt: now },
          { key: "coverage_window_to", value: coverageWindow.to, updatedAt: now },
        ]
      : []),
  ]);
}

/**
 * Applies incremental pull changes and tombstones, advancing the checkpoint ONLY after persistence.
 */
export async function applyPullResult(
  userId: string,
  changes: PullChangeItem[],
  tombstones: PullTombstoneItem[],
  nextCursor: number,
  permissionVersion: number,
): Promise<void> {
  for (const change of changes) {
    const tableName = tableForEntity(change.entity_type);
    if (!tableName) continue;
    await upsertCachedRecords(tableName, [
      {
        localId: change.entity_id,
        serverId: change.entity_id,
        version: change.version,
        userId,
        clubId: change.tenant_id,
        syncStatus: "synced",
        data: change.payload,
      },
    ]);
  }

  for (const tombstone of tombstones) {
    const tableName = tableForEntity(tombstone.entity_type);
    if (!tableName) continue;
    await markCachedRecordDeleted(tableName, tombstone.entity_id);
  }

  const db = getOfflineDb();
  const now = new Date().toISOString();
  await db.sync_metadata.bulkPut([
    { key: `cursor:${userId}`, value: nextCursor, updatedAt: now },
    { key: `permission_version:${userId}`, value: permissionVersion, updatedAt: now },
    { key: `last_synced_at:${userId}`, value: now, updatedAt: now },
  ]);
}

export async function getStoredCursor(userId: string): Promise<number> {
  const db = getOfflineDb();
  const row = await db.sync_metadata.get(`cursor:${userId}`);
  return typeof row?.value === "number" ? row.value : 0;
}

export async function isUserBootstrapped(userId: string): Promise<boolean> {
  const db = getOfflineDb();
  const row = await db.sync_metadata.get(`bootstrapped:${userId}`);
  return row?.value === true;
}
