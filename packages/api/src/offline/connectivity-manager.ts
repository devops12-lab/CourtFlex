import { api, ApiError, isSimulatedOffline, subscribeSimulatedNetwork } from "../client";
import { getOrCreateDeviceId } from "./database";
import { isOfflineSyncEnabled } from "./database-schema";
import { syncEvents } from "./sync-events";
import { syncStatusStore } from "./sync-status";

export interface BackendStatusResponse {
  available: boolean;
  server_time: string;
  api_version: string;
  min_client_version: string;
  latest_sequence: number;
  permission_version: number;
  open_conflicts: number;
  user: {
    id: string;
    name: string;
    email: string;
    account_status: string;
  };
  checkpoint: {
    device_id: string;
    last_sequence: number;
    permission_version: number;
    last_synced_at: string | null;
  } | null;
}

/**
 * Connectivity Manager: never assumes `navigator.onLine === true` means the
 * Laravel backend is actually reachable. Combines browser events, simulated
 * offline mode, and lightweight `/api/v1/sync/status` probes.
 */
class ConnectivityManager {
  private lastProbeAt = 0;
  private lastResult = false;
  private inFlight: Promise<BackendStatusResponse | null> | null = null;
  private cleanupFns: Array<() => void> = [];

  isBrowserOnline(): boolean {
    if (isSimulatedOffline()) return false;
    if (typeof navigator === "undefined") return true;
    return navigator.onLine;
  }

  /**
   * Probes `GET /api/v1/sync/status` to confirm real backend reachability and
   * verify that the authenticated session is still valid.
   */
  async probeBackend(force = false): Promise<BackendStatusResponse | null> {
    if (!isOfflineSyncEnabled()) {
      return null;
    }

    const browserOnline = this.isBrowserOnline();
    if (!browserOnline) {
      this.setReachable(false, false);
      return null;
    }

    const now = Date.now();
    if (!force && this.inFlight) {
      return this.inFlight;
    }
    if (!force && now - this.lastProbeAt < 3_000 && this.lastResult) {
      return null;
    }

    this.inFlight = (async () => {
      try {
        const deviceId = await getOrCreateDeviceId();
        // Counts only (how much is waiting), so the venue's Admin can spot a device holding work.
        const queue = syncStatusStore.getSnapshot();
        const status = await api<BackendStatusResponse>("/sync/status", {
          query: {
            device_id: deviceId,
            pending: String(queue.pendingCount),
            failed: String(queue.failedCount),
            conflicts: String(queue.conflictCount),
          },
        });
        this.lastProbeAt = Date.now();
        this.lastResult = Boolean(status?.available);
        syncStatusStore.update({ authRequired: false });
        this.setReachable(true, this.lastResult);
        return status;
      } catch (err) {
        this.lastProbeAt = Date.now();
        if (err instanceof ApiError && err.isUnauthenticated) {
          // Backend IS reachable, but session expired
          this.lastResult = true;
          syncStatusStore.update({ authRequired: true });
          this.setReachable(true, true);
          syncEvents.emit(
            "session_expired",
            "Your session expired. Sign in online to resume synchronization.",
          );
          return null;
        }
        if (err instanceof ApiError && err.status === 503) {
          this.lastResult = false;
          this.setReachable(true, false);
          return null;
        }
        this.lastResult = false;
        this.setReachable(browserOnline, false);
        return null;
      } finally {
        this.inFlight = null;
      }
    })();

    return this.inFlight;
  }

  startListening(onReconnect: () => void): () => void {
    this.stopListening();

    const handleOnline = () => {
      syncStatusStore.update({ browserOnline: this.isBrowserOnline() });
      void this.probeBackend(true).then((status) => {
        if (status?.available) onReconnect();
      });
    };

    const handleOffline = () => {
      this.setReachable(false, false);
    };

    const unsubSim = subscribeSimulatedNetwork(() => {
      if (isSimulatedOffline()) {
        handleOffline();
      } else {
        handleOnline();
      }
    });

    if (typeof window !== "undefined") {
      window.addEventListener("online", handleOnline);
      window.addEventListener("offline", handleOffline);
      this.cleanupFns.push(() => {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
      });
    }

    this.cleanupFns.push(unsubSim);

    return () => this.stopListening();
  }

  stopListening(): void {
    this.cleanupFns.forEach((fn) => fn());
    this.cleanupFns = [];
  }

  private setReachable(browserOnline: boolean, backendReachable: boolean): void {
    const prev = syncStatusStore.getSnapshot();
    syncStatusStore.update({ browserOnline, backendReachable });
    if (prev.backendReachable !== backendReachable) {
      syncEvents.emit(
        "connectivity_changed",
        backendReachable
          ? "Connection restored. Ready to synchronize."
          : "Internet connection lost. Offline mode activated.",
        { browserOnline, backendReachable },
      );
    }
  }
}

export const connectivityManager = new ConnectivityManager();
