import { appendSyncLog } from "./cache-manager";
import { getOfflineDb } from "./database";
import type { SyncOperation, SyncOperationType } from "./database-schema";
import { computeNextRetryIso, isEligibleForRetry } from "./retry-manager";
import { syncEvents } from "./sync-events";

function generateUuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
}

export interface EnqueueOperationInput {
  entityType: string;
  entityId: string;
  clientTempId?: string;
  dependsOnOperationId?: string;
  operation: SyncOperationType;
  payload: Record<string, unknown>;
  baseVersion?: number | null;
  userId: string;
  clubId?: string | null;
  idempotencyKey?: string;
}

/**
 * Persists a mutation into IndexedDB `sync_queue` before the UI treats it as saved.
 */
export async function enqueueSyncOperation(input: EnqueueOperationInput): Promise<SyncOperation> {
  const db = getOfflineDb();
  const now = new Date().toISOString();
  const op: SyncOperation = {
    id: `op_${generateUuid()}`,
    idempotencyKey: input.idempotencyKey ?? `idem_${generateUuid()}`,
    entityType: input.entityType,
    entityId: input.entityId,
    clientTempId: input.clientTempId,
    dependsOnOperationId: input.dependsOnOperationId,
    operation: input.operation,
    payload: input.payload,
    baseVersion: input.baseVersion ?? null,
    createdAt: now,
    updatedAt: now,
    userId: input.userId,
    clubId: input.clubId ?? null,
    status: "pending",
    retryCount: 0,
    nextRetryAt: null,
  };

  await db.sync_queue.put(op);
  await appendSyncLog("info", "operation_queued", `Queued ${op.operation} on ${op.entityType}`, {
    operationId: op.id,
    entityId: op.entityId,
  });

  syncEvents.emit("operation_queued", "Saved on this device. Waiting for server synchronization.", {
    operationId: op.id,
    entityType: op.entityType,
  });

  return op;
}

/**
 * Orders pending operations by dependency graph (parents first, then chronological).
 */
export function sortOperationsByDependency(ops: SyncOperation[]): SyncOperation[] {
  const byId = new Map<string, SyncOperation>();
  for (const op of ops) byId.set(op.id, op);

  const visited = new Set<string>();
  const ordered: SyncOperation[] = [];

  const visit = (op: SyncOperation) => {
    if (visited.has(op.id)) return;
    visited.add(op.id);
    if (op.dependsOnOperationId) {
      const parent = byId.get(op.dependsOnOperationId);
      if (parent) visit(parent);
    }
    ordered.push(op);
  };

  const sortedByTime = [...ops].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const op of sortedByTime) visit(op);
  return ordered;
}

export async function getEligiblePendingOperations(
  userId: string,
  nowMs = Date.now(),
): Promise<SyncOperation[]> {
  const db = getOfflineDb();
  const rows = await db.sync_queue
    .where("userId")
    .equals(userId)
    .filter((op) => op.status === "pending" && isEligibleForRetry(op.nextRetryAt, nowMs))
    .toArray();

  return sortOperationsByDependency(rows);
}

export async function getAllQueuedOperationsForUser(userId: string): Promise<SyncOperation[]> {
  const db = getOfflineDb();
  const rows = await db.sync_queue.where("userId").equals(userId).toArray();
  return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function markOperationStatus(
  id: string,
  status: SyncOperation["status"],
  patch: Partial<
    Pick<SyncOperation, "lastError" | "errorCode" | "retryCount" | "nextRetryAt" | "entityId">
  > = {},
): Promise<void> {
  const db = getOfflineDb();
  await db.sync_queue.update(id, {
    ...patch,
    status,
    updatedAt: new Date().toISOString(),
  });
}

export async function scheduleOperationRetry(
  id: string,
  errorMessage: string,
  errorCode?: string,
): Promise<void> {
  const db = getOfflineDb();
  const op = await db.sync_queue.get(id);
  if (!op) return;
  const retryCount = op.retryCount + 1;
  await db.sync_queue.update(id, {
    status: "pending",
    retryCount,
    lastError: errorMessage,
    errorCode,
    nextRetryAt: computeNextRetryIso(retryCount - 1),
    updatedAt: new Date().toISOString(),
  });
}

export async function manualRetryOperation(id: string): Promise<void> {
  const db = getOfflineDb();
  await db.sync_queue.update(id, {
    status: "pending",
    nextRetryAt: null,
    lastError: undefined,
    errorCode: undefined,
    updatedAt: new Date().toISOString(),
  });
}

export async function discardQueuedOperation(id: string): Promise<void> {
  const db = getOfflineDb();
  await db.sync_queue.delete(id);
}
