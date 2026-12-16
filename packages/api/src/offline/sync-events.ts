export type SyncEventType =
  | "connectivity_changed"
  | "sync_started"
  | "sync_completed"
  | "sync_failed"
  | "operation_queued"
  | "operation_applied"
  | "operation_rejected"
  | "conflict_detected"
  | "conflict_resolved"
  | "session_expired"
  | "permission_changed";

export interface SyncEvent {
  type: SyncEventType;
  message: string;
  timestamp: string;
  payload?: Record<string, unknown>;
}

type SyncEventListener = (event: SyncEvent) => void;

class SyncEventBus {
  private readonly listeners = new Set<SyncEventListener>();

  subscribe(listener: SyncEventListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  emit(type: SyncEventType, message: string, payload?: Record<string, unknown>): void {
    const event: SyncEvent = {
      type,
      message,
      timestamp: new Date().toISOString(),
      payload,
    };
    this.listeners.forEach((listener) => {
      try {
        listener(event);
      } catch {
        // Isolate listener failures.
      }
    });
  }
}

export const syncEvents = new SyncEventBus();
