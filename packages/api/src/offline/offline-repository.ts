import { getCachedRecord, upsertCachedRecords } from "./cache-manager";
import { connectivityManager } from "./connectivity-manager";
import { getOfflineDb } from "./database";
import {
  getOfflineSessionTtlHours,
  isOfflineSyncEnabled,
  type CachedTableName,
  type PendingUploadRecord,
} from "./database-schema";
import { syncEvents } from "./sync-events";

const MAX_UPLOAD_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_TOTAL_PENDING_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB

function uuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Stale-While-Revalidate / Offline-First reader.
 * - When offline: reads immediately from IndexedDB without waiting on a network timeout.
 * - When online: fetches fresh data, persists into IndexedDB, and falls back to IndexedDB
 *   on network error.
 */
export async function readOfflineFirst<T>(options: {
  tableName: CachedTableName;
  cacheKey: string;
  fetcher: () => Promise<T>;
  isNetworkError: (err: unknown) => boolean;
}): Promise<T> {
  if (!isOfflineSyncEnabled()) {
    return options.fetcher();
  }

  // Fast path when browser is known offline: serve cached record immediately
  if (!connectivityManager.isBrowserOnline()) {
    const cached = await getCachedRecord<{ value: T }>(options.tableName, options.cacheKey);
    if (cached && "value" in cached.data) {
      return cached.data.value;
    }
  }

  try {
    const fresh = await options.fetcher();
    void upsertCachedRecords(options.tableName, [
      {
        localId: options.cacheKey,
        serverId: options.cacheKey,
        syncStatus: "synced",
        data: { value: fresh },
      },
    ]);
    return fresh;
  } catch (err) {
    if (options.isNetworkError(err)) {
      const cached = await getCachedRecord<{ value: T }>(options.tableName, options.cacheKey);
      if (cached && "value" in cached.data) {
        return cached.data.value;
      }
    }
    throw err;
  }
}

/**
 * Records the last verified online session timestamp so offline access honors
 * the configured offline session TTL (default 72 hours).
 */
export async function touchOfflineSession(
  userId: string,
  ttlHours = getOfflineSessionTtlHours(),
): Promise<void> {
  if (!isOfflineSyncEnabled()) return;
  const db = getOfflineDb();
  const now = new Date();
  const expiresAt = new Date(now.getTime() + Math.max(1, ttlHours) * 60 * 60 * 1000).toISOString();
  await db.sync_metadata.put({
    key: `offline_session_expires_at:${userId}`,
    value: expiresAt,
    updatedAt: now.toISOString(),
  });
}

export async function isOfflineSessionExpired(userId: string): Promise<boolean> {
  if (!isOfflineSyncEnabled()) return false;
  const db = getOfflineDb();
  const row = await db.sync_metadata.get(`offline_session_expires_at:${userId}`);
  if (typeof row?.value !== "string") return false;
  return Date.now() > Date.parse(row.value);
}

/**
 * Queues a file/image Blob into IndexedDB `pending_uploads` with strict size caps
 * (5 MB per file, 25 MB total) so receipts/photos can be captured offline and
 * uploaded idempotently via `POST /api/v1/sync/uploads` on reconnect.
 */
export async function enqueuePendingUpload(input: {
  userId: string;
  entityType: PendingUploadRecord["entityType"];
  entityId?: string | null;
  file: Blob;
  fileName: string;
  mimeType?: string;
}): Promise<PendingUploadRecord> {
  if (!isOfflineSyncEnabled()) {
    throw new Error("You're offline. Connect to the internet to send this file.");
  }
  if (input.file.size > MAX_UPLOAD_FILE_BYTES) {
    throw new Error("File exceeds the 5 MB offline upload limit.");
  }

  const db = getOfflineDb();
  const existingPending = await db.pending_uploads
    .where("userId")
    .equals(input.userId)
    .filter((u) => u.status === "pending" || u.status === "uploading")
    .toArray();

  const currentBytes = existingPending.reduce((sum, u) => sum + u.sizeBytes, 0);
  if (currentBytes + input.file.size > MAX_TOTAL_PENDING_UPLOAD_BYTES) {
    throw new Error(
      "There's no more room for files saved offline. Connect to the internet so they can be sent.",
    );
  }

  const now = new Date().toISOString();
  const record: PendingUploadRecord = {
    id: `upl_${uuid()}`,
    idempotencyKey: `upl_idem_${uuid()}`,
    userId: input.userId,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    fileName: input.fileName,
    mimeType: input.mimeType || input.file.type || "application/octet-stream",
    sizeBytes: input.file.size,
    blob: input.file,
    status: "pending",
    retryCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  await db.pending_uploads.put(record);
  syncEvents.emit("operation_queued", "Attachment saved on this device and queued for upload.", {
    uploadId: record.id,
    entityType: record.entityType,
  });

  return record;
}

export async function listPendingUploadsForUser(userId: string): Promise<PendingUploadRecord[]> {
  const db = getOfflineDb();
  return db.pending_uploads
    .where("userId")
    .equals(userId)
    .filter((u) => u.status === "pending" || u.status === "failed")
    .toArray();
}
