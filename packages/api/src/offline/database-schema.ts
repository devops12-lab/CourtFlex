/**
 * CourtFlex Offline-First Database Schema & Types
 *
 * Maps all 21 logical IndexedDB tables to CourtFlex's actual Laravel domain entities.
 * Controlled by the production kill switch (`VITE_OFFLINE_SYNC_ENABLED`).
 */

export type SyncRecordStatus =
  | "synced"
  | "pending_create"
  | "pending_update"
  | "pending_delete"
  | "syncing"
  | "failed"
  | "conflict";

export type SyncOperationType = "CREATE" | "UPDATE" | "DELETE";

export type SyncOperationStatus =
  | "pending"
  | "processing"
  | "synced"
  | "failed"
  | "conflict";

export interface BaseCachedRecord<T = Record<string, unknown>> {
  localId: string;
  serverId: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  lastSyncedAt: string | null;
  syncStatus: SyncRecordStatus;
  deleted: boolean;
  userId?: string | null;
  clubId?: string | null;
  data: T;
}

export interface CachedScoreRecord extends BaseCachedRecord<Record<string, unknown>> {
  matchId: string;
  eventUuid: string;
  seq: number;
}

export interface CachedParticipantRecord extends BaseCachedRecord<Record<string, unknown>> {
  sessionId: string;
}

export interface CachedBracketRecord extends BaseCachedRecord<Record<string, unknown>> {
  tournamentId: string;
}

export interface CachedOpenPlayMatchRecord extends BaseCachedRecord<Record<string, unknown>> {
  sessionId: string;
}

export interface CachedOpenPlayTeamRecord extends BaseCachedRecord<Record<string, unknown>> {
  sessionId: string;
}

export interface PendingUploadRecord {
  id: string;
  idempotencyKey: string;
  userId: string;
  entityType: "booking_receipt" | "player_avatar" | "court_image" | "open_play_receipt";
  entityId: string | null;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  blob: Blob;
  status: "pending" | "uploading" | "uploaded" | "failed";
  storagePath?: string | null;
  retryCount: number;
  lastError?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SyncOperation {
  id: string;
  idempotencyKey: string;
  entityType: string;
  entityId: string;
  clientTempId?: string;
  dependsOnOperationId?: string;
  operation: SyncOperationType;
  payload: Record<string, unknown>;
  baseVersion?: number | null;
  createdAt: string;
  updatedAt: string;
  userId: string;
  clubId?: string | null;
  status: SyncOperationStatus;
  retryCount: number;
  lastError?: string;
  errorCode?: string;
  nextRetryAt?: string | null;
}

export interface SyncLogRecord {
  id?: number;
  timestamp: string;
  level: "info" | "warn" | "error";
  event: string;
  message: string;
  details?: Record<string, unknown>;
}

export interface SyncConflictRecord {
  id: string;
  serverConflictId?: string | null;
  entityType: string;
  entityId: string;
  reason: string;
  localVersion: number | null;
  serverVersion: number | null;
  localPayload: Record<string, unknown>;
  serverPayload: Record<string, unknown>;
  status: "open" | "resolved_keep_server" | "resolved_apply_local" | "resolved_merged" | "dismissed";
  userId: string;
  createdAt: string;
  resolvedAt?: string | null;
  resolutionNotes?: string | null;
}

export interface SyncMetadataRecord {
  key: string;
  value: string | number | boolean | null;
  updatedAt: string;
}

export interface LocalSettingRecord {
  key: string;
  value: unknown;
  updatedAt: string;
}

export type CachedTableName =
  | "cached_users"
  | "cached_roles"
  | "cached_permissions"
  | "cached_clubs"
  | "cached_courts"
  | "cached_bookings"
  | "cached_matches"
  | "cached_scores"
  | "cached_players"
  | "cached_open_play"
  | "cached_open_play_matches"
  | "cached_open_play_teams"
  | "cached_participants"
  | "cached_profiles"
  | "cached_tournaments"
  | "cached_brackets"
  | "cached_rankings"
  | "cached_payments"
  | "cached_subscriptions";

export function getOfflineSessionTtlHours(): number {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const parsed = Number(env?.VITE_OFFLINE_SESSION_TTL_HOURS ?? 72);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 72;
  } catch {
    return 72;
  }
}

let runtimeOfflineSyncOverride: boolean | null = null;

/**
 * Programmatic override for tests and controlled opt-in.
 */
export function setOfflineSyncEnabled(enabled: boolean | null): void {
  runtimeOfflineSyncOverride = enabled;
}

/**
 * Production safety kill switch.
 * Defaults to `false` unless `VITE_OFFLINE_SYNC_ENABLED === "true"` or explicitly enabled in tests.
 */
export function isOfflineSyncEnabled(): boolean {
  if (runtimeOfflineSyncOverride !== null) {
    return runtimeOfflineSyncOverride;
  }
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    return env?.VITE_OFFLINE_SYNC_ENABLED === "true";
  } catch {
    return false;
  }
}
