import { api } from "../client";
import { applyBootstrapDatasets } from "./data-reconciliation";
import { getOfflineDb, getOrCreateDeviceId, requestPersistentStorage } from "./database";
import { isOfflineSyncEnabled } from "./database-schema";
import { savedHold, takeHold, type EventHold } from "./holds";
import { touchOfflineSession } from "./offline-repository";

/** What "Prepare for offline use" covers: one event, or the venue a person works at. */
export type PreparedKind = "open_play" | "tournament" | "venue";

/**
 * How ready an event is to run without internet.
 * - `not_prepared`: never downloaded on this device.
 * - `downloading`: being downloaded now.
 * - `ready`: everything downloaded and recent.
 * - `incomplete`: something failed to download; prepare again before going offline.
 * - `outdated`: downloaded a while ago, or the event changed since; prepare again while online.
 * - `pending_sync`: changes made here are still waiting to be sent.
 */
export type ReadinessState =
  "not_prepared" | "downloading" | "ready" | "incomplete" | "outdated" | "pending_sync";

export interface PreparedEvent {
  kind: PreparedKind;
  id: string;
  title: string;
  preparedAt: string;
  /** The event's last change on the server when it was downloaded. */
  serverUpdatedAt: string | null;
  matches: number | null;
  participants: number | null;
  /** Matches the server sent that aren't on this device: more than 0 means incomplete. */
  missingMatches: number;
  /** Pages' data that failed to download. */
  failedReads: number;
}

export interface EventReadiness {
  state: ReadinessState;
  prepared: PreparedEvent | null;
  pendingChanges: number;
  /** Which device runs a session or tournament offline, as last seen here. Venues have none. */
  hold: EventHold | null;
}

/** A download older than this is shown as outdated, so the host refreshes it before the event. */
export const PREPARED_FRESH_HOURS = 12;

interface BootstrapPrepared {
  cursor: number;
  permission_version: number;
  offline_session_ttl_hours?: number;
  coverage_window?: { from: string; to: string } | null;
  datasets: Record<string, Array<Record<string, unknown>>>;
  prepared: {
    type: string;
    id: string;
    updated_at: string | null;
    matches: number;
    participants: number;
  } | null;
}

const settingKey = (userId: string, kind: PreparedKind, id: string) =>
  `offline_ready:${userId}:${kind}:${id}`;

const downloading = new Set<string>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Re-render when any readiness changes. */
export function subscribePreparedEvents(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Changes made on this device for this event that haven't reached the server yet. */
async function pendingChangesFor(userId: string, kind: PreparedKind, id: string): Promise<number> {
  const queued = await getOfflineDb().sync_queue.where("userId").equals(userId).toArray();
  return queued.filter((op) => {
    if (op.status === "synced" || op.status === "resolved") return false;
    if (kind === "venue") return String(op.clubId ?? "") === id;
    const payload = (op.payload ?? {}) as Record<string, unknown>;
    const ref = kind === "open_play" ? payload.session_id : payload.tournament_id;
    return String(op.entityId ?? "") === id || String(ref ?? "") === id;
  }).length;
}

function stateOf(
  prepared: PreparedEvent | null,
  pending: number,
  isDownloading: boolean,
  serverUpdatedAt?: string | null,
): ReadinessState {
  if (isDownloading) return "downloading";
  if (!prepared) return "not_prepared";
  if (pending > 0) return "pending_sync";
  if (prepared.failedReads > 0 || prepared.missingMatches > 0) return "incomplete";
  const ageHours = (Date.now() - new Date(prepared.preparedAt).getTime()) / 3_600_000;
  const changedSince =
    !!serverUpdatedAt &&
    !!prepared.serverUpdatedAt &&
    new Date(serverUpdatedAt) > new Date(prepared.serverUpdatedAt);
  if (ageHours > PREPARED_FRESH_HOURS || changedSince) return "outdated";
  return "ready";
}

/**
 * Readiness of one event on this device.
 * @param serverUpdatedAt the event's current last change, when the page has it, so a change since download shows.
 */
export async function getEventReadiness(
  userId: string,
  kind: PreparedKind,
  id: string,
  serverUpdatedAt?: string | null,
): Promise<EventReadiness> {
  const row = await getOfflineDb().local_settings.get(settingKey(userId, kind, id));
  const prepared = (row?.value as PreparedEvent | undefined) ?? null;
  const pendingChanges = await pendingChangesFor(userId, kind, id);
  return {
    state: stateOf(prepared, pendingChanges, downloading.has(settingKey(userId, kind, id)), serverUpdatedAt),
    prepared,
    pendingChanges,
    hold: kind === "venue" ? null : await savedHold(userId, kind, id),
  };
}

/** Every event prepared on this device by this person, newest first, for the sync center. */
export async function listPreparedEvents(userId: string): Promise<Array<PreparedEvent & EventReadiness>> {
  const rows = await getOfflineDb()
    .local_settings.where("key")
    .startsWith(`offline_ready:${userId}:`)
    .toArray();
  const events = await Promise.all(
    rows.map(async (row) => {
      const prepared = row.value as PreparedEvent;
      const readiness = await getEventReadiness(userId, prepared.kind, prepared.id);
      return { ...prepared, ...readiness };
    }),
  );
  return events.sort((a, b) => b.preparedAt.localeCompare(a.preparedAt));
}

/**
 * "Prepare for offline use": downloads the event (or venue) in full while online, checks it all
 * arrived, refreshes the pages' saved data, and records how ready it is.
 *
 * @param refreshPages refreshes the saved data of the pages that show this event; returns how many failed.
 */
export async function prepareForOffline(input: {
  userId: string;
  kind: PreparedKind;
  id: string;
  title: string;
  refreshPages: () => Promise<{ failed: number }>;
  /** The person runs this event: take (or renew) this device's hold on it, unless another device has it. */
  runsEvent?: boolean;
}): Promise<EventReadiness> {
  if (!isOfflineSyncEnabled()) throw new Error("Offline use is switched off for CourtFlex right now.");
  const key = settingKey(input.userId, input.kind, input.id);
  if (downloading.has(key)) return getEventReadiness(input.userId, input.kind, input.id);

  downloading.add(key);
  notify();
  try {
    void requestPersistentStorage();
    const deviceId = await getOrCreateDeviceId();
    const boot = await api<BootstrapPrepared>("/sync/bootstrap", {
      timeoutMs: 120_000,
      query: {
        device_id: deviceId,
        platform: "web",
        app_version: "1.0.0",
        prepare_type: input.kind === "venue" ? undefined : input.kind,
        prepare_id: input.kind === "venue" ? undefined : input.id,
      },
    });
    await applyBootstrapDatasets(
      input.userId,
      boot.cursor,
      boot.permission_version,
      boot.datasets,
      boot.coverage_window ?? null,
    );
    if (boot.offline_session_ttl_hours)
      await touchOfflineSession(input.userId, boot.offline_session_ttl_hours);

    // Check what the server said it sent is really on this device.
    let missingMatches = 0;
    if (boot.prepared && input.kind === "open_play") {
      const local = await getOfflineDb().cached_open_play_matches.where("sessionId").equals(input.id).count();
      missingMatches = Math.max(0, boot.prepared.matches - local);
    } else if (boot.prepared && input.kind === "tournament") {
      const local = await getOfflineDb().cached_brackets.where("tournamentId").equals(input.id).count();
      missingMatches = Math.max(0, boot.prepared.matches - local);
    }

    const { failed } = await input.refreshPages();

    // Running the event offline needs the hold; a hold elsewhere is shown, not taken.
    if (input.runsEvent && input.kind !== "venue") {
      await takeHold(input.userId, input.kind, input.id).catch(() => undefined);
    }

    const prepared: PreparedEvent = {
      kind: input.kind,
      id: input.id,
      title: input.title,
      preparedAt: new Date().toISOString(),
      serverUpdatedAt: boot.prepared?.updated_at ?? null,
      matches: boot.prepared?.matches ?? null,
      participants: boot.prepared?.participants ?? null,
      missingMatches,
      failedReads: failed,
    };
    await getOfflineDb().local_settings.put({ key, value: prepared, updatedAt: prepared.preparedAt });
  } finally {
    downloading.delete(key);
    notify();
  }
  return getEventReadiness(input.userId, input.kind, input.id);
}
