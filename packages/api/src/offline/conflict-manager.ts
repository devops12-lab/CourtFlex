import { api } from "../client";
import { appendSyncLog } from "./cache-manager";
import { getOfflineDb } from "./database";
import type { SyncConflictRecord } from "./database-schema";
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
}

export async function fetchAndStoreConflicts(userId: string): Promise<SyncConflictRecord[]> {
  const db = getOfflineDb();
  const res = await api<{ conflicts: ServerConflictDto[] }>("/sync/conflicts", {
    query: { status: "open" },
  });

  const mapped: SyncConflictRecord[] = res.conflicts.map((c) => ({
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
  }));

  await db.transaction("rw", db.sync_conflicts, async () => {
    for (const conflict of mapped) {
      await db.sync_conflicts.put(conflict);
    }
  });

  return mapped;
}

export async function listLocalConflicts(userId: string, onlyOpen = true): Promise<SyncConflictRecord[]> {
  const db = getOfflineDb();
  const rows = await db.sync_conflicts.where("userId").equals(userId).toArray();
  return rows
    .filter((c) => (!onlyOpen ? true : c.status === "open"))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function resolveConflictOnServer(
  conflictId: string,
  resolution: "keep_server" | "apply_local" | "merge" | "dismiss",
  notes?: string,
  mergedPayload?: Record<string, unknown>,
): Promise<void> {
  const db = getOfflineDb();
  const local = await db.sync_conflicts.get(conflictId);
  if (!local) return;

  const targetServerId = local.serverConflictId ?? conflictId.replace(/^srv_/, "");
  const res = await api<{ id: string; status: SyncConflictRecord["status"]; resolved_at: string | null }>(
    `/sync/conflicts/${targetServerId}/resolve`,
    {
      method: "POST",
      body: {
        resolution,
        notes,
        merged_payload: mergedPayload,
      },
    },
  );

  await db.sync_conflicts.update(conflictId, {
    status: res.status,
    resolvedAt: res.resolved_at ?? new Date().toISOString(),
    resolutionNotes: notes ?? null,
  });

  await appendSyncLog("info", "conflict_resolved", `Resolved ${local.entityType} conflict via ${resolution}`, {
    conflictId,
    entityId: local.entityId,
  });

  syncEvents.emit("conflict_resolved", "Conflict resolved and synchronized.", {
    conflictId,
    resolution,
  });
}
