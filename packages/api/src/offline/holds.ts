import { api, ApiError } from "../client";
import { getOfflineDb, getOrCreateDeviceId } from "./database";

/** Events one device runs offline. A venue has no hold. */
export type HoldableKind = "open_play" | "tournament";

/** Who runs an event offline, as last seen by this device. */
export interface EventHold {
  /** This device runs it: offline, only it changes the queue, matches, courts and bracket. */
  heldHere: boolean;
  /** The person and device running it, when it's held at all. */
  holder: {
    userName: string;
    deviceLabel: string | null;
    since: string | null;
    expiresAt: string | null;
  } | null;
  checkedAt: string;
}

interface HoldPayload {
  can_hold: boolean;
  held_here: boolean;
  hold: {
    device_id: string;
    device_label: string | null;
    user_id: string;
    user_name: string;
    since: string | null;
    expires_at: string | null;
  } | null;
}

/** A short, readable name for this device, so a host knows which of their devices runs the event. */
export function deviceLabel(): string {
  if (typeof navigator === "undefined") return "This device";
  const ua = navigator.userAgent;
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /Chrome\//.test(ua)
      ? "Chrome"
      : /Firefox\//.test(ua)
        ? "Firefox"
        : /Safari\//.test(ua)
          ? "Safari"
          : "Browser";
  const system = /Android/.test(ua)
    ? "Android"
    : /iPhone|iPad|iPod/.test(ua)
      ? "iPhone or iPad"
      : /Windows/.test(ua)
        ? "Windows"
        : /Mac OS X/.test(ua)
          ? "Mac"
          : /Linux/.test(ua)
            ? "Linux"
            : "a device";
  return `${browser} on ${system}`;
}

const holdKey = (userId: string, kind: HoldableKind, id: string) => `offline_hold:${userId}:${kind}:${id}`;

function toHold(payload: HoldPayload): EventHold {
  return {
    heldHere: payload.held_here,
    holder: payload.hold
      ? {
          userName: payload.hold.user_name,
          deviceLabel: payload.hold.device_label,
          since: payload.hold.since,
          expiresAt: payload.hold.expires_at,
        }
      : null,
    checkedAt: new Date().toISOString(),
  };
}

async function remember(userId: string, kind: HoldableKind, id: string, hold: EventHold): Promise<EventHold> {
  await getOfflineDb().local_settings.put({
    key: holdKey(userId, kind, id),
    value: hold,
    updatedAt: hold.checkedAt,
  });
  return hold;
}

/** The hold as last seen on this device; works offline. */
export async function savedHold(userId: string, kind: HoldableKind, id: string): Promise<EventHold | null> {
  const row = await getOfflineDb().local_settings.get(holdKey(userId, kind, id));
  return (row?.value as EventHold | undefined) ?? null;
}

/**
 * Whether this device may run the event's queue, matches, courts and bracket while offline.
 * Only the device the server gave the hold to; the server checks again when changes arrive.
 */
export async function isOfflineHolder(userId: string, kind: HoldableKind, id: string): Promise<boolean> {
  const hold = await savedHold(userId, kind, id);
  if (!hold?.heldHere) return false;
  return !hold.holder?.expiresAt || new Date(hold.holder.expiresAt) > new Date();
}

const holdQuery = async (kind: HoldableKind, id: string) => ({
  event_type: kind,
  event_id: id,
  device_id: await getOrCreateDeviceId(),
});

/** Asks the server who runs the event now (someone may have taken over), and remembers it. */
export async function refreshHold(userId: string, kind: HoldableKind, id: string): Promise<EventHold | null> {
  try {
    const payload = await api<HoldPayload>("/sync/holds", { query: await holdQuery(kind, id) });
    return remember(userId, kind, id, toHold(payload));
  } catch {
    // Offline or refused: keep what was last seen.
    return savedHold(userId, kind, id);
  }
}

/**
 * Takes the hold for this device (or renews it). With `takeOver`, moves it here from another
 * device; the server records who did. Without it, a hold elsewhere is reported, not taken.
 */
export async function takeHold(
  userId: string,
  kind: HoldableKind,
  id: string,
  takeOver = false,
): Promise<EventHold> {
  try {
    const payload = await api<HoldPayload>("/sync/holds", {
      method: "POST",
      body: { ...(await holdQuery(kind, id)), device_label: deviceLabel(), take_over: takeOver },
    });
    return remember(userId, kind, id, toHold(payload));
  } catch (err) {
    const elsewhere =
      err instanceof ApiError && err.status === 409
        ? (err.errors.hold?.[0] as unknown as HoldPayload | undefined)
        : undefined;
    if (elsewhere) return remember(userId, kind, id, toHold(elsewhere));
    throw err;
  }
}

/** This device stops running the event offline. */
export async function releaseHold(userId: string, kind: HoldableKind, id: string): Promise<EventHold> {
  const payload = await api<HoldPayload>("/sync/holds", {
    method: "DELETE",
    body: await holdQuery(kind, id),
  });
  return remember(userId, kind, id, toHold(payload));
}
