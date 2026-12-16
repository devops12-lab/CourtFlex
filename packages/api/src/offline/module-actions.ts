import { upsertCachedRecords } from "./cache-manager";
import { isOfflineSyncEnabled } from "./database-schema";
import { offlineManager } from "./offline-manager";

function tempId(prefix: string): string {
  const rand =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 12)
      : `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return `tmp_${prefix}_${rand}`;
}

/**
 * Creates a provisional offline booking request in IndexedDB and queues it for server validation.
 * NEVER marks an offline booking as confirmed.
 */
export async function queueProvisionalBooking(input: {
  userId: string;
  clubId: string;
  courtId: string;
  startsAt: string;
  endsAt: string;
  paymentMethod?: string;
  notes?: string;
}) {
  if (!isOfflineSyncEnabled()) {
    throw new Error("Offline booking queue is disabled.");
  }

  const localId = tempId("booking");
  const provisionalRecord = {
    id: localId,
    court_id: input.courtId,
    tenant_id: input.clubId,
    starts_at: input.startsAt,
    ends_at: input.endsAt,
    payment_method: input.paymentMethod ?? "pay_at_court",
    notes: input.notes ?? null,
    status: "pending",
    provisional: true,
  };

  await upsertCachedRecords("cached_bookings", [
    {
      localId,
      serverId: null,
      version: 1,
      userId: input.userId,
      clubId: input.clubId,
      syncStatus: "pending_create",
      data: provisionalRecord,
    },
  ]);

  const op = await offlineManager.queueMutation({
    entityType: "booking",
    entityId: localId,
    clientTempId: localId,
    operation: "CREATE",
    userId: input.userId,
    clubId: input.clubId,
    payload: {
      court_id: input.courtId,
      tenant_id: input.clubId,
      starts_at: input.startsAt,
      ends_at: input.endsAt,
      payment_method: input.paymentMethod ?? "pay_at_court",
      notes: input.notes ?? null,
    },
  });

  return { localId, operation: op, record: provisionalRecord };
}

/**
 * Queues a booking cancellation offline (validated on server on reconnect).
 */
export async function queueBookingCancellation(input: {
  userId: string;
  clubId?: string | null;
  bookingId: string;
  baseVersion: number;
  reason?: string;
}) {
  if (!isOfflineSyncEnabled()) {
    throw new Error("Offline sync is disabled.");
  }

  return offlineManager.queueMutation({
    entityType: "booking",
    entityId: input.bookingId,
    operation: "DELETE",
    baseVersion: input.baseVersion,
    userId: input.userId,
    clubId: input.clubId ?? null,
    payload: {
      status: "cancelled",
      reason: input.reason ?? "Cancelled offline",
    },
  });
}

/**
 * Appends a live scoring event locally with idempotent `eventUuid` and queues it for sync.
 */
export async function queueOfflineScoreEvent(input: {
  userId: string;
  clubId?: string | null;
  matchId: string;
  eventUuid: string;
  type: "rally" | "undo";
  winner?: 0 | 1 | null;
  seq: number;
  baseVersion: number;
  dependsOnOperationId?: string;
}) {
  if (!isOfflineSyncEnabled()) {
    throw new Error("Offline scoring queue is disabled.");
  }

  await upsertCachedRecords("cached_scores", [
    {
      localId: input.eventUuid,
      serverId: null,
      version: input.baseVersion,
      userId: input.userId,
      clubId: input.clubId ?? null,
      syncStatus: "pending_create",
      data: {
        match_id: input.matchId,
        event_uuid: input.eventUuid,
        type: input.type,
        winner: input.winner ?? null,
        seq: input.seq,
      },
      extra: {
        matchId: input.matchId,
        eventUuid: input.eventUuid,
        seq: input.seq,
      },
    },
  ]);

  return offlineManager.queueMutation({
    entityType: "match_score_event",
    entityId: input.matchId,
    idempotencyKey: input.eventUuid,
    dependsOnOperationId: input.dependsOnOperationId,
    operation: "CREATE",
    baseVersion: input.baseVersion,
    userId: input.userId,
    clubId: input.clubId ?? null,
    payload: {
      match_id: input.matchId,
      event_uuid: input.eventUuid,
      type: input.type,
      winner: input.winner ?? null,
    },
  });
}

/**
 * Queues an Open Play participation or attendance update offline.
 */
export async function queueOpenPlayParticipation(input: {
  userId: string;
  clubId?: string | null;
  sessionId: string;
  participantId?: string;
  operation: "CREATE" | "UPDATE" | "DELETE";
  baseVersion?: number;
  checkInStatus?: string;
}) {
  if (!isOfflineSyncEnabled()) {
    throw new Error("Offline sync is disabled.");
  }

  const entityId = input.participantId ?? tempId("participant");
  return offlineManager.queueMutation({
    entityType: "open_play_participant",
    entityId,
    clientTempId: input.operation === "CREATE" ? entityId : undefined,
    operation: input.operation,
    baseVersion: input.baseVersion ?? null,
    userId: input.userId,
    clubId: input.clubId ?? null,
    payload: {
      session_id: input.sessionId,
      user_id: input.userId,
      check_in_status: input.checkInStatus,
    },
  });
}

/**
 * Queues a tournament match status/result update offline (validated on server).
 */
export async function queueTournamentMatchUpdate(input: {
  userId: string;
  clubId?: string | null;
  tournamentMatchId: string;
  baseVersion: number;
  status: "scheduled" | "in_progress" | "completed";
}) {
  if (!isOfflineSyncEnabled()) {
    throw new Error("Offline sync is disabled.");
  }

  return offlineManager.queueMutation({
    entityType: "tournament_match",
    entityId: input.tournamentMatchId,
    operation: "UPDATE",
    baseVersion: input.baseVersion,
    userId: input.userId,
    clubId: input.clubId ?? null,
    payload: {
      status: input.status,
    },
  });
}
