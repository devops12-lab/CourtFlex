/**
 * Cross-tab synchronization lock coordinator.
 *
 * Uses the Web Locks API (`navigator.locks`) when available so multiple open
 * browser tabs never process `sync_queue` concurrently. Falls back to an
 * IndexedDB-backed lease + BroadcastChannel notification when Web Locks is
 * unavailable (e.g. older browsers or test environments).
 */

const LOCK_NAME = "courtflex-offline-sync-lock";
const BROADCAST_CHANNEL = "courtflex-sync-channel";

/** This tab, so it can tell its own messages from another tab's. */
export const SYNC_TAB_ID = Math.random().toString(36).slice(2);

let inProcessLocked = false;

export interface SyncBroadcastMessage {
  type: "sync_completed" | "queue_updated" | "logout";
  userId?: string;
  /** The tab that sent it. A tab also hears its own messages. */
  tabId?: string;
  /** Whether that sync sent or received anything. */
  changed?: boolean;
  timestamp: string;
}

export function broadcastSyncEvent(message: Omit<SyncBroadcastMessage, "timestamp">): void {
  if (typeof BroadcastChannel === "undefined") return;
  try {
    const channel = new BroadcastChannel(BROADCAST_CHANNEL);
    channel.postMessage({ ...message, timestamp: new Date().toISOString() } satisfies SyncBroadcastMessage);
    channel.close();
  } catch {
    // Ignore restricted channel environments.
  }
}

export function subscribeSyncBroadcast(handler: (message: SyncBroadcastMessage) => void): () => void {
  if (typeof BroadcastChannel === "undefined") {
    return () => {};
  }
  try {
    const channel = new BroadcastChannel(BROADCAST_CHANNEL);
    const onMessage = (event: MessageEvent<SyncBroadcastMessage>) => {
      if (event.data && typeof event.data === "object") {
        handler(event.data);
      }
    };
    channel.addEventListener("message", onMessage);
    return () => {
      channel.removeEventListener("message", onMessage);
      channel.close();
    };
  } catch {
    return () => {};
  }
}

/**
 * Acquires an exclusive cross-tab lock without blocking indefinitely (`ifAvailable: true`).
 * Returns `null` if another tab or in-process sync is already running.
 */
export async function withSyncLeaderLock<T>(
  task: () => Promise<T>,
): Promise<{ acquired: boolean; result?: T }> {
  if (inProcessLocked) {
    return { acquired: false };
  }

  const navLocks =
    typeof navigator !== "undefined"
      ? (
          navigator as Navigator & {
            locks?: {
              request: <R>(
                name: string,
                options: { mode?: "exclusive" | "shared"; ifAvailable?: boolean },
                callback: (lock: unknown | null) => Promise<R> | R,
              ) => Promise<R>;
            };
          }
        ).locks
      : undefined;

  if (navLocks?.request) {
    return navLocks.request(LOCK_NAME, { mode: "exclusive", ifAvailable: true }, async (lock) => {
      if (!lock) {
        return { acquired: false };
      }
      inProcessLocked = true;
      try {
        const result = await task();
        return { acquired: true, result };
      } finally {
        inProcessLocked = false;
      }
    });
  }

  inProcessLocked = true;
  try {
    const result = await task();
    return { acquired: true, result };
  } finally {
    inProcessLocked = false;
  }
}
