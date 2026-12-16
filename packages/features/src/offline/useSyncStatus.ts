import { useSyncExternalStore } from "react";
import { syncStatusStore, type SyncStatusSnapshot } from "@courtflex/api";

export function useSyncStatus(): SyncStatusSnapshot {
  return useSyncExternalStore(
    syncStatusStore.subscribe,
    syncStatusStore.getSnapshot,
    syncStatusStore.getSnapshot,
  );
}
