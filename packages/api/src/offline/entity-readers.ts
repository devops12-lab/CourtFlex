import type { MatchDetail, MatchSummary } from "../match-types";
import { tournamentFormatLabels } from "../tournament-divisions";
import type {
  ClubListing,
  OpenPlaySession,
  SessionDetail,
  SessionParticipant,
  SessionStatus,
} from "../open-play-types";
import { defaultFormat, replay, type ScoreInput } from "../scoring";
import { localMatchView } from "./offline-scoring";
import type { TournamentDetail, TournamentHostOption, TournamentSummary } from "../tournament-types";
import { getCachedRecord, listCachedRecords } from "./cache-manager";
import { getOfflineDb } from "./database";

export class OfflineDataUnavailableError extends Error {
  constructor(
    message = "Offline data has not been provisioned on this device yet. Connect once to download.",
  ) {
    super(message);
    this.name = "OfflineDataUnavailableError";
  }
}

async function isAnyUserBootstrapped(): Promise<boolean> {
  const db = getOfflineDb();
  const rows = await db.sync_metadata.toArray();
  return rows.some((r) => r.key.startsWith("bootstrapped:") && r.value === true);
}

/**
 * Filters out opaque query-cache wrapper entries (`{ value: ... }`) so
 * entity readers only see normalized domain rows.
 */
function isEntityRow(data: unknown): data is Record<string, unknown> {
  return !!data && typeof data === "object" && "id" in data && !("value" in data);
}

/** Searches locally provisioned players by name, city, or phone last 4 digits. */
export async function searchOfflinePlayers(
  search: string,
): Promise<Array<{ id: string; name: string; home_city: string | null; phone_last4: string | null }>> {
  const q = search.trim().toLowerCase();
  if (q.length < 2) return [];

  const rows = await listCachedRecords<Record<string, unknown>>("cached_players");
  const entities = rows.map((r) => r.data).filter(isEntityRow);

  if (entities.length === 0 && !(await isAnyUserBootstrapped())) {
    throw new OfflineDataUnavailableError("Player directory is not available offline yet.");
  }

  return entities
    .filter((p) => {
      const name = String(p.name ?? "").toLowerCase();
      const city = String(p.home_city ?? "").toLowerCase();
      const last4 = String(p.phone_last4 ?? "").toLowerCase();
      return name.includes(q) || city.includes(q) || last4.includes(q);
    })
    .slice(0, 30)
    .map((p) => ({
      id: String(p.id),
      name: String(p.name ?? "Player"),
      home_city: p.home_city ? String(p.home_city) : null,
      phone_last4: p.phone_last4 ? String(p.phone_last4) : null,
    }));
}

/** Builds ClubListing[] from locally provisioned clubs (venues) for offline venue pickers. */
export async function readOfflineClubs(filters?: {
  search?: string;
  city?: string;
  type?: string;
}): Promise<ClubListing[]> {
  const rows = await listCachedRecords<Record<string, unknown>>("cached_clubs");
  const entities = rows.map((r) => r.data).filter(isEntityRow);

  if (entities.length === 0 && !(await isAnyUserBootstrapped())) {
    throw new OfflineDataUnavailableError();
  }

  const q = filters?.search?.trim().toLowerCase() ?? "";
  const cityFilter = filters?.city?.trim().toLowerCase() ?? "";

  return entities
    .filter((c) => {
      if (filters?.type && filters.type !== "venue" && String(c.type ?? "venue") !== filters.type) {
        return false;
      }
      if (
        q &&
        !String(c.name ?? "")
          .toLowerCase()
          .includes(q)
      )
        return false;
      if (
        cityFilter &&
        !String(c.city ?? "")
          .toLowerCase()
          .includes(cityFilter)
      )
        return false;
      return true;
    })
    .map((c) => ({
      id: String(c.id),
      type: (c.type === "community" ? "community" : "venue") as "venue" | "community",
      slug: String(c.slug ?? c.id),
      name: String(c.name ?? "Venue"),
      tagline: String(c.tagline ?? ""),
      city: String(c.city ?? ""),
      province: String(c.province ?? ""),
      logo_url: c.logo_url ? String(c.logo_url) : null,
      cover_url: c.cover_url ? String(c.cover_url) : null,
      status: (["pending_review", "active", "suspended", "rejected"].includes(String(c.status ?? ""))
        ? String(c.status)
        : "active") as ClubListing["status"],
      member_count: Number(c.member_count ?? 0),
      court_count: typeof c.court_count === "number" ? c.court_count : null,
      upcoming_session_count: Number(c.upcoming_session_count ?? 0),
      live_session_count: Number(c.live_session_count ?? 0),
      home_venue: null,
      accepts_community_sessions: Boolean(c.accepts_community_sessions ?? true),
    }));
}

function mapSessionStatus(rawStatus: string): SessionStatus {
  if (rawStatus === "in_progress" || rawStatus === "live") return "live";
  if (rawStatus === "completed" || rawStatus === "ended") return "completed";
  if (rawStatus === "cancelled") return "cancelled";
  if (rawStatus === "rejected") return "rejected";
  if (rawStatus === "pending_approval") return "pending_approval";
  return "published";
}

function toOpenPlaySessionDto(
  raw: Record<string, unknown>,
  clubsById: Map<string, Record<string, unknown>>,
): OpenPlaySession {
  const venueId = String(raw.venue_id ?? raw.tenant_id ?? "");
  const club = clubsById.get(venueId);
  const courts = Array.isArray(raw.courts)
    ? (raw.courts as Array<{ id: string; name?: string }>).map((c) => ({
        id: String(c.id),
        name: String(c.name ?? `Court ${c.id}`),
      }))
    : Array.isArray(raw.court_ids)
      ? (raw.court_ids as Array<string | number>).map((cid) => ({
          id: String(cid),
          name: `Court ${cid}`,
        }))
      : [];

  const nowIso = new Date().toISOString();
  const organizerType =
    raw.organizer_type === "community" || raw.organizer_type === "personal" ? raw.organizer_type : "venue";

  return {
    id: String(raw.id),
    title: String(raw.title ?? "Open Play Session"),
    description: String(raw.description ?? ""),
    session_type: String(raw.session_type ?? "open_play") as OpenPlaySession["session_type"],
    skill_level: String(raw.skill_level ?? "all") as OpenPlaySession["skill_level"],
    starts_at: String(raw.starts_at ?? nowIso),
    ends_at: String(raw.ends_at ?? nowIso),
    registration_deadline: String(raw.registration_deadline ?? raw.starts_at ?? nowIso),
    capacity: Number(raw.capacity ?? raw.max_participants ?? 12),
    registered_count: Number(raw.registered_count ?? 0),
    waitlist_count: Number(raw.waitlist_count ?? 0),
    checked_in_count: Number(raw.checked_in_count ?? 0),
    fee: String(raw.fee ?? "0.00"),
    member_fee: String(raw.member_fee ?? raw.fee ?? "0.00"),
    currency: "PHP",
    members_only: Boolean(raw.members_only ?? false),
    status: mapSessionStatus(String(raw.status ?? "published")),
    status_reason: null,
    court_fee: String(raw.court_fee ?? "0.00"),
    court_fee_paid: "0.00",
    my_registration: null,
    can_manage: true,
    organizer: {
      type: organizerType,
      id: String(raw.organizer_id ?? venueId),
      slug: String(club?.slug ?? venueId),
      name: String(raw.organizer_name ?? club?.name ?? "Host"),
      logo_url: null,
    },
    venue: {
      id: venueId,
      slug: String(club?.slug ?? venueId),
      name: String(club?.name ?? "Venue"),
      city: String(club?.city ?? ""),
    },
    host: {
      id: String(raw.host_id ?? ""),
      name: String(raw.host_name ?? "Host"),
    },
    courts,
    play_mode: raw.play_mode === "singles" ? "singles" : "doubles",
    team_mode: raw.team_mode === "fixed_partners" ? "fixed_partners" : "ad_hoc",
  };
}

/** Reads Open Play sessions directly from normalized IndexedDB rows (synced + pending local creates). */
export async function readOfflineSessions(filters?: {
  scope?: string;
  level?: string;
  search?: string;
  venueId?: string;
}): Promise<OpenPlaySession[]> {
  const [sessionRows, clubRows] = await Promise.all([
    listCachedRecords<Record<string, unknown>>("cached_open_play"),
    listCachedRecords<Record<string, unknown>>("cached_clubs"),
  ]);

  const entities = sessionRows.map((r) => r.data).filter(isEntityRow);
  if (entities.length === 0 && !(await isAnyUserBootstrapped())) {
    throw new OfflineDataUnavailableError();
  }

  const clubsById = new Map<string, Record<string, unknown>>();
  for (const row of clubRows) {
    if (isEntityRow(row.data)) clubsById.set(String(row.data.id), row.data);
  }

  const nowMs = Date.now();
  const q = filters?.search?.trim().toLowerCase() ?? "";

  return entities
    .map((e) => toOpenPlaySessionDto(e, clubsById))
    .filter((s) => {
      if (filters?.venueId && s.venue.id !== filters.venueId) return false;
      if (filters?.level && s.skill_level !== filters.level) return false;
      if (q && !s.title.toLowerCase().includes(q) && !s.venue.name.toLowerCase().includes(q)) return false;
      if (filters?.scope === "past") {
        return s.status === "completed" || Date.parse(s.ends_at) < nowMs;
      }
      if (filters?.scope === "upcoming") {
        return (
          s.status !== "completed" && s.status !== "cancelled" && Date.parse(s.ends_at) >= nowMs - 3_600_000
        );
      }
      return true;
    })
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
}

/** Reads a single Open Play session detail from IndexedDB (works for both server IDs and local `tmp_*` IDs). */
export async function readOfflineSessionDetail(id: string): Promise<SessionDetail | null> {
  const queryCached = await getCachedRecord<{ value: SessionDetail }>(
    "cached_open_play",
    `open_play:detail:${id}`,
  );
  if (queryCached && "value" in queryCached.data) {
    return queryCached.data.value;
  }

  const [record, clubRows, participantRows] = await Promise.all([
    getCachedRecord<Record<string, unknown>>("cached_open_play", id),
    listCachedRecords<Record<string, unknown>>("cached_clubs"),
    listCachedRecords<Record<string, unknown>>("cached_participants"),
  ]);

  if (!record || !isEntityRow(record.data)) return null;

  const clubsById = new Map<string, Record<string, unknown>>();
  for (const row of clubRows) {
    if (isEntityRow(row.data)) clubsById.set(String(row.data.id), row.data);
  }

  const base = toOpenPlaySessionDto(record.data, clubsById);
  const participants: SessionParticipant[] = participantRows
    .map((r) => r.data)
    .filter((p) => isEntityRow(p) && String(p.session_id ?? "") === String(id))
    .map((p) => ({
      id: String(p.id),
      player: {
        id: String(p.user_id ?? p.id),
        name: String(p.player_name ?? "Player"),
        skill_level: "all" as const,
        avatar_url: null,
        avatar_style: null,
        avatar_frame: null,
      },
      status: String(p.status ?? "registered") as SessionParticipant["status"],
      queue_state:
        p.queue_state === "waiting" || p.queue_state === "playing" || p.queue_state === "resting"
          ? p.queue_state
          : null,
      waitlist_position: typeof p.waitlist_position === "number" ? p.waitlist_position : null,
      is_member: false,
      registered_at: String(p.updated_at ?? base.starts_at),
      checked_in_at: p.check_in_status === "checked_in" ? String(p.updated_at ?? base.starts_at) : null,
      fee_due: base.fee,
      fee_paid: "0.00",
      fee_status: "unpaid" as const,
      payment_method: null,
      payment_reference: null,
      receipt_url: null,
      games_played: Number(p.games_played ?? 0),
    }));

  return {
    ...base,
    registered_count: participants.length || base.registered_count,
    payment_channels: [],
    participants,
    roster: participants
      .filter((p) => p.status === "registered" || p.status === "checked_in" || p.status === "waitlisted")
      .map((p) => ({
        player: p.player,
        status: p.status as "registered" | "checked_in" | "waitlisted",
        waitlist_position: p.waitlist_position,
      })),
    cancellation_hours: 0,
  };
}

function toTournamentSummaryDto(
  raw: Record<string, unknown>,
  clubsById: Map<string, Record<string, unknown>>,
): TournamentSummary {
  const venueId = String(raw.venue_id ?? raw.tenant_id ?? "");
  const club = clubsById.get(venueId);
  const nowIso = new Date().toISOString();
  const rawStatus = String(raw.status ?? "registration");
  const status: TournamentSummary["status"] =
    rawStatus === "in_progress" || rawStatus === "completed" || rawStatus === "cancelled"
      ? rawStatus
      : "registration";
  const hostType = raw.host_type === "community" || raw.host_type === "personal" ? raw.host_type : "venue";
  const format: TournamentSummary["format"] =
    typeof raw.format === "string" && raw.format in tournamentFormatLabels
      ? (raw.format as TournamentSummary["format"])
      : "single_elimination";

  return {
    id: String(raw.id),
    slug: String(raw.slug ?? raw.id),
    name: String(raw.name ?? "Tournament"),
    format,
    match_type: raw.match_type === "doubles" ? "doubles" : "singles",
    status,
    starts_at: String(raw.starts_at ?? nowIso),
    registration_closes_at: String(raw.registration_deadline ?? raw.starts_at ?? nowIso),
    capacity: Number(raw.capacity ?? 16),
    entries_count: Number(raw.entries_count ?? raw.entry_count ?? 0),
    entry_fee: String(raw.entry_fee ?? "0.00"),
    host: {
      type: hostType,
      id: String(raw.host_id ?? venueId),
      name: String(club?.name ?? "Host"),
    },
    venue: {
      id: venueId,
      name: String(club?.name ?? "Venue"),
      city: String(club?.city ?? ""),
    },
    champion: null,
    can_manage: true,
  };
}

/** Reads tournaments directly from normalized IndexedDB rows (synced + pending local creates). */
export async function readOfflineTournaments(status?: string): Promise<TournamentSummary[]> {
  const [tRows, clubRows] = await Promise.all([
    listCachedRecords<Record<string, unknown>>("cached_tournaments"),
    listCachedRecords<Record<string, unknown>>("cached_clubs"),
  ]);

  const entities = tRows.map((r) => r.data).filter(isEntityRow);
  if (entities.length === 0 && !(await isAnyUserBootstrapped())) {
    throw new OfflineDataUnavailableError();
  }

  const clubsById = new Map<string, Record<string, unknown>>();
  for (const row of clubRows) {
    if (isEntityRow(row.data)) clubsById.set(String(row.data.id), row.data);
  }

  return entities
    .map((e) => toTournamentSummaryDto(e, clubsById))
    .filter((t) => (!status || status === "all" ? true : t.status === status));
}

/** Reads a tournament detail by ID or slug from IndexedDB. */
export async function readOfflineTournamentDetail(idOrSlug: string): Promise<TournamentDetail | null> {
  const queryCached = await getCachedRecord<{ value: TournamentDetail }>(
    "cached_tournaments",
    `tournaments:one:${idOrSlug}`,
  );
  if (queryCached && "value" in queryCached.data) {
    return queryCached.data.value;
  }

  const [tRows, clubRows] = await Promise.all([
    listCachedRecords<Record<string, unknown>>("cached_tournaments"),
    listCachedRecords<Record<string, unknown>>("cached_clubs"),
  ]);

  const found = tRows
    .map((r) => r.data)
    .find((d) => isEntityRow(d) && (String(d.id) === idOrSlug || String(d.slug) === idOrSlug));

  if (!found) return null;

  const clubsById = new Map<string, Record<string, unknown>>();
  for (const row of clubRows) {
    if (isEntityRow(row.data)) clubsById.set(String(row.data.id), row.data);
  }

  const summary = toTournamentSummaryDto(found, clubsById);
  return {
    ...summary,
    payment_channels: [],
    description: String(found.description ?? ""),
    game: defaultFormat,
    courts: [],
    pools: null,
    entries: [],
    matches: [],
    standings: [],
    podium: [],
    my_entry_id: null,
    can_manage: true,
    can_register: false,
    register_note: "Offline mode — public registration requires connectivity.",
    cancel_reason: null,
  };
}

/** Reads hosting options for offline tournament creation from cached clubs. */
export async function readOfflineTournamentHosts(): Promise<TournamentHostOption[]> {
  const clubs = await readOfflineClubs();
  return clubs.map((c) => ({
    type: c.type,
    id: c.id,
    name: c.name,
    venue_id: c.type === "venue" ? c.id : null,
  }));
}

/** Reads matches from normalized IndexedDB rows (synced + locally created pending matches). */
export async function readOfflineMatches(clubId?: string): Promise<MatchSummary[]> {
  const rows = await listCachedRecords<Record<string, unknown>>("cached_matches");
  const entities = rows.map((r) => r.data).filter(isEntityRow);

  if (entities.length === 0 && !(await isAnyUserBootstrapped())) {
    throw new OfflineDataUnavailableError();
  }

  return entities
    .filter((m) => (!clubId ? true : String(m.venue_id ?? "") === String(clubId)))
    .map((m) => {
      const teamsRaw = Array.isArray(m.teams) ? (m.teams as MatchSummary["teams"]) : [[], []];
      const fmt = (
        m.format && typeof m.format === "object" ? m.format : defaultFormat
      ) as MatchSummary["format"];
      const scorerRef = { id: String(m.scorer_id ?? ""), name: String(m.scorer_name ?? "Scorer") };
      return {
        id: String(m.id),
        match_type: m.match_type === "singles" ? "singles" : "doubles",
        category: String(m.category ?? "casual") as MatchSummary["category"],
        status: String(m.status ?? "scheduled") as MatchSummary["status"],
        format: fmt,
        teams: [teamsRaw[0] ?? [], teamsRaw[1] ?? []] as MatchSummary["teams"],
        score: m.score ? String(m.score) : "",
        winner: m.winner_side === 0 || m.winner_side === 1 ? m.winner_side : null,
        awaiting_side: null,
        venue: m.venue_id ? { id: String(m.venue_id), name: String(m.venue_name ?? "Venue") } : null,
        court: m.court_id ? { id: String(m.court_id), name: String(m.court_name ?? "Court") } : null,
        session: null,
        tournament: null,
        scorer: scorerRef,
        created_by: scorerRef,
        created_at: String(m.created_at ?? m.updated_at ?? new Date().toISOString()),
        started_at: m.started_at ? String(m.started_at) : null,
        ended_at: m.ended_at ? String(m.ended_at) : null,
      };
    });
}

/** Reads a match detail from IndexedDB and replays any local pending scoring events. */
export async function readOfflineMatchDetail(id: string): Promise<MatchDetail | null> {
  const queryCached = await getCachedRecord<{ value: MatchDetail }>("cached_matches", `match:${id}`);
  const scoreRows = await listCachedRecords<Record<string, unknown>>("cached_scores");
  const matchEvents: ScoreInput[] = scoreRows
    .map((r) => r.data)
    .filter((e) => !!e && typeof e === "object" && !("value" in e) && String(e.match_id ?? "") === String(id))
    .sort((a, b) => Number(a.seq ?? 0) - Number(b.seq ?? 0))
    .map((e): ScoreInput =>
      e.type === "undo" ? { type: "undo" } : { type: "rally", winner: e.winner === 1 ? 1 : 0 },
    );

  if (queryCached && "value" in queryCached.data) {
    const base = queryCached.data.value;
    // Saved with the server's taps: replay those plus the taps not sent yet.
    if (base.events) return localMatchView(base);
    if (matchEvents.length === 0) return base;
    const state = replay(matchEvents, base.format, base.match_type, base.first_serving);
    const scoreStr = state.games.map((g) => `${g.points[0]}-${g.points[1]}`).join(", ");
    return { ...base, state, score: scoreStr, winner: state.winner };
  }

  const record = await getCachedRecord<Record<string, unknown>>("cached_matches", id);
  if (!record || !isEntityRow(record.data)) return null;

  const m = record.data;
  const matchType: "singles" | "doubles" = m.match_type === "singles" ? "singles" : "doubles";
  const fmt = (m.format && typeof m.format === "object" ? m.format : defaultFormat) as MatchDetail["format"];
  const firstServing: 0 | 1 = m.first_serving === 1 ? 1 : 0;
  const state = replay(matchEvents, fmt, matchType, firstServing);
  const teamsRaw = Array.isArray(m.teams) ? (m.teams as MatchDetail["teams"]) : [[], []];
  const scorerRef = { id: String(m.scorer_id ?? ""), name: String(m.scorer_name ?? "You") };
  const scoreStr =
    matchEvents.length > 0
      ? state.games.map((g) => `${g.points[0]}-${g.points[1]}`).join(", ")
      : m.score
        ? String(m.score)
        : "";

  return {
    id: String(m.id),
    match_type: matchType,
    category: String(m.category ?? "casual") as MatchDetail["category"],
    status: String(m.status ?? "in_progress") as MatchDetail["status"],
    format: fmt,
    teams: [teamsRaw[0] ?? [], teamsRaw[1] ?? []],
    score: scoreStr,
    winner: m.winner_side === 0 || m.winner_side === 1 ? m.winner_side : state.winner,
    awaiting_side: null,
    venue: m.venue_id ? { id: String(m.venue_id), name: String(m.venue_name ?? "Venue") } : null,
    court: m.court_id ? { id: String(m.court_id), name: String(m.court_name ?? "Court") } : null,
    session: null,
    tournament: null,
    scorer: scorerRef,
    created_by: scorerRef,
    created_at: String(m.created_at ?? m.updated_at ?? new Date().toISOString()),
    started_at: m.started_at ? String(m.started_at) : null,
    ended_at: m.ended_at ? String(m.ended_at) : null,
    first_serving: firstServing,
    state,
    version: Number(m.version ?? 1),
    can_score: true,
    can_manage: true,
    can_confirm: false,
    can_dispute: false,
    can_verify: false,
    result: null,
    ratings: [],
  };
}
