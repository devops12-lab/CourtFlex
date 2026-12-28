import { api } from "../client";
import { appendSyncLog } from "./cache-manager";
import { getOfflineDb } from "./database";
import type { ConflictAction, ConflictReview, SyncConflictRecord } from "./database-schema";
import { syncEvents } from "./sync-events";

export interface ServerConflictDto {
  id: string;
  entity_type: string;
  entity_id: string;
  reason: string;
  local_version: number | null;
  server_version: number | null;
  local_payload: Record<string, unknown>;
  server_payload: Record<string, unknown>;
  status: SyncConflictRecord["status"];
  resolved_at: string | null;
  resolution_notes: string | null;
  created_at: string;
  summary?: string;
  reason_text?: string;
  message?: string | null;
  made_by?: { id: string; name: string } | null;
  device?: { id: string | null; name: string | null; platform: string | null };
  made_at?: string | null;
  client_operation_id?: string | null;
  waiting?: Array<{ client_operation_id: string; entity_type: string; summary: string }>;
  actions?: ConflictAction[];
  needs_note?: boolean;
  resolved_by?: { id: string; name: string } | null;
  retried?: Array<{
    client_operation_id: string;
    status: string;
    entity_id: string | null;
    error_message: string | null;
  }>;
}

const toReview = (c: ServerConflictDto): ConflictReview => ({
  summary: c.summary ?? c.entity_type,
  reasonText: c.reason_text ?? c.reason,
  message: c.message ?? null,
  madeBy: c.made_by ?? null,
  device: c.device ?? { id: null, name: null, platform: null },
  madeAt: c.made_at ?? c.created_at,
  clientOperationId: c.client_operation_id ?? null,
  waiting: (c.waiting ?? []).map((w) => ({
    clientOperationId: w.client_operation_id,
    entityType: w.entity_type,
    summary: w.summary,
  })),
  actions: c.actions ?? ["keep_server", "dismiss"],
  needsNote: !!c.needs_note,
  resolvedBy: c.resolved_by ?? null,
});

const toRecord = (c: ServerConflictDto, userId: string): SyncConflictRecord => ({
  id: `srv_${c.id}`,
  serverConflictId: c.id,
  entityType: c.entity_type,
  entityId: c.entity_id,
  reason: c.reason,
  localVersion: c.local_version,
  serverVersion: c.server_version,
  localPayload: c.local_payload,
  serverPayload: c.server_payload,
  status: c.status,
  userId,
  createdAt: c.created_at,
  resolvedAt: c.resolved_at,
  resolutionNotes: c.resolution_notes,
  review: toReview(c),
});

/**
 * Once a conflict is settled on CourtFlex (from any device), the change it held and the
 * changes that waited on it are marked reviewed on this device: they stay in the queue's
 * history but are never sent again.
 */
async function markReviewed(conflict: SyncConflictRecord): Promise<void> {
  if (conflict.status === "open" || !conflict.review?.clientOperationId) return;
  const ids = [conflict.review.clientOperationId, ...conflict.review.waiting.map((w) => w.clientOperationId)];
  const db = getOfflineDb();
  await db.transaction("rw", db.sync_queue, async () => {
    for (const id of ids) {
      const op = await db.sync_queue.get(id);
      // A change that waited on it may be pending a retry: CourtFlex has settled it, so it's
      // never sent again (sending it would only be refused as a repeat).
      if (op && (op.status === "conflict" || op.status === "failed" || op.status === "pending")) {
        await db.sync_queue.update(id, {
          status: "resolved",
          lastError:
            conflict.status === "resolved_apply_local"
              ? "Tried again and saved on CourtFlex."
              : "Reviewed on CourtFlex.",
          updatedAt: new Date().toISOString(),
        });
      }
    }
  });
}

/**
 * Downloads the conflicts this person can review (their own, their venues' and the events
 * they run), open and recently settled, so settled ones close here too.
 */
export async function fetchAndStoreConflicts(userId: string): Promise<SyncConflictRecord[]> {
  const db = getOfflineDb();
  const res = await api<{ conflicts: ServerConflictDto[] }>("/sync/conflicts", { query: { status: "all" } });
  const mapped = res.conflicts.map((c) => toRecord(c, userId));
  const known = new Set(mapped.map((c) => c.id));

  await db.transaction("rw", db.sync_conflicts, async () => {
    for (const conflict of mapped) await db.sync_conflicts.put(conflict);
    // Open here but no longer listed (settled long ago, or no longer this person's to review).
    const stale = await db.sync_conflicts
      .where("userId")
      .equals(userId)
      .filter((c) => c.status === "open" && c.id.startsWith("srv_") && !known.has(c.id))
      .toArray();
    for (const c of stale) await db.sync_conflicts.update(c.id, { status: "dismissed" });
  });
  for (const conflict of mapped) await markReviewed(conflict);

  return mapped.filter((c) => c.status === "open");
}

export async function listLocalConflicts(userId: string, onlyOpen = true): Promise<SyncConflictRecord[]> {
  const db = getOfflineDb();
  const rows = await db.sync_conflicts.where("userId").equals(userId).toArray();
  return rows
    .filter((c) => (!onlyOpen ? true : c.status === "open"))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * Settles a conflict on CourtFlex. "retry" sends the change again through every check; if
 * CourtFlex still refuses it, this throws with the reason and the conflict stays open.
 */
export async function resolveConflictOnServer(
  conflictId: string,
  resolution: ConflictAction | "merge",
  notes?: string,
  mergedPayload?: Record<string, unknown>,
): Promise<SyncConflictRecord | null> {
  const db = getOfflineDb();
  const local = await db.sync_conflicts.get(conflictId);
  if (!local) return null;

  const targetServerId = local.serverConflictId ?? conflictId.replace(/^srv_/, "");
  const res = await api<ServerConflictDto>(`/sync/conflicts/${targetServerId}/resolve`, {
    method: "POST",
    body: { resolution, notes, merged_payload: mergedPayload },
  });

  const updated: SyncConflictRecord = res.entity_type
    ? toRecord(res, local.userId)
    : {
        ...local,
        status: res.status,
        resolvedAt: res.resolved_at ?? new Date().toISOString(),
        resolutionNotes: notes ?? null,
      };
  await db.sync_conflicts.put(updated);
  await markReviewed(updated);

  await appendSyncLog(
    "info",
    "conflict_resolved",
    `Resolved ${local.entityType} conflict via ${resolution}`,
    {
      conflictId,
      entityId: local.entityId,
    },
  );

  syncEvents.emit("conflict_resolved", "Conflict resolved and synchronized.", {
    conflictId,
    resolution,
  });
  return updated;
}
