import Dexie, { type Table } from "dexie";
import { applyDatabaseMigrations } from "./database-migrations";
import type {
  BaseCachedRecord,
  CachedBracketRecord,
  CachedOpenPlayMatchRecord,
  CachedOpenPlayTeamRecord,
  CachedParticipantRecord,
  CachedScoreRecord,
  LocalSettingRecord,
  PendingUploadRecord,
  SyncConflictRecord,
  SyncLogRecord,
  SyncMetadataRecord,
  SyncOperation,
} from "./database-schema";

export class CourtFlexDatabase extends Dexie {
  cached_users!: Table<BaseCachedRecord, string>;
  cached_roles!: Table<BaseCachedRecord, string>;
  cached_permissions!: Table<BaseCachedRecord, string>;
  cached_clubs!: Table<BaseCachedRecord, string>;
  cached_courts!: Table<BaseCachedRecord, string>;
  cached_bookings!: Table<BaseCachedRecord, string>;
  cached_matches!: Table<BaseCachedRecord, string>;
  cached_scores!: Table<CachedScoreRecord, string>;
  cached_players!: Table<BaseCachedRecord, string>;
  cached_open_play!: Table<BaseCachedRecord, string>;
  cached_open_play_matches!: Table<CachedOpenPlayMatchRecord, string>;
  cached_open_play_teams!: Table<CachedOpenPlayTeamRecord, string>;
  cached_participants!: Table<CachedParticipantRecord, string>;
  cached_profiles!: Table<BaseCachedRecord, string>;
  cached_tournaments!: Table<BaseCachedRecord, string>;
  cached_brackets!: Table<CachedBracketRecord, string>;
  cached_rankings!: Table<BaseCachedRecord, string>;
  cached_payments!: Table<BaseCachedRecord, string>;
  cached_subscriptions!: Table<BaseCachedRecord, string>;

  sync_queue!: Table<SyncOperation, string>;
  pending_uploads!: Table<PendingUploadRecord, string>;
  sync_logs!: Table<SyncLogRecord, number>;
  sync_conflicts!: Table<SyncConflictRecord, string>;
  sync_metadata!: Table<SyncMetadataRecord, string>;
  local_settings!: Table<LocalSettingRecord, string>;

  constructor(name = "courtflex_offline_v1") {
    super(name);
    applyDatabaseMigrations(this);
  }
}

let dbInstance: CourtFlexDatabase | null = null;

export function getOfflineDb(): CourtFlexDatabase {
  dbInstance ??= new CourtFlexDatabase();
  return dbInstance;
}

/** Used in unit tests to isolate databases cleanly. */
export async function resetOfflineDbInstance(customDb?: CourtFlexDatabase): Promise<void> {
  if (dbInstance) {
    dbInstance.close();
  }
  dbInstance = customDb ?? null;
}

export interface StorageQuotaInfo {
  supported: boolean;
  usageBytes: number;
  quotaBytes: number;
  percentUsed: number;
  persisted: boolean;
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.storage?.persist) {
    return false;
  }
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function getStorageQuota(): Promise<StorageQuotaInfo> {
  if (typeof navigator === "undefined" || !navigator.storage?.estimate) {
    return { supported: false, usageBytes: 0, quotaBytes: 0, percentUsed: 0, persisted: false };
  }
  try {
    const [estimate, persisted] = await Promise.all([
      navigator.storage.estimate(),
      navigator.storage.persisted ? navigator.storage.persisted() : Promise.resolve(false),
    ]);
    const usageBytes = estimate.usage ?? 0;
    const quotaBytes = estimate.quota ?? 0;
    const percentUsed = quotaBytes > 0 ? Math.round((usageBytes / quotaBytes) * 1000) / 10 : 0;
    return { supported: true, usageBytes, quotaBytes, percentUsed, persisted };
  } catch {
    return { supported: false, usageBytes: 0, quotaBytes: 0, percentUsed: 0, persisted: false };
  }
}

/** Stable per-installation device identifier stored in local_settings (and localStorage mirror). */
export async function getOrCreateDeviceId(): Promise<string> {
  const db = getOfflineDb();
  const existing = await db.local_settings.get("device_id");
  if (typeof existing?.value === "string" && existing.value.length > 0) {
    // Keep the mirror the API client reads in step, for installs from before it existed.
    try {
      if (
        typeof localStorage !== "undefined" &&
        localStorage.getItem("courtflex_device_id") !== existing.value
      ) {
        localStorage.setItem("courtflex_device_id", existing.value);
      }
    } catch {
      // Ignore private-mode storage restrictions.
    }
    return existing.value;
  }

  const fallback = typeof localStorage !== "undefined" ? localStorage.getItem("courtflex_device_id") : null;
  const deviceId =
    fallback ||
    (typeof crypto !== "undefined" && "randomUUID" in crypto
      ? `cf-${crypto.randomUUID()}`
      : `cf-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`);

  await db.local_settings.put({
    key: "device_id",
    value: deviceId,
    updatedAt: new Date().toISOString(),
  });

  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem("courtflex_device_id", deviceId);
    } catch {
      // Ignore private-mode storage restrictions.
    }
  }

  return deviceId;
}
