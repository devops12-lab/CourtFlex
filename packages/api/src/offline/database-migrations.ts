import type Dexie from "dexie";

/**
 * Versioned IndexedDB schema definitions for CourtFlex.
 * Never drops user data across application upgrades; add incremental
 * `db.version(N)` blocks with `.upgrade(...)` handlers for future schema changes.
 */
export const SCHEMA_V1: Record<string, string> = {
  cached_users: "localId, serverId, syncStatus, updatedAt, deleted",
  cached_roles: "localId, serverId, syncStatus, updatedAt, deleted",
  cached_permissions: "localId, serverId, userId, clubId, syncStatus, updatedAt",
  cached_clubs: "localId, serverId, syncStatus, updatedAt, deleted",
  cached_courts: "localId, serverId, clubId, syncStatus, updatedAt, deleted",
  cached_bookings: "localId, serverId, clubId, userId, syncStatus, updatedAt, deleted",
  cached_matches: "localId, serverId, clubId, userId, syncStatus, updatedAt, deleted",
  cached_scores: "localId, serverId, matchId, eventUuid, seq, syncStatus, updatedAt",
  cached_players: "localId, serverId, syncStatus, updatedAt, deleted",
  cached_open_play: "localId, serverId, clubId, syncStatus, updatedAt, deleted",
  cached_participants: "localId, serverId, sessionId, userId, syncStatus, updatedAt, deleted",
  cached_tournaments: "localId, serverId, clubId, syncStatus, updatedAt, deleted",
  cached_brackets: "localId, serverId, tournamentId, syncStatus, updatedAt, deleted",
  cached_rankings: "localId, serverId, userId, syncStatus, updatedAt",
  cached_payments: "localId, serverId, clubId, userId, syncStatus, updatedAt",
  cached_subscriptions: "localId, serverId, clubId, syncStatus, updatedAt",
  sync_queue: "id, &idempotencyKey, entityType, entityId, userId, status, nextRetryAt, createdAt",
  sync_logs: "++id, timestamp, level, event",
  sync_conflicts: "id, serverConflictId, entityType, entityId, userId, status, createdAt",
  sync_metadata: "key, updatedAt",
  local_settings: "key, updatedAt",
};

export const SCHEMA_V2: Record<string, string> = {
  ...SCHEMA_V1,
  cached_open_play_matches: "localId, serverId, sessionId, syncStatus, updatedAt, deleted",
  cached_open_play_teams: "localId, serverId, sessionId, syncStatus, updatedAt, deleted",
  cached_profiles: "localId, serverId, userId, syncStatus, updatedAt",
  pending_uploads: "id, &idempotencyKey, entityType, entityId, userId, status, createdAt",
};

export function applyDatabaseMigrations(db: Dexie): void {
  db.version(1).stores(SCHEMA_V1);
  db.version(2).stores(SCHEMA_V2);
}
