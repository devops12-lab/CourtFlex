import type { QueryClient } from "@tanstack/react-query";
import {
  checkUnsyncedWorkForUser,
  claimOfflineData,
  clearSensitiveCacheOnLogout,
  getCachedRecord,
  listCachedRecords,
  upsertCachedRecords,
  type LogoutSafetyCheck,
} from "./cache-manager";
import { connectivityManager } from "./connectivity-manager";
import { isOfflineSyncEnabled } from "./database-schema";
import { syncEngine } from "./sync-engine";
import { enqueueSyncOperation, type EnqueueOperationInput } from "./sync-queue";
import { syncWorker } from "./sync-worker";

/**
 * High-level Offline Manager facade consumed by React hooks and UI providers.
 */
class OfflineManager {
  private currentUserId: string | null = null;

  startForUser(userId: string, queryClient?: QueryClient): void {
    this.currentUserId = userId;
    if (!isOfflineSyncEnabled()) return;
    syncEngine.configure({ userId, queryClient });
    syncWorker.start();
  }

  stop(): void {
    syncWorker.stop();
    syncEngine.stop();
    this.currentUserId = null;
  }

  async checkBeforeLogout(userId?: string): Promise<LogoutSafetyCheck> {
    const uid = userId ?? this.currentUserId;
    if (!uid || !isOfflineSyncEnabled()) {
      return { pendingCount: 0, conflictCount: 0, hasUnsyncedWork: false };
    }
    return checkUnsyncedWorkForUser(uid);
  }

  async handleLogout(options: { userId?: string; discardPending?: boolean } = {}): Promise<void> {
    const uid = options.userId ?? this.currentUserId ?? undefined;
    this.stop();
    if (!isOfflineSyncEnabled()) return;
    await clearSensitiveCacheOnLogout(uid, { discardPending: options.discardPending });
  }

  /**
   * Queues an offline mutation into IndexedDB and triggers immediate sync
   * if the backend is reachable.
   */
  async queueMutation(input: EnqueueOperationInput) {
    const op = await enqueueSyncOperation(input);
    await this.afterQueued();
    return op;
  }

  /** After something was queued: update the counters, and send it now when online. */
  async afterQueued(): Promise<void> {
    await syncEngine.refreshCounters();

    if (connectivityManager.isBrowserOnline()) {
      void syncEngine.syncNow("mutation_queued");
    } else {
      void syncWorker.registerBackgroundSyncTag();
    }
  }

  /** Cache sanitized user session (`Me`) for cold offline boot (never stores passwords/secrets). */
  async cacheAuthenticatedUser(me: Record<string, unknown> & { id: string }): Promise<void> {
    if (!isOfflineSyncEnabled()) return;
    // Someone else used this device before: clear their saved copy, set their unsent work aside.
    await claimOfflineData(me.id);
    await upsertCachedRecords("cached_users", [
      {
        localId: "current_me",
        serverId: me.id,
        userId: me.id,
        syncStatus: "synced",
        data: me,
      },
    ]);
  }

  async getCachedAuthenticatedUser<T = Record<string, unknown>>(): Promise<T | null> {
    if (!isOfflineSyncEnabled()) return null;
    const record = await getCachedRecord<T>("cached_users", "current_me");
    return record?.data ?? null;
  }

  async getCachedBookings<T = Record<string, unknown>>(
    userId?: string,
  ): Promise<Array<T & { _syncStatus: string }>> {
    if (!isOfflineSyncEnabled()) return [];
    const rows = await listCachedRecords<T>("cached_bookings", userId ? { userId } : undefined);
    return rows.map((r) => ({ ...r.data, _syncStatus: r.syncStatus }));
  }
}

export const offlineManager = new OfflineManager();
