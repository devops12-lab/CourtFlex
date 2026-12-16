import type { QueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../client";
import { appendSyncLog, pruneStaleCache } from "./cache-manager";
import { fetchAndStoreConflicts } from "./conflict-manager";
import { connectivityManager } from "./connectivity-manager";
import { getOfflineDb, getOrCreateDeviceId, requestPersistentStorage } from "./database";
import { isOfflineSyncEnabled } from "./database-schema";
import {
  applyBootstrapDatasets,
  applyIdMappings,
  applyPullResult,
  getStoredCursor,
  isUserBootstrapped,
  type PullChangeItem,
  type PullTombstoneItem,
} from "./data-reconciliation";
import { isPermanentSyncError } from "./retry-manager";
import { syncEvents } from "./sync-events";
import {
  getEligiblePendingOperations,
  markOperationStatus,
  scheduleOperationRetry,
} from "./sync-queue";
import { syncStatusStore } from "./sync-status";

interface PushOperationResultDto {
  id: string;
  idempotency_key: string;
  entity_type: string;
  entity_id: string | null;
  client_temp_id?: string | null;
  status: "applied" | "rejected" | "conflict" | "failed";
  duplicate?: boolean;
  server_version?: number | null;
  conflict_id?: string | null;
  error_code?: string | null;
  error_message?: string | null;
}

interface PushResponseDto {
  device_id: string;
  server_time: string;
  latest_sequence: number;
  id_mappings: Record<string, string>;
  results: PushOperationResultDto[];
}

interface PullResponseDto {
  changes: PullChangeItem[];
  tombstones: PullTombstoneItem[];
  next_cursor: number;
  has_more: boolean;
  server_time: string;
  permission_version: number;
}

interface BootstrapResponseDto {
  cursor: number;
  server_time: string;
  permission_version: number;
  datasets: Record<string, Array<Record<string, unknown>>>;
}

const MAX_BATCH_SIZE = 25;

/**
 * Centralized Synchronization Engine.
 * Orchestrates connectivity verification, dependency-ordered push, incremental pull,
 * checkpoint advancement, conflict fetching, and TanStack Query invalidation.
 */
class SyncEngine {
  private activeUserId: string | null = null;
  private queryClient: QueryClient | null = null;
  private syncingLock = false;
  private abortController: AbortController | null = null;

  configure(options: { userId: string | null; queryClient?: QueryClient }): void {
    this.activeUserId = options.userId;
    if (options.queryClient) {
      this.queryClient = options.queryClient;
    }
    syncStatusStore.update({ enabled: isOfflineSyncEnabled() });
    if (options.userId && isOfflineSyncEnabled()) {
      void requestPersistentStorage();
      void this.refreshCounters();
    }
  }

  stop(): void {
    this.abortController?.abort();
    this.abortController = null;
    this.syncingLock = false;
    this.activeUserId = null;
    syncStatusStore.update({ syncing: false, progress: null });
  }

  async refreshCounters(): Promise<void> {
    if (!this.activeUserId || !isOfflineSyncEnabled()) return;
    const db = getOfflineDb();
    const userId = this.activeUserId;

    const [pendingCount, failedCount, conflictCount, lastSyncedMeta] = await Promise.all([
      db.sync_queue.where("userId").equals(userId).filter((o) => o.status === "pending" || o.status === "processing").count(),
      db.sync_queue.where("userId").equals(userId).filter((o) => o.status === "failed").count(),
      db.sync_conflicts.where("userId").equals(userId).filter((c) => c.status === "open").count(),
      db.sync_metadata.get(`last_synced_at:${userId}`),
    ]);

    syncStatusStore.update({
      pendingCount,
      failedCount,
      conflictCount,
      lastSyncedAt: typeof lastSyncedMeta?.value === "string" ? lastSyncedMeta.value : null,
    });
  }

  /**
   * Executes one full synchronization cycle:
   * 1. Check kill switch & mutex lock
   * 2. Probe backend reachability & session validity
   * 3. Bootstrap if first sync for user
   * 4. Push pending operations in dependency-ordered batches
   * 5. Pull incremental changes until caught up
   * 6. Refresh conflicts, counters, and TanStack Query caches
   */
  async syncNow(reason: string = "manual"): Promise<boolean> {
    if (!isOfflineSyncEnabled() || !this.activeUserId) {
      return false;
    }
    if (this.syncingLock) {
      return false;
    }

    const userId = this.activeUserId;
    this.syncingLock = true;
    this.abortController = new AbortController();

    try {
      const status = await connectivityManager.probeBackend(true);
      if (!status?.available) {
        return false;
      }

      // Check if permissions changed on the server
      const db = getOfflineDb();
      const prevPermMeta = await db.sync_metadata.get(`permission_version:${userId}`);
      if (typeof prevPermMeta?.value === "number" && prevPermMeta.value !== status.permission_version) {
        syncEvents.emit("permission_changed", "Your permissions were updated. Refreshing local data.");
      }

      syncStatusStore.update({ syncing: true, lastError: null, progress: null });
      syncEvents.emit("sync_started", "Synchronization started.", { reason });

      const deviceId = await getOrCreateDeviceId();

      // Step 1: Initial bootstrap if never bootstrapped for this user
      const bootstrapped = await isUserBootstrapped(userId);
      if (!bootstrapped) {
        const boot = await api<BootstrapResponseDto>("/sync/bootstrap", {
          query: {
            device_id: deviceId,
            platform: "web",
            app_version: "1.0.0",
          },
        });
        await applyBootstrapDatasets(userId, boot.cursor, boot.permission_version, boot.datasets);
      }

      // Step 2: Push pending operations in dependency-ordered batches
      const pendingOps = await getEligiblePendingOperations(userId);
      let completedOps = 0;
      let conflictDetected = false;

      if (pendingOps.length > 0) {
        syncStatusStore.update({ progress: { completed: 0, total: pendingOps.length } });

        for (let i = 0; i < pendingOps.length; i += MAX_BATCH_SIZE) {
          if (this.abortController.signal.aborted) break;

          const batch = pendingOps.slice(i, i + MAX_BATCH_SIZE);
          for (const op of batch) {
            await markOperationStatus(op.id, "processing");
          }

          try {
            const pushRes = await api<PushResponseDto>("/sync/push", {
              method: "POST",
              body: {
                device_id: deviceId,
                operations: batch.map((op) => ({
                  id: op.id,
                  idempotency_key: op.idempotencyKey,
                  entity_type: op.entityType,
                  entity_id: op.entityId,
                  client_temp_id: op.clientTempId,
                  depends_on_operation_id: op.dependsOnOperationId,
                  operation: op.operation,
                  base_version: op.baseVersion ?? null,
                  payload: op.payload,
                })),
              },
            });

            await applyIdMappings(pushRes.id_mappings ?? {});

            for (const item of pushRes.results) {
              if (item.status === "applied") {
                await markOperationStatus(item.id, "synced", {
                  entityId: item.entity_id ?? undefined,
                  lastError: undefined,
                  errorCode: undefined,
                });
                syncEvents.emit("operation_applied", `Synced ${item.entity_type}.`, {
                  operationId: item.id,
                  entityType: item.entity_type,
                });
              } else if (item.status === "conflict") {
                conflictDetected = true;
                await markOperationStatus(item.id, "conflict", {
                  errorCode: item.error_code ?? "conflict",
                  lastError: item.error_message ?? "Conflict detected.",
                });
                syncEvents.emit("conflict_detected", item.error_message ?? "Some changes require attention.", {
                  operationId: item.id,
                  conflictId: item.conflict_id,
                });
              } else if (item.status === "rejected" || isPermanentSyncError(item.error_code)) {
                await markOperationStatus(item.id, "failed", {
                  errorCode: item.error_code ?? "rejected",
                  lastError: item.error_message ?? "Operation rejected by server.",
                });
                syncEvents.emit("operation_rejected", item.error_message ?? "Operation was rejected by server.", {
                  operationId: item.id,
                  errorCode: item.error_code,
                });
              } else {
                await scheduleOperationRetry(
                  item.id,
                  item.error_message ?? "Temporary sync error.",
                  item.error_code ?? "server_error",
                );
              }

              completedOps += 1;
              syncStatusStore.update({ progress: { completed: completedOps, total: pendingOps.length } });
            }
          } catch (err) {
            const message = err instanceof Error ? err.message : "Network error during sync.";
            const isPermanent = err instanceof ApiError && isPermanentSyncError(err.code, err.status);
            for (const op of batch) {
              if (isPermanent) {
                await markOperationStatus(op.id, "failed", { lastError: message, errorCode: err.code });
              } else {
                await scheduleOperationRetry(op.id, message);
              }
            }
            throw err;
          }
        }
      }

      // Step 3: Incremental pull until caught up
      let cursor = await getStoredCursor(userId);
      let hasMore = true;
      let pages = 0;

      while (hasMore && pages < 20 && !this.abortController.signal.aborted) {
        const pullRes = await api<PullResponseDto>("/sync/pull", {
          method: "POST",
          body: {
            device_id: deviceId,
            cursor,
            ack_cursor: cursor,
            limit: 100,
          },
        });

        await applyPullResult(
          userId,
          pullRes.changes,
          pullRes.tombstones,
          pullRes.next_cursor,
          pullRes.permission_version,
        );

        cursor = pullRes.next_cursor;
        hasMore = pullRes.has_more;
        pages += 1;
      }

      // Step 4: Refresh open conflicts if any exist
      if (conflictDetected || status.open_conflicts > 0) {
        await fetchAndStoreConflicts(userId);
      }

      // Step 5: Background cache hygiene (never deletes unsynced data)
      await pruneStaleCache();

      // Step 6: Invalidate TanStack Query caches so live screens reflect authoritative server state
      if (this.queryClient) {
        await this.queryClient.invalidateQueries();
      }

      await appendSyncLog("info", "sync_completed", `Synchronization completed (${reason}).`, {
        completedOps,
        cursor,
      });

      syncEvents.emit("sync_completed", "Synchronization completed.", { completedOps, cursor });
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Synchronization failed.";
      syncStatusStore.update({ lastError: message });
      await appendSyncLog("error", "sync_failed", message, { reason });
      syncEvents.emit("sync_failed", message, { reason });
      return false;
    } finally {
      this.syncingLock = false;
      this.abortController = null;
      syncStatusStore.update({ syncing: false, progress: null });
      await this.refreshCounters();
    }
  }
}

export const syncEngine = new SyncEngine();
