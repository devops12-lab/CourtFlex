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
import { touchOfflineSession } from "./offline-repository";
import { syncEvents } from "./sync-events";
import { broadcastSyncEvent, subscribeSyncBroadcast, SYNC_TAB_ID, withSyncLeaderLock } from "./sync-lock";
import { getEligiblePendingOperations, markOperationStatus, scheduleOperationRetry } from "./sync-queue";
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
  requires_rebootstrap?: boolean;
  server_time: string;
  permission_version: number;
}

interface BootstrapResponseDto {
  cursor: number;
  server_time: string;
  permission_version: number;
  offline_session_ttl_hours?: number;
  coverage_window?: { from: string; to: string };
  datasets: Record<string, Array<Record<string, unknown>>>;
}

const MAX_BATCH_SIZE = 25;

/**
 * Centralized Synchronization Engine.
 * Orchestrates connectivity verification, dependency-ordered push, incremental pull,
 * checkpoint advancement, conflict fetching, and TanStack Query invalidation.
 */
/** Syncs that run by themselves. The others follow something the person did, or a lost connection. */
const ROUTINE_SYNCS = new Set(["startup", "foreground", "periodic"]);
/** What a routine sync with nothing new leaves alone: anything loaded this recently. */
const RECENT_MS = 30_000;

class SyncEngine {
  private activeUserId: string | null = null;
  private queryClient: QueryClient | null = null;
  private syncingLock = false;
  private abortController: AbortController | null = null;
  private unsubBroadcast: (() => void) | null = null;

  configure(options: { userId: string | null; queryClient?: QueryClient }): void {
    this.activeUserId = options.userId;
    if (options.queryClient) {
      this.queryClient = options.queryClient;
    }
    syncStatusStore.update({ enabled: isOfflineSyncEnabled() });
    this.unsubBroadcast?.();
    this.unsubBroadcast = null;
    if (options.userId && isOfflineSyncEnabled()) {
      void requestPersistentStorage();
      void this.refreshCounters();
      this.unsubBroadcast = subscribeSyncBroadcast((msg) => {
        if (msg.type === "sync_completed" && (!msg.userId || msg.userId === this.activeUserId)) {
          void this.refreshCounters();
          if (this.queryClient && msg.tabId !== SYNC_TAB_ID && msg.changed !== false) {
            void this.queryClient.invalidateQueries();
          }
        }
      });
    }
  }

  stop(): void {
    this.abortController?.abort();
    this.abortController = null;
    this.unsubBroadcast?.();
    this.unsubBroadcast = null;
    this.syncingLock = false;
    this.activeUserId = null;
    syncStatusStore.update({ syncing: false, progress: null });
  }

  async refreshCounters(): Promise<void> {
    if (!this.activeUserId || !isOfflineSyncEnabled()) return;
    const db = getOfflineDb();
    const userId = this.activeUserId;

    const [pendingCount, pendingUploadCount, failedCount, conflictCount, lastSyncedMeta, bootstrapped] =
      await Promise.all([
        db.sync_queue
          .where("userId")
          .equals(userId)
          .filter((o) => o.status === "pending" || o.status === "processing")
          .count(),
        db.pending_uploads
          .where("userId")
          .equals(userId)
          .filter((u) => u.status === "pending" || u.status === "uploading")
          .count(),
        db.sync_queue
          .where("userId")
          .equals(userId)
          .filter((o) => o.status === "failed")
          .count(),
        db.sync_conflicts
          .where("userId")
          .equals(userId)
          .filter((c) => c.status === "open")
          .count(),
        db.sync_metadata.get(`last_synced_at:${userId}`),
        isUserBootstrapped(userId),
      ]);

    syncStatusStore.update({
      pendingCount,
      pendingUploadCount,
      failedCount,
      conflictCount,
      provisioningState: bootstrapped ? "ready" : syncStatusStore.getSnapshot().provisioningState,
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

    const lockOutcome = await withSyncLeaderLock(() => this.runSyncCycle(reason));
    return lockOutcome.acquired ? Boolean(lockOutcome.result) : false;
  }

  private async runSyncCycle(reason: string): Promise<boolean> {
    if (!this.activeUserId) return false;
    const userId = this.activeUserId;
    this.syncingLock = true;
    this.abortController = new AbortController();

    try {
      const before = syncStatusStore.getSnapshot();
      const wasCutOff = !before.browserOnline || !before.backendReachable;
      const status = await connectivityManager.probeBackend(true);
      if (!status?.available) {
        return false;
      }

      await touchOfflineSession(userId);

      // Check if permissions changed on the server
      const db = getOfflineDb();
      const prevPermMeta = await db.sync_metadata.get(`permission_version:${userId}`);
      let changed = !ROUTINE_SYNCS.has(reason) || (wasCutOff && reason !== "startup");
      if (typeof prevPermMeta?.value === "number" && prevPermMeta.value !== status.permission_version) {
        changed = true;
        syncEvents.emit("permission_changed", "Your permissions were updated. Refreshing local data.");
      }

      syncStatusStore.update({ syncing: true, lastError: null, progress: null });
      syncEvents.emit("sync_started", "Synchronization started.", { reason });

      const deviceId = await getOrCreateDeviceId();

      // Step 1: Initial bootstrap if never bootstrapped for this user
      const bootstrapped = await isUserBootstrapped(userId);
      if (!bootstrapped) {
        syncStatusStore.update({ provisioningState: "downloading" });
        const boot = await api<BootstrapResponseDto>("/sync/bootstrap", {
          // A first download can be large on slow data.
          timeoutMs: 120_000,
          query: {
            device_id: deviceId,
            platform: "web",
            app_version: "1.0.0",
          },
        });
        await applyBootstrapDatasets(
          userId,
          boot.cursor,
          boot.permission_version,
          boot.datasets,
          boot.coverage_window ?? null,
        );
        if (boot.offline_session_ttl_hours) {
          await touchOfflineSession(userId, boot.offline_session_ttl_hours);
        }
        syncStatusStore.update({ provisioningState: "ready" });
      }

      // Step 1.5: Upload pending offline attachments before dependent mutations
      const pendingUploads = await db.pending_uploads
        .where("userId")
        .equals(userId)
        .filter((u) => u.status === "pending")
        .toArray();

      changed ||= pendingUploads.length > 0;
      for (const upload of pendingUploads) {
        if (this.abortController.signal.aborted) break;
        await db.pending_uploads.update(upload.id, {
          status: "uploading",
          updatedAt: new Date().toISOString(),
        });
        try {
          const form = new FormData();
          form.append("device_id", deviceId);
          form.append("client_upload_id", upload.id);
          form.append("idempotency_key", upload.idempotencyKey);
          form.append("entity_type", upload.entityType);
          if (upload.entityId) form.append("entity_id", upload.entityId);
          form.append("file", upload.blob, upload.fileName);

          const res = await api<{ storage_path: string | null }>("/sync/uploads", {
            method: "POST",
            body: form,
          });
          await db.pending_uploads.update(upload.id, {
            status: "uploaded",
            storagePath: res.storage_path ?? null,
            updatedAt: new Date().toISOString(),
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : "The file couldn't be sent.";
          await db.pending_uploads.update(upload.id, {
            status: "failed",
            retryCount: upload.retryCount + 1,
            lastError: msg,
            updatedAt: new Date().toISOString(),
          });
        }
      }

      // Step 2: Push pending operations in dependency-ordered batches
      const pendingOps = await getEligiblePendingOperations(userId);
      let completedOps = 0;
      let conflictDetected = false;

      changed ||= pendingOps.length > 0;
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
              timeoutMs: 120_000,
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
                  lastError: item.error_message ?? "This was changed somewhere else while you were offline.",
                });
                syncEvents.emit("conflict_detected", item.error_message ?? "Some changes need your choice.", {
                  operationId: item.id,
                  conflictId: item.conflict_id,
                });
              } else if (item.status === "rejected" || isPermanentSyncError(item.error_code)) {
                await markOperationStatus(item.id, "failed", {
                  errorCode: item.error_code ?? "rejected",
                  lastError: item.error_message ?? "CourtFlex couldn't save this change.",
                });
                syncEvents.emit(
                  "operation_rejected",
                  item.error_message ?? "CourtFlex couldn't save this change.",
                  {
                    operationId: item.id,
                    errorCode: item.error_code,
                  },
                );
              } else {
                await scheduleOperationRetry(
                  item.id,
                  item.error_message ?? "This change couldn't be sent yet. It will be tried again.",
                  item.error_code ?? "server_error",
                );
              }

              completedOps += 1;
              syncStatusStore.update({ progress: { completed: completedOps, total: pendingOps.length } });
            }
          } catch (err) {
            const message =
              err instanceof Error ? err.message : "The connection dropped before this was sent.";
            // Work done before a sign-in ran out waits for the next sign-in.
            const isPermanent =
              err instanceof ApiError && !err.isUnauthenticated && isPermanentSyncError(err.code, err.status);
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

        if (pullRes.requires_rebootstrap) {
          syncStatusStore.update({ provisioningState: "downloading" });
          const boot = await api<BootstrapResponseDto>("/sync/bootstrap", {
            query: {
              device_id: deviceId,
              platform: "web",
              app_version: "1.0.0",
            },
          });
          await applyBootstrapDatasets(
            userId,
            boot.cursor,
            boot.permission_version,
            boot.datasets,
            boot.coverage_window ?? null,
          );
          syncStatusStore.update({ provisioningState: "ready" });
          changed = true;
          cursor = boot.cursor;
          hasMore = false;
          break;
        }

        await applyPullResult(
          userId,
          pullRes.changes,
          pullRes.tombstones,
          pullRes.next_cursor,
          pullRes.permission_version,
        );

        changed ||= pullRes.changes.length > 0 || pullRes.tombstones.length > 0;
        cursor = pullRes.next_cursor;
        hasMore = pullRes.has_more;
        pages += 1;
      }

      // Step 4: Refresh open conflicts if any exist
      if (conflictDetected || status.open_conflicts > 0) {
        changed ||= conflictDetected;
        await fetchAndStoreConflicts(userId);
      }

      // Step 5: Background cache hygiene (never deletes unsynced data)
      await pruneStaleCache();

      // Step 6: Refresh live screens. A routine sync with nothing new only refreshes what is
      // getting old, so opening a page doesn't load everything again straight away.
      if (this.queryClient) {
        const oldest = Date.now() - RECENT_MS;
        await this.queryClient.invalidateQueries(
          changed
            ? undefined
            : {
                predicate: ({ state }) => state.fetchStatus !== "fetching" && state.dataUpdatedAt < oldest,
              },
        );
      }

      await appendSyncLog("info", "sync_completed", `Synchronization completed (${reason}).`, {
        completedOps,
        cursor,
      });

      broadcastSyncEvent({ type: "sync_completed", userId, tabId: SYNC_TAB_ID, changed });
      syncEvents.emit("sync_completed", "Synchronization completed.", { completedOps, cursor });
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Your changes couldn't be sent. Try again.";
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
