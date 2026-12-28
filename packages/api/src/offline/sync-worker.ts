import { connectivityManager } from "./connectivity-manager";
import { isOfflineSyncEnabled } from "./database-schema";
import { syncEngine } from "./sync-engine";
import { syncStatusStore } from "./sync-status";

const PERIODIC_SYNC_INTERVAL_MS = 45_000;

/**
 * Multi-trigger synchronization scheduler.
 * Does NOT depend on the Background Sync API (which is absent on Safari/iOS/Firefox),
 * while still registering a Background Sync tag when supported.
 */
class SyncWorker {
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private cleanups: Array<() => void> = [];
  private started = false;

  start(): void {
    if (this.started || !isOfflineSyncEnabled()) return;
    this.started = true;

    const trigger = (reason: string) => {
      void syncEngine.syncNow(reason);
    };

    // 1. Reconnection via ConnectivityManager
    const unsubConn = connectivityManager.startListening(() => trigger("reconnect"));
    this.cleanups.push(unsubConn);

    // 2. App foregrounding / visibility change
    if (typeof document !== "undefined") {
      const onVisibility = () => {
        if (document.visibilityState === "visible") {
          trigger("foreground");
        }
      };
      document.addEventListener("visibilitychange", onVisibility);
      this.cleanups.push(() => document.removeEventListener("visibilitychange", onVisibility));
    }

    // 3. Periodic check while active (handles retry backoff timers and other-device changes)
    this.intervalId = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      const snap = syncStatusStore.getSnapshot();
      if (snap.browserOnline && !snap.syncing) {
        trigger("periodic");
      }
    }, PERIODIC_SYNC_INTERVAL_MS);

    // 4. Optional Background Sync API registration (progressive enhancement only)
    void this.registerBackgroundSyncTag();

    // 5. Initial startup sync
    trigger("startup");
  }

  stop(): void {
    if (this.intervalId !== null) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    this.cleanups.forEach((fn) => fn());
    this.cleanups = [];
    this.started = false;
  }

  async registerBackgroundSyncTag(): Promise<void> {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    try {
      const registration = await navigator.serviceWorker.ready;
      const syncReg = (registration as unknown as { sync?: { register: (tag: string) => Promise<void> } })
        .sync;
      if (syncReg) {
        await syncReg.register("courtflex-sync");
      }
    } catch {
      // Gracefully ignore when Background Sync is unsupported or denied.
    }
  }
}

export const syncWorker = new SyncWorker();
