export type GlobalSyncIndicatorState =
  | "online"
  | "offline"
  | "syncing"
  | "pending"
  | "failed"
  | "conflict";

export interface SyncStatusSnapshot {
  enabled: boolean;
  browserOnline: boolean;
  backendReachable: boolean;
  syncing: boolean;
  indicator: GlobalSyncIndicatorState;
  label: string;
  pendingCount: number;
  failedCount: number;
  conflictCount: number;
  lastSyncedAt: string | null;
  lastError: string | null;
  progress: { completed: number; total: number } | null;
}

const LABELS: Record<GlobalSyncIndicatorState, string> = {
  online: "Connected",
  offline: "Offline Mode",
  syncing: "Synchronizing",
  pending: "Changes Pending",
  failed: "Sync Failed",
  conflict: "Requires Attention",
};

export function computeIndicatorState(input: {
  browserOnline: boolean;
  backendReachable: boolean;
  syncing: boolean;
  pendingCount: number;
  failedCount: number;
  conflictCount: number;
}): { indicator: GlobalSyncIndicatorState; label: string } {
  let indicator: GlobalSyncIndicatorState;
  if (!input.browserOnline || !input.backendReachable) {
    indicator = "offline";
  } else if (input.syncing) {
    indicator = "syncing";
  } else if (input.conflictCount > 0) {
    indicator = "conflict";
  } else if (input.failedCount > 0) {
    indicator = "failed";
  } else if (input.pendingCount > 0) {
    indicator = "pending";
  } else {
    indicator = "online";
  }

  return { indicator, label: LABELS[indicator] };
}

type StatusListener = () => void;

class SyncStatusStore {
  private snapshot: SyncStatusSnapshot = {
    enabled: false,
    browserOnline: typeof navigator !== "undefined" ? navigator.onLine : true,
    backendReachable: typeof navigator !== "undefined" ? navigator.onLine : true,
    syncing: false,
    indicator: "online",
    label: "Connected",
    pendingCount: 0,
    failedCount: 0,
    conflictCount: 0,
    lastSyncedAt: null,
    lastError: null,
    progress: null,
  };

  private readonly listeners = new Set<StatusListener>();

  getSnapshot = (): SyncStatusSnapshot => this.snapshot;

  subscribe = (listener: StatusListener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  update(patch: Partial<SyncStatusSnapshot>): void {
    const next = { ...this.snapshot, ...patch };
    const derived = computeIndicatorState(next);
    this.snapshot = { ...next, ...derived };
    this.listeners.forEach((l) => l());
  }
}

export const syncStatusStore = new SyncStatusStore();
