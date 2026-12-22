import { useId, useMemo, useState, type ReactNode } from "react";
import {
  AlertCircle,
  CalendarDays,
  Check,
  Clock3,
  MapPin,
  Minus,
  Plus,
  Search,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import type {
  AutomationMode,
  ClubListing,
  HostType,
  MatchmakingFormat,
  PlayMode,
  PlayoffFormat,
  PlayoffPairingStrategy,
  SessionDetail,
  SessionInput,
  SessionType,
  SkillLevel,
  TeamMode,
} from "@courtflex/api";
import {
  ApiError,
  isOfflineSyncEnabled,
  OfflineScheduleUnavailableError,
  shiftDate,
  todayIn,
  useCourtOptions,
  useVenueHours,
} from "@courtflex/api";
import {
  Button,
  cn,
  Field,
  type FieldControlProps,
  Input,
  SearchSelect,
  Select,
  Textarea,
  useOnline,
} from "@courtflex/ui";
import { pesos, playModeLabels, sessionTypeLabels, skillLabels, teamModeLabels } from "./labels";

const TZ = "Asia/Manila";
const localDate = (iso: string) => todayIn(TZ, new Date(iso));
const localTime = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: TZ,
  }).format(new Date(iso));

/** A half-hour a session can start or end on, kept as minutes past midnight of the chosen day. */
interface TimeSlot {
  value: string;
  label: string;
  minutes: number;
}

const clockValue = (minutes: number) => {
  const h = Math.floor(minutes / 60) % 24;
  const m = Math.round(minutes % 60);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

const clockLabel = (value: string) => {
  const [h = 0, m = 0] = value.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

const makeSlot = (minutes: number): TimeSlot => {
  const value = clockValue(minutes);
  return { value, label: clockLabel(value), minutes };
};

/** Full 24-hour day in 30-minute steps (12:00 AM through 12:00 AM next day). */
const allDaySlots: TimeSlot[] = Array.from({ length: 49 }, (_, i) => makeSlot(i * 30));

/**
 * The half-hours between the venue opening and closing, with a close after
 * midnight kept on the same line as minutes past midnight (so 06:00-03:00
 * offers 6 AM through 3 AM and the duration still adds up).
 */
const windowSlots = (opensAt: string | null, closesAt: string | null, date: string): TimeSlot[] => {
  if (!opensAt || !closesAt) return [];

  const midnight = new Date(`${date}T00:00:00+08:00`).getTime();
  const open = Math.round((new Date(opensAt).getTime() - midnight) / 60_000);
  const close = Math.round((new Date(closesAt).getTime() - midnight) / 60_000);

  if (!Number.isFinite(open) || !Number.isFinite(close)) return [];
  if (close <= open) return [];

  const slots: TimeSlot[] = [];

  for (let m = open; m <= close && slots.length <= 48; m += 30) slots.push(makeSlot(m));

  return slots;
};

const deadlines = [
  { hours: 0, label: "When it starts" },
  { hours: 1, label: "1 hour before" },
  { hours: 3, label: "3 hours before" },
  { hours: 12, label: "12 hours before" },
  { hours: 24, label: "The day before" },
];

const dayFull = (date: string) =>
  new Intl.DateTimeFormat("en-PH", {
    weekday: "long",
    month: "short",
    day: "numeric",
    timeZone: TZ,
  }).format(new Date(`${date}T12:00:00+08:00`));

const durationText = (minutes: number) => {
  if (minutes <= 0) return "—";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} hr${h === 1 ? "" : "s"}` : `${h} hr ${m} min`;
};

export interface HostOption {
  type: HostType;
  id: string;
  name: string;
}

/**
 * Create or edit a session. Courts are checked live against the venue's schedule;
 * the server checks again when saving, so two hosts can't take the same court.
 */
export function SessionForm({
  hosts,
  venues,
  existing,
  pending,
  error,
  submitLabel,
  onSubmit,
}: {
  /** Clubs the person can host for. */
  hosts: HostOption[];
  /** Venues a community session can be held at. Venue sessions use the venue itself. */
  venues: ClubListing[];
  existing?: SessionDetail;
  pending: boolean;
  error: Error | null;
  submitLabel: string;
  onSubmit: (input: SessionInput) => void;
}) {
  const online = useOnline();
  const formId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const today = todayIn(TZ);
  const tomorrow = shiftDate(today, 1);
  const saturday = useMemo(() => {
    const day = new Date(`${today}T12:00:00+08:00`).getDay();
    return shiftDate(today, (6 - day + 7) % 7 || 7);
  }, [today]);

  const [host, setHost] = useState(
    existing
      ? `${existing.organizer.type}:${existing.organizer.id}`
      : hosts[0]
        ? `${hosts[0].type}:${hosts[0].id}`
        : "",
  );
  const [hostType, hostId] = host.split(":") as [HostType, string];
  const clubHost = hostType === "community";
  const [venueId, setVenueId] = useState(existing?.venue.id ?? "");
  const [date, setDate] = useState(existing ? localDate(existing.starts_at) : tomorrow);
  const [from, setFrom] = useState(existing ? localTime(existing.starts_at) : "18:00");
  const [to, setTo] = useState(existing ? localTime(existing.ends_at) : "21:00");
  const [courtIds, setCourtIds] = useState<string[]>(existing?.courts.map((c) => c.id) ?? []);
  const [courtQuery, setCourtQuery] = useState("");
  const [title, setTitle] = useState(existing?.title ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [type, setType] = useState<SessionType>(existing?.session_type ?? "open_play");
  const [level, setLevel] = useState<SkillLevel>(existing?.skill_level ?? "all");
  const [playMode, setPlayMode] = useState<PlayMode>(existing?.play_mode ?? "doubles");
  const [teamMode, setTeamMode] = useState<TeamMode>(existing?.team_mode ?? "ad_hoc");
  const [automationMode, setAutomationMode] = useState<AutomationMode>("full_auto");
  const [matchFormat, setMatchFormat] = useState<MatchmakingFormat>("fair_queue");
  const [maxQualifyingGames, setMaxQualifyingGames] = useState<string>("0");
  const [maxConsecutiveGames, setMaxConsecutiveGames] = useState<string>("2");
  const [minRestMinutes, setMinRestMinutes] = useState<string>("0");
  const [playoffsEnabled, setPlayoffsEnabled] = useState<boolean>(false);
  const [playoffFormat, setPlayoffFormat] = useState<PlayoffFormat>("single_elimination");
  const [qualifyCount, setQualifyCount] = useState<string>("all");
  const [pairingStrategy, setPairingStrategy] = useState<PlayoffPairingStrategy>("balanced_seed");
  const [thirdPlaceMatch, setThirdPlaceMatch] = useState<boolean>(false);
  const [grandFinalReset, setGrandFinalReset] = useState<boolean>(true);
  const [autoGeneratePlayoffs, setAutoGeneratePlayoffs] = useState<boolean>(true);
  const [capacity, setCapacity] = useState(String(existing?.capacity ?? 12));
  const [fee, setFee] = useState(existing ? String(Number(existing.fee)) : "150");
  const [memberFee, setMemberFee] = useState(existing ? String(Number(existing.member_fee)) : "100");
  const [deadline, setDeadline] = useState(() => {
    if (!existing) return 1;
    const h = Math.round(
      (new Date(existing.starts_at).getTime() - new Date(existing.registration_deadline).getTime()) /
        3_600_000,
    );
    return deadlines.reduce((best, d) => (Math.abs(d.hours - h) < Math.abs(best - h) ? d.hours : best), 0);
  });
  const [membersOnly, setMembersOnly] = useState(existing?.members_only ?? false);

  const venue = hostType === "venue" ? hostId : venueId;
  const venueHours = useVenueHours(venue || undefined, date);
  const venueWindow = useMemo(
    () => windowSlots(venueHours.data?.opens_at ?? null, venueHours.data?.closes_at ?? null, date),
    [venueHours.data, date],
  );
  // List all 24-hour times in 30-minute increments so every start and end time is selectable.
  const slots = allDaySlots;

  const slotAt = (index: number): TimeSlot =>
    slots[Math.min(Math.max(index, 0), slots.length - 1)] ?? makeSlot(0);
  const startSlots = slots.slice(0, -1);
  const fromIndex = Math.max(
    startSlots.findIndex((t) => t.value === from),
    0,
  );
  const fromValue = slotAt(fromIndex).value;
  const endSlots = slots.slice(fromIndex + 1);
  const endIndex =
    fromIndex +
    1 +
    Math.max(
      endSlots.findIndex((t) => t.value === to),
      0,
    );
  const toValue = slotAt(endIndex).value;
  const windowLabel =
    venueWindow.length >= 2
      ? `${venueWindow[0]!.label} – ${venueWindow[venueWindow.length - 1]!.label}`
      : null;

  const atMinutes = (minutes: number) =>
    new Date(new Date(`${date}T00:00:00+08:00`).getTime() + minutes * 60_000).toISOString();
  const startsAt = atMinutes(slotAt(fromIndex).minutes);
  const endsAt = atMinutes(slotAt(endIndex).minutes);
  const durationMinutes = slotAt(endIndex).minutes - slotAt(fromIndex).minutes;
  const timeError = !Number.isFinite(durationMinutes)
    ? "Choose a start and end time."
    : durationMinutes <= 0
      ? "Pick an end time after the start time."
      : durationMinutes < 60 || durationMinutes > 360
        ? "Sessions run between 1 and 6 hours."
        : null;
  const options = useCourtOptions(venue || undefined, startsAt, endsAt, existing?.id);
  const err = (f: string) => (error instanceof ApiError ? error.field(f) : undefined);
  const courtErrors = error instanceof ApiError ? (error.errors.court_ids ?? []) : [];
  const courtFee = useMemo(
    () =>
      (options.data ?? []).filter((c) => courtIds.includes(c.id)).reduce((s, c) => s + Number(c.price), 0),
    [options.data, courtIds],
  );
  const hostVenues = venues.filter((v) => v.accepts_community_sessions);
  // Every venue is listed so hosts can see what exists; ones that don't take
  // outside sessions are shown but can't be picked.
  const venueOptions = venues.map((v) => ({
    value: v.id,
    label: v.name,
    hint: v.accepts_community_sessions ? v.city : `${v.city} · not taking outside sessions`,
    disabled: !v.accepts_community_sessions,
  }));
  const hostName = hosts.find((h) => `${h.type}:${h.id}` === host)?.name ?? existing?.organizer.name ?? "You";
  const communityVenue = hostVenues.find((v) => v.id === venueId);
  const venueName =
    hostType === "venue"
      ? (hosts.find((h) => h.type === "venue" && h.id === hostId)?.name ??
        existing?.venue.name ??
        "Your venue")
      : (communityVenue?.name ?? existing?.venue.name ?? "Choose a venue");
  const venueCity = communityVenue?.city ?? existing?.venue.city;
  const selectedCourts = (options.data ?? []).filter((c) => courtIds.includes(c.id));
  const datePresets = [
    { label: "Today", value: today },
    { label: "Tomorrow", value: tomorrow },
    { label: "Saturday", value: saturday },
  ];
  const generalError = error && !(error instanceof ApiError && error.status === 422) ? error.message : null;
  const capacityNumber = Number(capacity);
  const stepCapacity = (delta: number) =>
    setCapacity(
      String(Math.min(200, Math.max(4, (Number.isFinite(capacityNumber) ? capacityNumber : 4) + delta))),
    );
  const offlineSupported = isOfflineSyncEnabled();
  const missing =
    !online && !offlineSupported
      ? "You're offline. Reconnect to save this session."
      : !host
        ? "Choose who you're hosting as."
        : !venue
          ? "Choose a venue to continue."
          : courtIds.length === 0
            ? options.isPending
              ? "Checking court availability…"
              : options.error
                ? options.error instanceof OfflineScheduleUnavailableError
                  ? options.error.message
                  : "Court availability couldn't load. Check the venue and try again."
                : options.data?.length
                  ? "Pick at least one court."
                  : "No courts available at this venue."
            : !title.trim()
              ? "Give your session a name."
              : timeError;

  return (
    <form
      noValidate
      className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem] xl:gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({
          organizer_type: hostType,
          organizer_id: hostId,
          venue_id: venue,
          court_ids: courtIds,
          title,
          description,
          session_type: type,
          skill_level: level,
          starts_at: startsAt,
          ends_at: endsAt,
          registration_deadline: new Date(new Date(startsAt).getTime() - deadline * 3_600_000).toISOString(),
          capacity: Number(capacity),
          fee: fee.trim() || "0",
          // Only clubs have members. A venue's session charges everyone the same.
          member_fee: clubHost ? memberFee.trim() || "0" : fee.trim() || "0",
          members_only: clubHost && membersOnly,
          play_mode: playMode,
          team_mode: playMode === "doubles" ? teamMode : "ad_hoc",
          automation_mode: automationMode,
          match_format: matchFormat,
          min_qualifying_games: playoffsEnabled && Number(maxQualifyingGames) > 0 ? Number(maxQualifyingGames) : null,
          max_qualifying_games: playoffsEnabled && Number(maxQualifyingGames) > 0 ? Number(maxQualifyingGames) : null,
          max_consecutive_games: Number(maxConsecutiveGames) > 0 ? Number(maxConsecutiveGames) : null,
          min_rest_minutes: Number(minRestMinutes) > 0 ? Number(minRestMinutes) : null,
          playoff_config: playoffsEnabled
            ? {
                enabled: true,
                auto_generate: autoGeneratePlayoffs,
                qualify_mode: qualifyCount === "all" ? "all_checked_in" : "top_n",
                qualify_count: qualifyCount === "all" ? null : Number(qualifyCount) || 8,
                pairing_strategy: pairingStrategy,
                format: playoffFormat,
                third_place_match: thirdPlaceMatch,
                grand_final_reset: grandFinalReset,
              }
            : { enabled: false },
        });
      }}
    >
      <div className="flex min-w-0 flex-col gap-4">
        <Section
          step="01"
          icon={MapPin}
          title="Where you're playing"
          description="Choose who you're hosting as and the venue holding the courts."
        >
          {hosts.length > 1 && !existing ? (
            <Field label="Host as" error={err("organizer_id")}>
              {(p) => (
                <Select {...p} value={host} onChange={(e) => (setHost(e.target.value), setCourtIds([]))}>
                  {hosts.map((h) => (
                    <option key={`${h.type}:${h.id}`} value={`${h.type}:${h.id}`}>
                      {h.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          ) : null}

          <div className="flex items-center gap-3 rounded-xl border border-line/10 bg-court-deep/25 p-3.5">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-ball/25 bg-ball/8 text-accent">
              <Users className="size-4" aria-hidden />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[0.6rem] font-bold tracking-[0.14em] text-line-dim uppercase">Hosting as</p>
              <p className="mt-0.5 truncate text-sm font-bold">{hostName}</p>
            </div>
            <span className="hidden shrink-0 items-center rounded-full border border-line/12 bg-court-surface/40 px-2.5 py-1 text-[0.6rem] font-semibold text-line-dim sm:inline-flex">
              {clubHost ? "Community club" : hostType === "personal" ? "Your account" : "Venue"}
            </span>
          </div>

          {hostType !== "venue" ? (
            <Field
              label="Venue"
              hint="Search the venue list. Some venues don't take outside sessions; ask them to turn that on. Others approve sessions before they go public."
              error={err("venue_id")}
            >
              {(p) => (
                <SearchSelect
                  {...p}
                  value={venueId}
                  placeholder={venues.length === 0 ? "No venues available yet" : "Choose a venue"}
                  searchPlaceholder="Search venues…"
                  emptyLabel="No venues match that search"
                  options={venueOptions}
                  disabled={!!existing || venues.length === 0}
                  onChange={(value) => (setVenueId(value), setCourtIds([]))}
                />
              )}
            </Field>
          ) : (
            <div className="flex items-center gap-3 rounded-xl border border-line/10 bg-court-deep/20 p-3.5">
              <MapPin className="size-4 shrink-0 text-success" aria-hidden />
              <div className="min-w-0">
                <p className="text-[0.6rem] font-bold tracking-[0.14em] text-line-dim uppercase">Venue</p>
                <p className="mt-0.5 truncate text-sm font-semibold">{venueName}</p>
                {venueCity && <p className="truncate text-xs text-line-dim">{venueCity}</p>}
              </div>
            </div>
          )}
        </Section>

        <Section
          step="02"
          icon={CalendarDays}
          title="When you play"
          description="Courts are checked against the venue's live schedule as you pick."
        >
          <div className="flex flex-col gap-4">
            <div>
              <p className="text-sm font-semibold">Date</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {datePresets.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setDate(preset.value)}
                    className={cn(
                      "inline-flex h-9 items-center rounded-full border px-3 text-xs font-semibold transition-colors",
                      date === preset.value
                        ? "border-ball/55 bg-ball/10 text-accent"
                        : "border-line/15 text-line-dim hover:border-line/30 hover:text-line",
                    )}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              <Field label="Or pick a date" error={err("starts_at")} className="mt-3">
                {(p) => (
                  <Input
                    {...p}
                    type="date"
                    min={today}
                    value={date}
                    onChange={(e) => e.target.value && setDate(e.target.value)}
                    className="max-w-56"
                  />
                )}
              </Field>
              <p className="mt-2 text-xs text-line-dim">{dayFull(date)}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Starts">
                {(p) => (
                  <Select {...p} value={fromValue} onChange={(e) => setFrom(e.target.value)}>
                    {startSlots.map((t) => (
                      <option key={t.minutes} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Ends" error={err("ends_at")}>
                {(p) => (
                  <Select {...p} value={toValue} onChange={(e) => setTo(e.target.value)}>
                    {endSlots.map((t) => (
                      <option key={t.minutes} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </div>

            <p className="text-xs text-line-dim">
              {!venue
                ? "Follow the venue's opening hours."
                : windowLabel
                  ? `Venue hours ${windowLabel}. Pick a start and end inside them.`
                  : venueHours.data
                    ? "The courts are closed that day. Pick another date."
                    : "Follow the venue's opening hours."}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line/10 bg-court-deep/20 px-3.5 py-3">
              <span className="inline-flex items-center gap-2 text-sm font-semibold">
                <Clock3 className="size-4 text-success" aria-hidden />
                {clockLabel(fromValue)} — {clockLabel(toValue)}
              </span>
              <span
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[0.62rem] font-semibold",
                  timeError
                    ? "border-signal-red/30 bg-signal-red/8 text-signal-red"
                    : "border-line/12 bg-court-surface/40 text-line-dim",
                )}
              >
                {timeError ? "Check the times" : durationText(durationMinutes)}
              </span>
            </div>
            {timeError && (
              <p role="alert" className="flex items-start gap-2 text-sm text-signal-red">
                <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                {timeError}
              </p>
            )}

            <fieldset className="min-w-0">
              <legend className="text-sm font-semibold">Courts</legend>
              <div className="mt-1 flex items-center justify-between gap-3">
                <p className="text-xs text-line-dim">
                  Pick every court you want held. You can choose more than one.
                </p>
                {courtIds.length > 0 && (
                  <span className="shrink-0 text-xs font-semibold text-success">
                    {courtIds.length} selected
                  </span>
                )}
              </div>

              <div className="mt-3">
                {!venue ? (
                  <div className="flex items-center gap-2 rounded-xl border border-dashed border-line/15 bg-court-deep/15 px-3.5 py-3 text-sm text-line-dim">
                    <MapPin className="size-4 shrink-0" aria-hidden />
                    Choose a venue to see its courts.
                  </div>
                ) : options.isPending ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <div className="h-16 animate-pulse rounded-xl bg-court-raised/45" />
                    <div className="h-16 animate-pulse rounded-xl bg-court-raised/45" />
                  </div>
                ) : options.error ? (
                  <p className="rounded-xl border border-signal-red/25 bg-signal-red/6 p-3 text-sm text-signal-red">
                    {options.error.message}
                  </p>
                ) : options.data?.length ? (
                  <div className="flex flex-col gap-2.5">
                    {options.data.length > 5 && (
                      <div className="relative">
                        <Search
                          aria-hidden
                          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
                        />
                        <Input
                          type="search"
                          value={courtQuery}
                          onChange={(e) => setCourtQuery(e.target.value)}
                          placeholder={`Search ${options.data.length} courts…`}
                          aria-label="Search courts"
                          className="pl-9"
                        />
                      </div>
                    )}
                    <div className="grid gap-2 sm:grid-cols-2">
                      {options.data
                        .filter((c) => {
                          const q = courtQuery.trim().toLowerCase();
                          if (!q) return true;
                          return (
                            c.name.toLowerCase().includes(q) || c.indoor_outdoor.toLowerCase().includes(q)
                          );
                        })
                        .map((c) => {
                          const on = courtIds.includes(c.id);
                          return (
                            <label
                              key={c.id}
                              className={cn(
                                "flex items-center gap-3 rounded-xl border p-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ball",
                                !c.available &&
                                  !on &&
                                  "cursor-not-allowed border-line/8 bg-court-deep/15 opacity-60",
                                c.available && !on && "cursor-pointer border-line/12 hover:border-line/28",
                                on &&
                                  "cursor-pointer border-ball/55 bg-ball/8 shadow-[0_10px_28px_-24px_rgb(5_150_105/0.8)]",
                              )}
                            >
                              <input
                                type="checkbox"
                                className="sr-only"
                                checked={on}
                                disabled={!c.available && !on}
                                onChange={() =>
                                  setCourtIds((ids) => (on ? ids.filter((x) => x !== c.id) : [...ids, c.id]))
                                }
                              />
                              <span
                                aria-hidden
                                className={cn(
                                  "grid size-7 shrink-0 place-items-center rounded-full border transition-colors",
                                  on
                                    ? "border-ball bg-ball text-ball-ink"
                                    : "border-line/20 text-transparent",
                                )}
                              >
                                <Check className="size-4" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold">{c.name}</span>
                                <span
                                  className={cn(
                                    "block truncate text-xs capitalize",
                                    c.available ? "text-line-dim" : "text-signal-amber",
                                  )}
                                >
                                  {c.available ? c.indoor_outdoor : c.reason}
                                </span>
                              </span>
                              {c.available && clubHost && (
                                <span className="shrink-0 text-xs font-semibold font-condensed text-line-dim">
                                  {pesos(c.price)}
                                </span>
                              )}
                            </label>
                          );
                        })}
                    </div>
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-line/15 bg-court-deep/15 p-3 text-sm text-line-dim">
                    No courts are available at this venue yet.
                  </p>
                )}
              </div>

              {courtErrors.map((m) => (
                <p key={m} role="alert" className="mt-2 text-sm text-signal-red">
                  {m}
                </p>
              ))}

              {clubHost && selectedCourts.length > 0 && (
                <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-xl border border-field/20 bg-field/6 px-3.5 py-3">
                  <span className="text-xs text-line-dim">
                    Court fee for {selectedCourts.length} {selectedCourts.length === 1 ? "court" : "courts"}
                  </span>
                  <strong className="text-sm font-semibold font-condensed text-success">
                    {pesos(courtFee)}
                  </strong>
                  <span className="w-full text-[0.68rem] text-line-dim">Paid to {venueName} on the day.</span>
                </div>
              )}
            </fieldset>
          </div>
        </Section>

        <Section
          step="03"
          icon={Sparkles}
          title="The session"
          description="Give players a clear name and set the level they can expect."
        >
          <Field label="Session name" error={err("title")}>
            {(p) => (
              <Input
                {...p}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Friday Night Rally"
              />
            )}
          </Field>

          <fieldset>
            <legend className="text-sm font-semibold">Type</legend>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {(Object.keys(sessionTypeLabels) as SessionType[]).map((t) => (
                <label
                  key={t}
                  className={cn(
                    "flex min-h-10 cursor-pointer items-center justify-center rounded-xl border px-2.5 py-2 text-center text-xs font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ball",
                    type === t
                      ? "border-ball/55 bg-ball/8 text-accent"
                      : "border-line/12 bg-court-deep/20 text-line-dim hover:border-line/28 hover:text-line",
                  )}
                >
                  <input
                    type="radio"
                    name={`${formId}-session-type`}
                    className="sr-only"
                    checked={type === t}
                    onChange={() => setType(t)}
                  />
                  {sessionTypeLabels[t]}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-semibold">Skill level</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {(Object.keys(skillLabels) as SkillLevel[]).map((l) => (
                <label
                  key={l}
                  className={cn(
                    "inline-flex h-9 cursor-pointer items-center rounded-full border px-3 text-xs font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ball",
                    level === l
                      ? "border-ball/55 bg-ball/8 text-accent"
                      : "border-line/12 bg-court-deep/20 text-line-dim hover:border-line/28 hover:text-line",
                  )}
                >
                  <input
                    type="radio"
                    name={`${formId}-skill-level`}
                    className="sr-only"
                    checked={level === l}
                    onChange={() => setLevel(l)}
                  />
                  {skillLabels[l]}
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-sm font-semibold">Game format</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(Object.keys(playModeLabels) as PlayMode[]).map((m) => (
                <label
                  key={m}
                  className={cn(
                    "flex min-h-10 cursor-pointer items-center justify-center rounded-xl border px-2.5 py-2 text-center text-xs font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ball",
                    playMode === m
                      ? "border-ball/55 bg-ball/8 text-accent"
                      : "border-line/12 bg-court-deep/20 text-line-dim hover:border-line/28 hover:text-line",
                  )}
                >
                  <input
                    type="radio"
                    name={`${formId}-play-mode`}
                    className="sr-only"
                    checked={playMode === m}
                    onChange={() => setPlayMode(m)}
                  />
                  {playModeLabels[m]}
                </label>
              ))}
            </div>
            {playMode === "doubles" && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {(Object.keys(teamModeLabels) as TeamMode[]).map((m) => (
                  <label
                    key={m}
                    className={cn(
                      "flex min-h-10 cursor-pointer items-center justify-center rounded-xl border px-2.5 py-2 text-center text-xs font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ball",
                      teamMode === m
                        ? "border-ball/55 bg-ball/8 text-accent"
                        : "border-line/12 bg-court-deep/20 text-line-dim hover:border-line/28 hover:text-line",
                    )}
                  >
                    <input
                      type="radio"
                      name={`${formId}-team-mode`}
                      className="sr-only"
                      checked={teamMode === m}
                      onChange={() => setTeamMode(m)}
                    />
                    {teamModeLabels[m]}
                  </label>
                ))}
              </div>
            )}
            <p className="mt-2 text-xs text-line-dim">
              {playMode === "singles"
                ? "One-on-one games; partners don't apply."
                : teamMode === "ad_hoc"
                  ? "Partners rotate every round so everyone plays with someone new."
                  : "Players sign up in pairs; register the teams after saving the session."}
            </p>
          </fieldset>

          <Field
            label="Description (optional)"
            hint="Tell players how the rotation works, what to bring, or who it's for."
          >
            {(p) => (
              <Textarea
                {...p}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Paddle stack rotation. Beginners welcome."
                className="min-h-24"
              />
            )}
          </Field>
        </Section>

        <Section
          step="04"
          icon={Wallet}
          title="Players and fees"
          description="Set the size of the session, what players pay, and when registration closes."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Most players" hint="About 4 to 6 per court." error={err("capacity")}>
              {(p) => (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="size-11 shrink-0 px-0"
                    aria-label="Fewer players"
                    onClick={() => stepCapacity(-2)}
                  >
                    <Minus className="size-4" aria-hidden />
                  </Button>
                  <Input
                    {...p}
                    type="number"
                    min={4}
                    max={200}
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    className="w-full text-center text-lg font-condensed"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="size-11 shrink-0 px-0"
                    aria-label="More players"
                    onClick={() => stepCapacity(2)}
                  >
                    <Plus className="size-4" aria-hidden />
                  </Button>
                </div>
              )}
            </Field>

            <Field label="Registration closes" error={err("registration_deadline")}>
              {(p) => (
                <Select {...p} value={deadline} onChange={(e) => setDeadline(Number(e.target.value))}>
                  {deadlines.map((d) => (
                    <option key={d.hours} value={d.hours}>
                      {d.label}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>

          <div className={cn("grid gap-4", clubHost && "sm:grid-cols-2")}>
            <Field
              label={clubHost ? "Guest fee" : "Entry fee"}
              hint={clubHost ? "What non-members pay." : "What each player pays. Set 0 for free."}
              error={err("fee")}
            >
              {(p) => <Money {...p} value={fee} onChange={setFee} />}
            </Field>
            {clubHost && (
              <Field label="Member fee" hint="What club members pay." error={err("member_fee")}>
                {(p) => <Money {...p} value={memberFee} onChange={setMemberFee} />}
              </Field>
            )}
          </div>

          {clubHost && (
            <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line/10 bg-court-deep/20 p-3.5">
              <span className="min-w-0">
                <span className="block text-sm font-semibold">Members only</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-line-dim">
                  Only active members of the club can register.
                </span>
              </span>
              <span className="relative inline-flex shrink-0">
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={membersOnly}
                  onChange={(e) => setMembersOnly(e.target.checked)}
                />
                <span
                  aria-hidden
                  className="h-6 w-11 rounded-full border border-line/20 bg-court-raised transition-colors peer-checked:border-ball/60 peer-checked:bg-ball/80 peer-focus-visible:outline-2 peer-focus-visible:outline-ball"
                />
                <span
                  aria-hidden
                  className="pointer-events-none absolute top-1 left-1 size-4 rounded-full bg-line transition-transform peer-checked:translate-x-5 peer-checked:bg-ball-ink"
                />
              </span>
            </label>
          )}
        </Section>

        <Section
          step="05"
          icon={Sparkles}
          title="Automation & Playoffs"
          description="Configure automated matchmaking, rest rules, and optional playoff brackets."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Automation mode">
              {(p) => (
                <Select
                  {...p}
                  value={automationMode}
                  onChange={(e) => setAutomationMode(e.target.value as AutomationMode)}
                >
                  <option value="full_auto">Full-Auto (Auto match &amp; courts)</option>
                  <option value="semi_auto">Semi-Auto (Recommend &amp; confirm)</option>
                  <option value="manual">Manual (Organizer assigns)</option>
                </Select>
              )}
            </Field>

            <Field label="Matchmaking strategy">
              {(p) => (
                <Select
                  {...p}
                  value={matchFormat}
                  onChange={(e) => setMatchFormat(e.target.value as MatchmakingFormat)}
                >
                  <option value="fair_queue">Fair Queue (Balanced + Rotating)</option>
                  <option value="fifo">First In, First Out (Longest Wait)</option>
                  <option value="skill_based">Skill-Balanced Teams</option>
                  <option value="winners_stay">Winners Stay</option>
                  <option value="winners_vs_winners">Winners vs Winners</option>
                  <option value="king_of_court">King of the Court</option>
                  <option value="round_robin">Round Robin</option>
                  <option value="random_fair">Random Fair Matchmaking</option>
                </Select>
              )}
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Max consecutive games">
              {(p) => (
                <Input
                  {...p}
                  type="number"
                  min={1}
                  max={20}
                  value={maxConsecutiveGames}
                  onChange={(e) => setMaxConsecutiveGames(e.target.value)}
                />
              )}
            </Field>

            <Field label="Minimum rest (minutes)">
              {(p) => (
                <Input
                  {...p}
                  type="number"
                  min={0}
                  max={60}
                  value={minRestMinutes}
                  onChange={(e) => setMinRestMinutes(e.target.value)}
                />
              )}
            </Field>

            <Field label="Qualifying games / player" hint="0 = auto-generate playoff bracket immediately on Start">
              {(p) => (
                <Input
                  {...p}
                  type="number"
                  min={0}
                  max={20}
                  disabled={!playoffsEnabled}
                  value={maxQualifyingGames}
                  onChange={(e) => setMaxQualifyingGames(e.target.value)}
                />
              )}
            </Field>
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-line/12 bg-court-deep/20 p-3.5">
            <div>
              <p className="text-sm font-semibold">Enable Playoff Bracket</p>
              <p className="text-xs text-line-dim">
                Automatically qualify top players from the leaderboard into Single or Double Elimination playoffs.
              </p>
            </div>
            <input
              type="checkbox"
              className="size-4 accent-[#059669]"
              checked={playoffsEnabled}
              onChange={(e) => setPlayoffsEnabled(e.target.checked)}
            />
          </label>

          {playoffsEnabled && (
            <div className="flex flex-col gap-3 rounded-xl border border-line/12 bg-court-surface/20 p-3.5">
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="Bracket format">
                  {(p) => (
                    <Select
                      {...p}
                      value={playoffFormat}
                      onChange={(e) => setPlayoffFormat(e.target.value as PlayoffFormat)}
                    >
                      <option value="single_elimination">Single Elimination</option>
                      <option value="double_elimination">Double Elimination</option>
                      <option value="championship_only">Championship Match Only</option>
                    </Select>
                  )}
                </Field>

                <Field label="Qualifiers">
                  {(p) => (
                    <Select {...p} value={qualifyCount} onChange={(e) => setQualifyCount(e.target.value)}>
                      <option value="all">All checked-in players</option>
                      <option value="4">Top 4</option>
                      <option value="8">Top 8</option>
                      <option value="16">Top 16</option>
                      <option value="32">Top 32</option>
                    </Select>
                  )}
                </Field>

                <Field label="Team pairing">
                  {(p) => (
                    <Select
                      {...p}
                      value={pairingStrategy}
                      onChange={(e) => setPairingStrategy(e.target.value as PlayoffPairingStrategy)}
                    >
                      <option value="balanced_seed">Balanced Seed (1+N)</option>
                      <option value="ranked">Ranked (1+2, 3+4)</option>
                      <option value="skill_balanced">Skill Balanced</option>
                      <option value="random">Random Seeded</option>
                    </Select>
                  )}
                </Field>
              </div>

              <div className="flex flex-wrap gap-4 pt-1 text-xs">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    className="accent-[#059669]"
                    checked={autoGeneratePlayoffs}
                    onChange={(e) => setAutoGeneratePlayoffs(e.target.checked)}
                  />
                  Auto-generate bracket after qualifying finishes
                </label>

                {playoffFormat === "single_elimination" && (
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="accent-[#059669]"
                      checked={thirdPlaceMatch}
                      onChange={(e) => setThirdPlaceMatch(e.target.checked)}
                    />
                    Include 3rd-place match
                  </label>
                )}

                {playoffFormat === "double_elimination" && (
                  <label className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      className="accent-[#059669]"
                      checked={grandFinalReset}
                      onChange={(e) => setGrandFinalReset(e.target.checked)}
                    />
                    Allow Grand Final bracket reset
                  </label>
                )}
              </div>
            </div>
          )}
        </Section>
      </div>

      <aside className="flex min-w-0 flex-col gap-4 xl:sticky xl:top-6">
        <section className="app-panel overflow-hidden" aria-labelledby="session-preview-h">
          <header className="flex items-center justify-between gap-3 border-b border-line/10 px-4 py-3.5">
            <h2 id="session-preview-h" className="app-eyebrow">
              Session preview
            </h2>
            <span className="rounded-full border border-line/12 bg-court-surface/40 px-2.5 py-1 text-[0.6rem] font-semibold text-line-dim">
              {existing ? "Editing" : "Draft"}
            </span>
          </header>
          <div className="p-4">
            <h3 className="text-lg leading-snug font-bold tracking-[-0.02em]">
              {title.trim() || "Your session"}
            </h3>
            <p className="mt-1 text-sm text-line-dim">
              {dayFull(date)} · {clockLabel(fromValue)} — {clockLabel(toValue)}
            </p>

            <dl className="mt-4 flex flex-col gap-2.5 text-xs">
              <PreviewRow icon={MapPin} label="Venue" value={venueName} />
              <PreviewRow
                icon={Users}
                label="Players"
                value={`${Number.isFinite(capacityNumber) && capacityNumber > 0 ? capacityNumber : "—"} max`}
              />
              <PreviewRow
                icon={Wallet}
                label={clubHost ? "Guest fee" : "Entry fee"}
                value={Number(fee) > 0 ? `${pesos(fee)} / player` : "Free"}
              />
              {clubHost && (
                <PreviewRow
                  icon={Wallet}
                  label="Member fee"
                  value={Number(memberFee) > 0 ? `${pesos(memberFee)} / player` : "Free"}
                />
              )}
              <PreviewRow
                icon={CalendarDays}
                label="Courts"
                value={
                  courtIds.length > 0
                    ? `${courtIds.length} ${courtIds.length === 1 ? "court" : "courts"}`
                    : "None yet"
                }
              />
              {clubHost && courtIds.length > 0 && (
                <PreviewRow icon={Clock3} label="Court fee" value={pesos(courtFee)} />
              )}
            </dl>

            <div className="mt-4 rounded-xl border border-line/10 bg-court-deep/20 p-3 text-[0.7rem] leading-relaxed text-line-dim">
              {hostType === "community"
                ? "Some venues approve community sessions before they go public. You'll see the status on the session page."
                : "Courts are held as soon as you save, so they can't be booked by anyone else."}
            </div>
          </div>
        </section>

        <section className="app-panel p-4" aria-label="Save session">
          {generalError && (
            <p
              role="alert"
              className="mb-3 flex items-start gap-2 rounded-xl border border-signal-red/25 bg-signal-red/6 p-3 text-sm text-signal-red"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
              {generalError}
            </p>
          )}
          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full"
            loading={pending}
            disabled={!!missing}
          >
            {!online && offlineSupported ? `${submitLabel} (Offline)` : submitLabel}
          </Button>
          <p className="mt-2 text-center text-[0.68rem] leading-relaxed text-line-dim">
            {missing ??
              (!online && offlineSupported
                ? "Saved locally as provisional. Availability will be confirmed with the server when online."
                : "You can edit these details after saving.")}
          </p>
        </section>
      </aside>
    </form>
  );
}

function Section({
  step,
  icon: Icon,
  title,
  description,
  children,
}: {
  step: string;
  icon: typeof MapPin;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="app-panel">
      <header className="flex items-start gap-3 border-b border-line/10 px-4 py-4 sm:px-5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-ball/25 bg-ball/8 text-accent">
          <Icon className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-[0.58rem] font-bold tracking-[0.16em] text-line-dim uppercase">Step {step}</p>
          <h2 className="mt-0.5 text-lg font-bold tracking-[-0.02em]">{title}</h2>
          <p className="mt-0.5 max-w-prose text-xs leading-relaxed text-line-dim">{description}</p>
        </div>
      </header>
      <div className="flex flex-col gap-4 p-4 sm:p-5">{children}</div>
    </section>
  );
}

function PreviewRow({ icon: Icon, label, value }: { icon: typeof MapPin; label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="inline-flex shrink-0 items-center gap-1.5 text-line-dim">
        <Icon className="size-3.5" aria-hidden />
        {label}
      </dt>
      <dd className="min-w-0 truncate text-right font-semibold text-line">{value}</dd>
    </div>
  );
}

function Money({
  value,
  onChange,
  ...rest
}: { value: string; onChange: (v: string) => void } & FieldControlProps) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-line-dim">₱</span>
      <Input
        {...rest}
        inputMode="decimal"
        className="pl-7 font-condensed"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
