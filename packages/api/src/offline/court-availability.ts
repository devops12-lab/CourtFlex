import type { CourtOption, VenueHours } from "../open-play-hooks";
import { listCachedRecords } from "./cache-manager";
import { getOfflineDb } from "./database";

export class OfflineScheduleUnavailableError extends Error {
  constructor(message = "Offline schedule data does not cover this venue or date.") {
    super(message);
    this.name = "OfflineScheduleUnavailableError";
  }
}

interface OperatingHourRow {
  day_of_week: number;
  open_time?: string | null;
  close_time?: string | null;
  is_closed?: boolean;
}

interface BlockedScheduleRow {
  starts_at?: string | null;
  ends_at?: string | null;
  reason?: string | null;
}

interface CachedCourtPayload {
  id: string;
  tenant_id?: string;
  name: string;
  indoor_outdoor?: "indoor" | "outdoor";
  status?: string;
  is_active?: boolean;
  hourly_rate?: string | number;
  operating_hours?: OperatingHourRow[];
  blocked_schedules?: BlockedScheduleRow[];
}

interface CachedBookingPayload {
  id: string;
  court_id?: string;
  starts_at?: string;
  ends_at?: string;
  status?: string;
}

interface CachedOpenPlayPayload {
  id: string;
  tenant_id?: string;
  venue_id?: string;
  court_ids?: string[];
  courts?: Array<{ id: string; name?: string }>;
  starts_at?: string;
  ends_at?: string;
  status?: string;
}

const ACTIVE_BOOKING_STATUSES = new Set(["pending", "confirmed"]);
const ACTIVE_SESSION_STATUSES = new Set([
  "draft",
  "published",
  "open",
  "registration_open",
  "check_in_open",
  "ready",
  "live",
  "in_progress",
  "paused",
]);

function parseClockMinutes(clock: string | null | undefined): number | null {
  if (!clock) return null;
  const parts = clock.trim().split(":");
  const h = Number(parts[0]);
  const m = Number(parts[1] ?? 0);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

function manilaDateParts(ms: number): { date: string; dayOfWeek: number; minutesOfDay: number } {
  // Asia/Manila is fixed UTC+8 (no DST).
  const shifted = new Date(ms + 8 * 60 * 60 * 1000);
  const year = shifted.getUTCFullYear();
  const month = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const day = String(shifted.getUTCDate()).padStart(2, "0");
  return {
    date: `${year}-${month}-${day}`,
    dayOfWeek: shifted.getUTCDay(),
    minutesOfDay: shifted.getUTCHours() * 60 + shifted.getUTCMinutes(),
  };
}

function dayMidnightMs(date: string): number {
  return Date.parse(`${date}T00:00:00+08:00`);
}

function formatRangeManila(startIso: string, endIso: string): string {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "Asia/Manila",
  });
  return `${fmt.format(new Date(startIso))}–${fmt.format(new Date(endIso))}`;
}

function buildWindowMs(date: string, openTime: string, closeTime: string): [number, number] | null {
  const openMin = parseClockMinutes(openTime);
  const closeMin = parseClockMinutes(closeTime);
  if (openMin === null || closeMin === null) return null;
  const midnight = dayMidnightMs(date);
  const adjustedClose = closeMin <= openMin ? closeMin + 24 * 60 : closeMin;
  return [midnight + openMin * 60_000, midnight + adjustedClose * 60_000];
}

function isWithinOperatingHours(
  hours: OperatingHourRow[] | undefined,
  startMs: number,
  endMs: number,
): { ok: boolean; reason: string | null } {
  if (!hours || hours.length === 0) {
    return { ok: true, reason: null };
  }

  const startInfo = manilaDateParts(startMs);
  const prevDateMs = dayMidnightMs(startInfo.date) - 24 * 60 * 60 * 1000;
  const prevInfo = manilaDateParts(prevDateMs);

  const dayWindowFor = (date: string, dow: number): [number, number] | null => {
    const row = hours.find((h) => h.day_of_week === dow);
    if (!row) return buildWindowMs(date, "00:00", "24:00");
    if (row.is_closed || !row.open_time || !row.close_time) return null;
    return buildWindowMs(date, row.open_time, row.close_time);
  };

  for (const candidate of [prevInfo, startInfo]) {
    const win = dayWindowFor(candidate.date, candidate.dayOfWeek);
    if (!win) continue;
    if (startMs < win[0] || startMs >= win[1]) continue;
    if (endMs <= win[1]) return { ok: true, reason: null };

    const nextDateMs = dayMidnightMs(candidate.date) + 24 * 60 * 60 * 1000;
    const nextInfo = manilaDateParts(nextDateMs);
    const nextWin = dayWindowFor(nextInfo.date, nextInfo.dayOfWeek);
    if (nextWin && nextWin[0] === win[1] && endMs <= nextWin[1]) {
      return { ok: true, reason: null };
    }
  }

  const todayRow = hours.find((h) => h.day_of_week === startInfo.dayOfWeek);
  if (todayRow && !todayRow.is_closed && todayRow.open_time && todayRow.close_time) {
    return { ok: false, reason: `Outside opening hours (${todayRow.open_time}–${todayRow.close_time}).` };
  }
  return { ok: false, reason: "Closed that day." };
}

async function isWithinCoverageWindow(startMs: number, endMs: number): Promise<boolean> {
  const db = getOfflineDb();
  const [fromRow, toRow] = await Promise.all([
    db.sync_metadata.get("coverage_window_from"),
    db.sync_metadata.get("coverage_window_to"),
  ]);
  if (typeof fromRow?.value !== "string" || typeof toRow?.value !== "string") {
    return true;
  }
  const fromMs = Date.parse(fromRow.value);
  const toMs = Date.parse(toRow.value);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) return true;
  return startMs >= fromMs && endMs <= toMs;
}

/**
 * Computes a venue's opening hours window for a given date from locally provisioned courts.
 * Returns null if the venue's courts have not been provisioned locally.
 */
export async function computeOfflineVenueHours(venueId: string, date: string): Promise<VenueHours | null> {
  const allCourts = await listCachedRecords<CachedCourtPayload>("cached_courts");
  const venueCourts = allCourts
    .map((r) => r.data)
    .filter((c) => c && typeof c === "object" && String(c.tenant_id ?? "") === String(venueId));

  if (venueCourts.length === 0) {
    return null;
  }

  const midnight = dayMidnightMs(date);
  const dow = manilaDateParts(midnight + 12 * 3_600_000).dayOfWeek;

  let earliestOpen: number | null = null;
  let latestClose: number | null = null;

  for (const court of venueCourts) {
    if (court.is_active === false || (court.status && court.status !== "active")) continue;
    const hours = court.operating_hours ?? [];
    const row = hours.find((h) => h.day_of_week === dow);
    const win = !row
      ? buildWindowMs(date, "06:00", "22:00")
      : row.is_closed || !row.open_time || !row.close_time
        ? null
        : buildWindowMs(date, row.open_time, row.close_time);

    if (!win) continue;
    if (earliestOpen === null || win[0] < earliestOpen) earliestOpen = win[0];
    if (latestClose === null || win[1] > latestClose) latestClose = win[1];
  }

  if (earliestOpen === null || latestClose === null) {
    return { date, opens_at: null, closes_at: null };
  }

  return {
    date,
    opens_at: new Date(earliestOpen).toISOString(),
    closes_at: new Date(latestClose).toISOString(),
  };
}

/**
 * Computes provisional court availability for a venue & time window from locally provisioned
 * courts, operating hours, blocked schedules, bookings (synced + pending), and Open Play sessions.
 * Throws `OfflineScheduleUnavailableError` if local data does not cover the venue or date.
 */
export async function computeOfflineCourtOptions(
  venueId: string,
  startsAt: string,
  endsAt: string,
  excludeSessionId?: string,
): Promise<CourtOption[]> {
  const startMs = Date.parse(startsAt);
  const endMs = Date.parse(endsAt);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return [];
  }

  const covered = await isWithinCoverageWindow(startMs, endMs);
  if (!covered) {
    throw new OfflineScheduleUnavailableError(
      "Offline schedule data does not cover the selected date. Reconnect to check availability.",
    );
  }

  const [allCourts, allBookings, allSessions] = await Promise.all([
    listCachedRecords<CachedCourtPayload>("cached_courts"),
    listCachedRecords<CachedBookingPayload>("cached_bookings"),
    listCachedRecords<CachedOpenPlayPayload>("cached_open_play"),
  ]);

  const venueCourts = allCourts
    .map((r) => r.data)
    .filter((c) => c && typeof c === "object" && "id" in c && String(c.tenant_id ?? "") === String(venueId));

  if (venueCourts.length === 0) {
    throw new OfflineScheduleUnavailableError(
      "Offline court schedule is not provisioned for this venue. Connect once to download it.",
    );
  }

  const durationHours = (endMs - startMs) / 3_600_000;

  const bookings = allBookings
    .map((r) => r.data)
    .filter((b) => b && typeof b === "object" && "court_id" in b && b.starts_at && b.ends_at);

  const sessions = allSessions
    .map((r) => r.data)
    .filter((s) => s && typeof s === "object" && "id" in s && s.starts_at && s.ends_at);

  return venueCourts
    .filter((court) => court.is_active !== false && (!court.status || court.status === "active"))
    .map((court) => {
      let reason: string | null = null;

      // 1. Operating hours
      const hoursCheck = isWithinOperatingHours(court.operating_hours, startMs, endMs);
      if (!hoursCheck.ok) {
        reason = hoursCheck.reason;
      }

      // 2. Blocked / maintenance schedules
      if (!reason && Array.isArray(court.blocked_schedules)) {
        const block = court.blocked_schedules.find((b) => {
          if (!b.starts_at || !b.ends_at) return false;
          const bs = Date.parse(b.starts_at);
          const be = Date.parse(b.ends_at);
          return Number.isFinite(bs) && Number.isFinite(be) && bs < endMs && be > startMs;
        });
        if (block) {
          reason = block.reason ? `Blocked: ${block.reason}` : "Blocked for maintenance.";
        }
      }

      // 3. Conflicting bookings (both server-synced and local provisional)
      if (!reason) {
        const booking = bookings.find((b) => {
          if (String(b.court_id) !== String(court.id)) return false;
          if (b.status && !ACTIVE_BOOKING_STATUSES.has(b.status)) return false;
          const bs = Date.parse(b.starts_at!);
          const be = Date.parse(b.ends_at!);
          return Number.isFinite(bs) && Number.isFinite(be) && bs < endMs && be > startMs;
        });
        if (booking) {
          reason = `Taken ${formatRangeManila(booking.starts_at!, booking.ends_at!)}.`;
        }
      }

      // 4. Conflicting Open Play sessions (both server-synced and local provisional)
      if (!reason) {
        const session = sessions.find((s) => {
          if (excludeSessionId && String(s.id) === String(excludeSessionId)) return false;
          if (s.status && !ACTIVE_SESSION_STATUSES.has(s.status)) return false;
          const sCourts = Array.isArray(s.court_ids)
            ? s.court_ids.map(String)
            : Array.isArray(s.courts)
              ? s.courts.map((c) => String(c.id))
              : [];
          if (!sCourts.includes(String(court.id))) return false;
          const ss = Date.parse(s.starts_at!);
          const se = Date.parse(s.ends_at!);
          return Number.isFinite(ss) && Number.isFinite(se) && ss < endMs && se > startMs;
        });
        if (session) {
          reason = `Taken by open play ${formatRangeManila(session.starts_at!, session.ends_at!)}.`;
        }
      }

      const hourly = Number(court.hourly_rate ?? 0);
      const price = (Number.isFinite(hourly) ? hourly * durationHours : 0).toFixed(2);

      return {
        id: String(court.id),
        name: String(court.name),
        indoor_outdoor: court.indoor_outdoor === "outdoor" ? "outdoor" : "indoor",
        available: reason === null,
        reason,
        price,
      };
    });
}
