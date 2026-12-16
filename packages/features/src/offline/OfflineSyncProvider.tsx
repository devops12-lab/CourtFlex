import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { isOfflineSyncEnabled, offlineManager, useMe } from "@courtflex/api";
import { SyncPanelSheet } from "./SyncPanelSheet";

interface SyncPanelContextValue {
  openPanel: () => void;
  closePanel: () => void;
}

const SyncPanelContext = createContext<SyncPanelContextValue>({
  openPanel: () => {},
  closePanel: () => {},
});

export function useSyncPanel(): SyncPanelContextValue {
  return useContext(SyncPanelContext);
}

/**
 * Mounts the centralized Offline Sync Engine for the authenticated user and
 * provides the Sync Panel Sheet trigger across the app layout.
 * Completely dormant when `VITE_OFFLINE_SYNC_ENABLED` is not `"true"`.
 */
export function OfflineSyncProvider({ children }: { children: ReactNode }) {
  const me = useMe();
  const queryClient = useQueryClient();
  const [panelOpen, setPanelOpen] = useState(false);

  const enabled = isOfflineSyncEnabled();
  const userId = me.data?.id;

  useEffect(() => {
    if (!enabled || !userId) {
      offlineManager.stop();
      return;
    }

    offlineManager.startForUser(userId, queryClient);
    return () => {
      offlineManager.stop();
    };
  }, [enabled, userId, queryClient]);

  return (
    <SyncPanelContext.Provider
      value={{
        openPanel: () => setPanelOpen(true),
        closePanel: () => setPanelOpen(false),
      }}
    >
      {children}
      {enabled && (
        <SyncPanelSheet open={panelOpen} onClose={() => setPanelOpen(false)} userId={userId} />
      )}
    </SyncPanelContext.Provider>
  );
}
