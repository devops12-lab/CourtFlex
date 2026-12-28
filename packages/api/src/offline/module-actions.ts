import { upsertCachedRecords } from "./cache-manager";
import { getOfflineDb } from "./database";
import { isOfflineSyncEnabled } from "./database-schema";
import { offlineManager } from "./offline-manager";
import { enqueueSyncOperation } from "./sync-queue";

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
    throw new Error("This can't be saved offline. Connect to the internet and try again.");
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
    throw new Error("This can't be saved offline. Connect to the internet and try again.");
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
    throw new Error("This can't be saved offline. Connect to the internet and try again.");
  }

  // The tap and its place in the queue are written together: a crash in between can
  // never leave a tap on screen that would never be sent, or a send with no tap.
  const db = getOfflineDb();
  const op = await db.transaction("rw", [db.cached_scores, db.sync_queue, db.sync_logs], async () => {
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

    return enqueueSyncOperation({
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
  });
  await offlineManager.afterQueued();
  return op;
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
    throw new Error("This can't be saved offline. Connect to the internet and try again.");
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
    throw new Error("This can't be saved offline. Connect to the internet and try again.");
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

/**
 * Organizer Run Console: queues participant check-in, rest, return, or withdrawal offline.
 */
export async function queueOrganizerParticipantAction(input: {
  userId: string;
  clubId?: string | null;
  sessionId: string;
  participantId: string;
  baseVersion?: number | null;
  checkInStatus?: string;
  queueState?: "waiting" | "resting" | "playing" | "checked_out";
  status?: "registered" | "waitlisted" | "withdrawn";
}) {
  if (!isOfflineSyncEnabled()) {
    throw new Error("This can't be saved offline. Connect to the internet and try again.");
  }

  return offlineManager.queueMutation({
    entityType: "open_play_participant",
    entityId: input.participantId,
    operation: input.status === "withdrawn" ? "DELETE" : "UPDATE",
    baseVersion: input.baseVersion ?? null,
    userId: input.userId,
    clubId: input.clubId ?? null,
    payload: {
      session_id: input.sessionId,
      ...(input.checkInStatus ? { check_in_status: input.checkInStatus } : {}),
      ...(input.queueState ? { queue_state: input.queueState } : {}),
      ...(input.status ? { status: input.status } : {}),
    },
  });
}

/**
 * Organizer Run Console: queues match call, court assignment, start, score, completion, or cancellation offline.
 */
export async function queueOrganizerOpenPlayMatchAction(input: {
  userId: string;
  clubId?: string | null;
  sessionId: string;
  matchId: string;
  baseVersion?: number | null;
  courtId?: string | number | null;
  status?: "queued" | "called" | "in_progress" | "completed" | "cancelled";
  score?: string;
  winnerSide?: 0 | 1;
}) {
  if (!isOfflineSyncEnabled()) {
    throw new Error("This can't be saved offline. Connect to the internet and try again.");
  }

  return offlineManager.queueMutation({
    entityType: "open_play_match",
    entityId: input.matchId,
    operation: "UPDATE",
    baseVersion: input.baseVersion ?? null,
    userId: input.userId,
    clubId: input.clubId ?? null,
    payload: {
      session_id: input.sessionId,
      ...(input.courtId !== undefined ? { court_id: input.courtId } : {}),
      ...(input.status ? { status: input.status } : {}),
      ...(input.score !== undefined ? { score: input.score } : {}),
      ...(input.winnerSide !== undefined ? { winner_side: input.winnerSide } : {}),
    },
  });
}

/**
 * Organizer Run Console: queues session title/status updates offline.
 */
export async function queueOrganizerSessionUpdate(input: {
  userId: string;
  clubId?: string | null;
  sessionId: string;
  baseVersion?: number | null;
  title?: string;
  status?: "draft" | "open" | "in_progress" | "paused" | "completed" | "cancelled";
}) {
  if (!isOfflineSyncEnabled()) {
    throw new Error("This can't be saved offline. Connect to the internet and try again.");
  }

  return offlineManager.queueMutation({
    entityType: "open_play_session",
    entityId: input.sessionId,
    operation: "UPDATE",
    baseVersion: input.baseVersion ?? null,
    userId: input.userId,
    clubId: input.clubId ?? null,
    payload: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.status ? { status: input.status } : {}),
    },
  });
}

/**
 * Queues a player profile update offline (safe allow-listed fields).
 */
export async function queuePlayerProfileUpdate(input: {
  userId: string;
  baseVersion?: number | null;
  inGameName?: string | null;
  bio?: string | null;
}) {
  if (!isOfflineSyncEnabled()) {
    throw new Error("This can't be saved offline. Connect to the internet and try again.");
  }

  return offlineManager.queueMutation({
    entityType: "player_profile",
    entityId: input.userId,
    operation: "UPDATE",
    baseVersion: input.baseVersion ?? null,
    userId: input.userId,
    payload: {
      ...(input.inGameName !== undefined ? { in_game_name: input.inGameName } : {}),
      ...(input.bio !== undefined ? { bio: input.bio } : {}),
    },
  });
}

/**
 * Creates a provisional Open Play session in IndexedDB and queues it for server validation.
 * Immediately blocks the selected courts locally so the same device cannot double-book them.
 */
export async function queueOfflineOpenPlaySessionCreate(input: {
  userId: string;
  organizerType: "venue" | "community" | "personal";
  organizerId: string;
  venueId: string;
  courtIds: string[];
  title: string;
  description: string;
  sessionType: string;
  skillLevel: string;
  startsAt: string;
  endsAt: string;
  registrationDeadline: string;
  capacity: number;
  fee: string;
  memberFee: string;
  membersOnly: boolean;
  playMode?: "singles" | "doubles";
  teamMode?: "ad_hoc" | "fixed_partners";
  isRanked?: boolean;
  /** The rest of the form. The server applies it when the session is sent. */
  setup?: Record<string, unknown>;
}) {
  if (!isOfflineSyncEnabled()) {
    throw new Error("This can't be saved offline. Connect to the internet and try again.");
  }

  const localId = tempId("session");
  const now = new Date().toISOString();
  const record = {
    id: localId,
    tenant_id: input.venueId,
    venue_id: input.venueId,
    organizer_type: input.organizerType,
    organizer_id: input.organizerId,
    title: input.title,
    description: input.description,
    session_type: input.sessionType,
    skill_level: input.skillLevel,
    play_mode: input.playMode ?? "doubles",
    team_mode: input.teamMode ?? "ad_hoc",
    is_ranked: input.isRanked ?? false,
    starts_at: input.startsAt,
    ends_at: input.endsAt,
    registration_deadline: input.registrationDeadline,
    capacity: input.capacity,
    max_participants: input.capacity,
    fee: input.fee,
    member_fee: input.memberFee,
    members_only: input.membersOnly,
    court_ids: input.courtIds,
    status: "open",
    provisional: true,
    version: 1,
    updated_at: now,
  };

  await upsertCachedRecords("cached_open_play", [
    {
      localId,
      serverId: null,
      version: 1,
      userId: input.userId,
      clubId: input.venueId,
      syncStatus: "pending_create",
      data: record,
    },
  ]);

  const op = await offlineManager.queueMutation({
    entityType: "open_play_session",
    entityId: localId,
    clientTempId: localId,
    operation: "CREATE",
    userId: input.userId,
    clubId: input.venueId,
    payload: {
      ...input.setup,
      organizer_type: input.organizerType,
      organizer_id: input.organizerId,
      venue_id: input.venueId,
      court_ids: input.courtIds,
      title: input.title,
      description: input.description,
      session_type: input.sessionType,
      skill_level: input.skillLevel,
      starts_at: input.startsAt,
      ends_at: input.endsAt,
      registration_deadline: input.registrationDeadline,
      capacity: input.capacity,
      fee: input.fee,
      member_fee: input.memberFee,
      members_only: input.membersOnly,
      play_mode: input.playMode ?? "doubles",
      team_mode: input.teamMode ?? "ad_hoc",
      is_ranked: input.isRanked ?? false,
    },
  });

  return { localId, operation: op, record };
}

/**
 * Creates a provisional match in IndexedDB and queues it for server sync.
 */
export async function queueOfflineMatchCreate(input: {
  userId: string;
  clubId?: string | null;
  courtId?: string | null;
  matchType: "singles" | "doubles";
  category: string;
  teams: [Array<{ id: string; name: string }>, Array<{ id: string; name: string }>];
  format: Record<string, unknown>;
  firstServing: 0 | 1;
  scorerId?: string | null;
}) {
  if (!isOfflineSyncEnabled()) {
    throw new Error("This can't be saved offline. Connect to the internet and try again.");
  }

  const localId = tempId("match");
  const now = new Date().toISOString();
  const record = {
    id: localId,
    venue_id: input.clubId ?? null,
    court_id: input.courtId ?? null,
    match_type: input.matchType,
    category: input.category,
    teams: input.teams,
    format: input.format,
    first_serving: input.firstServing,
    scorer_id: input.scorerId ?? input.userId,
    status: "in_progress",
    score: "",
    winner_side: null,
    provisional: true,
    version: 1,
    created_at: now,
    updated_at: now,
  };

  await upsertCachedRecords("cached_matches", [
    {
      localId,
      serverId: null,
      version: 1,
      userId: input.userId,
      clubId: input.clubId ?? null,
      syncStatus: "pending_create",
      data: record,
    },
  ]);

  const op = await offlineManager.queueMutation({
    entityType: "match",
    entityId: localId,
    clientTempId: localId,
    operation: "CREATE",
    userId: input.userId,
    clubId: input.clubId ?? null,
    payload: {
      venue_id: input.clubId ?? null,
      court_id: input.courtId ?? null,
      match_type: input.matchType,
      category: input.category,
      teams: [input.teams[0].map((p) => p.id), input.teams[1].map((p) => p.id)],
      format: input.format,
      first_serving: input.firstServing,
      scorer_id: input.scorerId ?? input.userId,
    },
  });

  return { localId, operation: op, record };
}

/**
 * Queues a local match result submission for server validation.
 */
export async function queueOfflineMatchResult(input: {
  userId: string;
  clubId?: string | null;
  matchId: string;
  winner?: 0 | 1;
  score?: string;
  baseVersion?: number;
}) {
  if (!isOfflineSyncEnabled()) {
    throw new Error("This can't be saved offline. Connect to the internet and try again.");
  }

  return offlineManager.queueMutation({
    entityType: "match_result",
    entityId: input.matchId,
    operation: "UPDATE",
    baseVersion: input.baseVersion ?? 1,
    userId: input.userId,
    clubId: input.clubId ?? null,
    payload: {
      ...(input.winner !== undefined ? { winner_side: input.winner } : {}),
      ...(input.score !== undefined ? { score: input.score } : {}),
    },
  });
}

/**
 * Creates a provisional tournament in IndexedDB and queues it for server sync.
 */
export async function queueOfflineTournamentCreate(input: {
  userId: string;
  hostType: "venue" | "community" | "personal";
  hostId: string;
  venueId?: string | null;
  name: string;
  description?: string;
  format: string;
  matchType: "singles" | "doubles";
  startsAt: string;
  registrationDeadline?: string;
  capacity: number;
  entryFee: string;
  courtIds?: string[];
  game?: object;
  pools?: number | null;
  grandFinalReset?: boolean;
  divisions?: object[];
  courtRules?: object[];
}) {
  if (!isOfflineSyncEnabled()) {
    throw new Error("This can't be saved offline. Connect to the internet and try again.");
  }

  const localId = tempId("tournament");
  const slug = `${
    input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "tournament"
  }-${localId.slice(-6)}`;
  const now = new Date().toISOString();
  const record = {
    id: localId,
    slug,
    tenant_id: input.venueId ?? (input.hostType === "venue" ? input.hostId : null),
    venue_id: input.venueId ?? (input.hostType === "venue" ? input.hostId : null),
    host_type: input.hostType,
    host_id: input.hostId,
    name: input.name,
    description: input.description ?? "",
    format: input.format,
    match_type: input.matchType,
    starts_at: input.startsAt,
    registration_deadline: input.registrationDeadline ?? input.startsAt,
    capacity: input.capacity,
    entry_fee: input.entryFee,
    entries_count: 0,
    status: "open",
    provisional: true,
    version: 1,
    updated_at: now,
  };

  await upsertCachedRecords("cached_tournaments", [
    {
      localId,
      serverId: null,
      version: 1,
      userId: input.userId,
      clubId: record.venue_id,
      syncStatus: "pending_create",
      data: record,
    },
  ]);

  const op = await offlineManager.queueMutation({
    entityType: "tournament",
    entityId: localId,
    clientTempId: localId,
    operation: "CREATE",
    userId: input.userId,
    clubId: record.venue_id,
    payload: {
      host_type: input.hostType,
      host_id: input.hostId,
      venue_id: record.venue_id,
      name: input.name,
      description: input.description ?? "",
      format: input.format,
      match_type: input.matchType,
      starts_at: input.startsAt,
      court_ids: input.courtIds ?? [],
      ...(input.game ? { game: input.game } : {}),
      ...(input.pools ? { pools: input.pools } : {}),
      ...(input.grandFinalReset === undefined ? {} : { grand_final_reset: input.grandFinalReset }),
      ...(input.divisions?.length ? { divisions: input.divisions } : {}),
      ...(input.courtRules?.length ? { court_rules: input.courtRules } : {}),
      registration_deadline: input.registrationDeadline ?? input.startsAt,
      capacity: input.capacity,
      entry_fee: input.entryFee,
    },
  });

  return { localId, slug, operation: op, record };
}
