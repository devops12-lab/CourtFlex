import type { SyncConflictRecord, SyncOperation } from "@courtflex/api";

const THINGS: Record<string, string> = {
  booking: "Booking",
  match: "Match",
  match_event: "Score",
  score: "Score",
  match_result: "Match result",
  open_play_session: "Open play session",
  open_play_participant: "Player in open play",
  open_play_match: "Open play match",
  participant: "Player in open play",
  tournament_match: "Tournament match",
  payment: "Payment",
  club: "Club",
  court: "Court",
  player_profile: "Profile",
  match_score_event: "Point",
  open_play_console: "Open play console",
  tournament_console: "Tournament draw",
  desk: "Front desk",
};

export function thingName(entityType: string): string {
  if (THINGS[entityType]) return THINGS[entityType];
  const words = entityType.replace(/_/g, " ").trim();
  return words ? words[0]!.toUpperCase() + words.slice(1) : "Change";
}

const DONE: Record<SyncOperation["operation"], string> = {
  CREATE: "added",
  UPDATE: "changed",
  DELETE: "removed",
};

export function describeOperation(op: Pick<SyncOperation, "entityType" | "operation">): string {
  return `${thingName(op.entityType)} ${DONE[op.operation]}`;
}

const STATUS: Record<SyncOperation["status"], string> = {
  pending: "Waiting to send",
  processing: "Sending",
  synced: "Saved",
  failed: "Not saved",
  conflict: "Needs your choice",
  resolved: "Reviewed",
};

export function describeStatus(status: SyncOperation["status"]): string {
  return STATUS[status];
}

const REASONS: Record<string, string> = {
  slot_taken: "Someone else booked this time first. Choose another time.",
  court_unavailable: "This court isn't available at that time anymore. Choose another court or time.",
  record_deleted: "This was removed while you were offline.",
  score_divergence: "A different score was saved while you were offline.",
  version_mismatch: "Someone else changed this while you were offline.",
  state_changed: "This moved on while you were offline.",
  payment_verification_required: "This payment has to be checked online.",
};

export function describeConflict(conflict: Pick<SyncConflictRecord, "reason">): string {
  return REASONS[conflict.reason] ?? "This was changed somewhere else while you were offline.";
}

const DETAILS: Array<[key: string, label: string]> = [
  ["status", "Status"],
  ["starts_at", "Starts"],
  ["ends_at", "Ends"],
  ["score", "Score"],
  ["amount", "Amount"],
  ["total_amount", "Total"],
  ["name", "Name"],
  ["title", "Title"],
  ["notes", "Notes"],
  ["guest_name", "Guest"],
  ["control", "Change"],
  ["action", "Change"],
  ["message", "Why"],
];

/** The parts of a saved record a person can recognise. Numbers and keys only the system uses are left out. */
export function readableDetails(
  payload: Record<string, unknown> | null | undefined,
): Array<[string, string]> {
  // Desk and console changes keep the details the person entered under `body`.
  const body =
    payload?.body && typeof payload.body === "object" ? (payload.body as Record<string, unknown>) : {};
  return DETAILS.flatMap(([key, label]) => {
    const value = payload?.[key] ?? body[key];
    if ((typeof value !== "string" && typeof value !== "number") || value === "") return [];
    if (key === "starts_at" || key === "ends_at") {
      const at = new Date(value);
      if (Number.isNaN(at.getTime())) return [];
      return [[label, at.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })]];
    }
    const text = String(value);
    return [[label, key === "status" ? text.replace(/_/g, " ") : text]];
  });
}
