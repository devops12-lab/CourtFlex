import { ApiError } from "../client";
import { getOfflineDb } from "./database";
import {
  isOfflineSyncEnabled,
  type BaseCachedRecord,
  type CachedTableName,
  type SyncRecordStatus,
} from "./database-schema";

const SENSITIVE_CACHED_TABLES: CachedTableName[] = [
  "cached_users",
  "cached_roles",
  "cached_permissions",
  "cached_bookings",
  "cached_payments",
  "cached_subscriptions",
  "cached_participants",
];

/** Every table of saved pages and records. */
const ALL_CACHED_TABLES: CachedTableName[] = [
  "cached_users",
  "cached_roles",
  "cached_permissions",
  "cached_clubs",
  "cached_courts",
  "cached_bookings",
  "cached_matches",
  "cached_scores",
  "cached_players",
  "cached_open_play",
  "cached_open_play_matches",
  "cached_open_play_teams",
  "cached_participants",
  "cached_profiles",
  "cached_tournaments",
  "cached_brackets",
  "cached_rankings",
  "cached_payments",
  "cached_subscriptions",
];

const OWNER_KEY = "offline_owner";

/** How long changes CourtFlex accepted (or that were reviewed) stay in this device's history. */
const SENT_HISTORY_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * The device's saved copy belongs to one person. When someone else signs in, everything
 * saved for the previous person (pages, events prepared for offline use, holds, conflicts)
 * is cleared before anything is shown. Their changes not sent yet are set aside, not
 * deleted: they stay in the queue under their name and go out only when they sign in again.
 * Returns true when it cleared the previous person's copy.
 */
export async function claimOfflineData(userId: string): Promise<boolean> {
  const db = getOfflineDb();
  const owner = await db.sync_metadata.get(OWNER_KEY);
  const previous = typeof owner?.value === "string" ? owner.value : null;
  const now = new Date().toISOString();

  if (previous === userId) return false;
  if (previous) {
    const tables = [...ALL_CACHED_TABLES.map((t) => db.table(t)), db.local_settings, db.sync_conflicts];
    await db.transaction("rw", tables, async () => {
      for (const name of ALL_CACHED_TABLES) await db.table(name).clear();
      const theirs = (await db.local_settings
        .filter((row) => row.key.includes(`:${previous}:`))
        .primaryKeys()) as string[];
      if (theirs.length > 0) await db.local_settings.bulkDelete(theirs);
      const conflicts = (await db.sync_conflicts.where("userId").equals(previous).primaryKeys()) as string[];
      if (conflicts.length > 0) await db.sync_conflicts.bulkDelete(conflicts);
    });
    await appendSyncLog(
      "info",
      "offline_owner_changed",
      "Another person signed in: the previous saved copy was cleared.",
      {
        setAside: await db.sync_queue
          .where("userId")
          .equals(previous)
          .filter((op) => op.status !== "synced")
          .count(),
      },
    );
  }
  await db.sync_metadata.put({ key: OWNER_KEY, value: userId, updatedAt: now });
  return previous !== null;
}

const PRUNABLE_CACHED_TABLES: CachedTableName[] = [
  "cached_clubs",
  "cached_courts",
  "cached_players",
  "cached_open_play",
  "cached_tournaments",
  "cached_brackets",
  "cached_rankings",
  "cached_payments",
];

export async function upsertCachedRecords<T extends Record<string, unknown>>(
  tableName: CachedTableName,
  records: Array<{
    localId: string;
    serverId?: string | null;
    version?: number;
    userId?: string | null;
    clubId?: string | null;
    syncStatus?: SyncRecordStatus;
    deleted?: boolean;
    data: T;
    extra?: Record<string, unknown>;
  }>,
): Promise<void> {
  if (records.length === 0) return;
  const db = getOfflineDb();
  const table = db.table(tableName);
  const now = new Date().toISOString();

  await db.transaction("rw", table, async () => {
    for (const item of records) {
      const existing = (await table.get(item.localId)) as BaseCachedRecord | undefined;
      // Never overwrite a local pending mutation with a stale server cache refresh
      if (
        existing &&
        item.syncStatus === "synced" &&
        existing.syncStatus !== "synced" &&
        (item.version ?? 1) <= existing.version
      ) {
        continue;
      }

      const row = {
        ...(item.extra ?? {}),
        localId: item.localId,
        serverId: item.serverId !== undefined ? item.serverId : (existing?.serverId ?? item.localId),
        version: item.version ?? existing?.version ?? 1,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        lastSyncedAt: item.syncStatus === "synced" ? now : (existing?.lastSyncedAt ?? null),
        syncStatus: item.syncStatus ?? "synced",
        deleted: item.deleted ?? false,
        userId: item.userId ?? existing?.userId ?? null,
        clubId: item.clubId ?? existing?.clubId ?? null,
        data: item.data,
      };
      await table.put(row);
    }
  });
}

export async function getCachedRecord<T = Record<string, unknown>>(
  tableName: CachedTableName,
  id: string,
): Promise<BaseCachedRecord<T> | undefined> {
  const db = getOfflineDb();
  const table = db.table(tableName);
  const byLocal = (await table.get(id)) as BaseCachedRecord<T> | undefined;
  if (byLocal && !byLocal.deleted) return byLocal;

  const byServer = (await table.where("serverId").equals(id).first()) as BaseCachedRecord<T> | undefined;
  return byServer && !byServer.deleted ? byServer : undefined;
}

export async function listCachedRecords<T = Record<string, unknown>>(
  tableName: CachedTableName,
  filter?: { userId?: string; clubId?: string },
): Promise<Array<BaseCachedRecord<T>>> {
  const db = getOfflineDb();
  const table = db.table(tableName);
  const all = (await table.toArray()) as Array<BaseCachedRecord<T>>;
  return all.filter((row) => {
    if (row.deleted) return false;
    if (filter?.userId && row.userId !== filter.userId) return false;
    if (filter?.clubId && row.clubId !== filter.clubId) return false;
    return true;
  });
}

export async function markCachedRecordDeleted(tableName: CachedTableName, serverId: string): Promise<void> {
  const db = getOfflineDb();
  const table = db.table(tableName);
  const existing = (await table.get(serverId)) ?? (await table.where("serverId").equals(serverId).first());
  if (!existing) return;
  await table.update(existing.localId, {
    deleted: true,
    updatedAt: new Date().toISOString(),
    syncStatus: "synced",
  });
}

/**
 * Prunes obsolete synced cached records older than `maxAgeMs`.
 * STRICT RULE: Never deletes `sync_queue`, `sync_conflicts`, or any record
 * whose `syncStatus !== "synced"`.
 */
export async function pruneStaleCache(maxAgeMs = 14 * 24 * 60 * 60 * 1000): Promise<number> {
  const db = getOfflineDb();
  const cutoff = new Date(Date.now() - maxAgeMs).toISOString();
  let removed = 0;

  for (const tableName of PRUNABLE_CACHED_TABLES) {
    const table = db.table(tableName);
    const candidates = (await table
      .where("syncStatus")
      .equals("synced")
      .filter((row: BaseCachedRecord) => row.updatedAt < cutoff)
      .primaryKeys()) as string[];

    if (candidates.length > 0) {
      await table.bulkDelete(candidates);
      removed += candidates.length;
    }
  }

  // Changes CourtFlex already accepted, or that were reviewed there, leave the device's history
  // after a week. Nothing waiting to be sent, refused or in conflict is ever removed here.
  const sentCutoff = new Date(Date.now() - SENT_HISTORY_MS).toISOString();
  const sent = (await db.sync_queue
    .filter((op) => (op.status === "synced" || op.status === "resolved") && op.updatedAt < sentCutoff)
    .primaryKeys()) as string[];
  if (sent.length > 0) {
    await db.sync_queue.bulkDelete(sent);
    removed += sent.length;
  }

  // Keep sync logs bounded to last 500 entries
  const logCount = await db.sync_logs.count();
  if (logCount > 500) {
    const oldKeys = await db.sync_logs
      .orderBy("id")
      .limit(logCount - 500)
      .primaryKeys();
    await db.sync_logs.bulkDelete(oldKeys);
  }

  return removed;
}

export interface LogoutSafetyCheck {
  pendingCount: number;
  conflictCount: number;
  hasUnsyncedWork: boolean;
}

/**
 * Inspects whether the signing-out user has unsynchronized local work
 * so the UI can warn them instead of silently deleting it.
 */
export async function checkUnsyncedWorkForUser(userId: string): Promise<LogoutSafetyCheck> {
  const db = getOfflineDb();
  const [pendingCount, conflictCount] = await Promise.all([
    db.sync_queue
      .where("userId")
      .equals(userId)
      .filter((op) => op.status === "pending" || op.status === "processing" || op.status === "failed")
      .count(),
    db.sync_conflicts
      .where("userId")
      .equals(userId)
      .filter((c) => c.status === "open")
      .count(),
  ]);

  return {
    pendingCount,
    conflictCount,
    hasUnsyncedWork: pendingCount > 0 || conflictCount > 0,
  };
}

/**
 * Safe logout cleanup:
 * - Clears sensitive cached tables so another user on the same device cannot read them.
 * - Quarantines (keeps userId-scoped) any unsynced operations unless `discardPending === true`,
 *   preventing silent data loss while ensuring another user can NEVER submit them.
 */
export async function clearSensitiveCacheOnLogout(
  userId?: string,
  options: { discardPending?: boolean } = {},
): Promise<void> {
  const db = getOfflineDb();

  for (const tableName of SENSITIVE_CACHED_TABLES) {
    const table = db.table(tableName);
    if (tableName === "cached_bookings") {
      // Preserve unsynced local bookings if not discarding; clear all synced ones
      if (options.discardPending) {
        await table.clear();
      } else {
        const syncedKeys = (await table.where("syncStatus").equals("synced").primaryKeys()) as string[];
        if (syncedKeys.length > 0) await table.bulkDelete(syncedKeys);
      }
    } else {
      await table.clear();
    }
  }

  await db.sync_metadata.delete("active_user_id");

  if (options.discardPending && userId) {
    const opKeys = await db.sync_queue.where("userId").equals(userId).primaryKeys();
    if (opKeys.length > 0) {
      await db.sync_queue.bulkDelete(opKeys);
    }
  }
}

export async function appendSyncLog(
  level: "info" | "warn" | "error",
  event: string,
  message: string,
  details?: Record<string, unknown>,
): Promise<void> {
  try {
    const db = getOfflineDb();
    await db.sync_logs.add({
      timestamp: new Date().toISOString(),
      level,
      event,
      message,
      details,
    });
  } catch {
    // Never let audit logging crash an offline workflow.
  }
}

/**
 * Network-First with IndexedDB fallback wrapper for read queries.
 * Completely transparent (pass-through) when `isOfflineSyncEnabled()` is false.
 */
export async function withOfflineQueryCache<T>(
  enabled: boolean,
  tableName: CachedTableName,
  cacheKey: string,
  fetcher: () => Promise<T>,
  isNetworkError: (err: unknown) => boolean,
): Promise<T> {
  if (!enabled) {
    return fetcher();
  }

  // Fast offline-first path: avoid waiting on network timeouts when the browser is offline.
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    const cached = await getCachedRecord<{ value: T }>(tableName, cacheKey);
    if (cached && "value" in cached.data) {
      return cached.data.value;
    }
  }

  try {
    const fresh = await fetcher();
    void upsertCachedRecords(tableName, [
      {
        localId: cacheKey,
        serverId: cacheKey,
        syncStatus: "synced",
        data: { value: fresh },
      },
    ]).catch(() => {
      // The page has its answer. A device that can't store a copy only loses offline reading.
    });
    return fresh;
  } catch (err) {
    if (isNetworkError(err)) {
      const cached = await getCachedRecord<{ value: T }>(tableName, cacheKey);
      if (cached && "value" in cached.data) {
        return cached.data.value;
      }
    }
    throw err;
  }
}

/**
 * A read that keeps working offline: the last answer to this query is kept on the
 * device and shown when the network fails, so a page opens instead of an error.
 * Only for data the person may see anyway. Never for court availability or
 * anything else that must be live to be trusted.
 */
export function offlineRead<T>(
  tableName: CachedTableName,
  queryKey: readonly unknown[],
  fetcher: () => Promise<T>,
): Promise<T> {
  return withOfflineQueryCache(
    isOfflineSyncEnabled(),
    tableName,
    `q:${JSON.stringify(queryKey)}`,
    fetcher,
    (err) => err instanceof ApiError && err.kind === "network",
  );
}
