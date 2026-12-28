import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  Check,
  ClipboardCheck,
  Clock3,
  Info,
  LayoutGrid,
  MapPin,
  Minus,
  Plus,
  Search,
  Sparkles,
  Swords,
  Target,
  Users,
  Wallet,
} from "lucide-react";
import type {
  AutomationMode,
  ClubListing,
  GroupAssignment,
  HostCourtBooking,
  HostType,
  JoinRules,
  EventVisibility,
  MatchmakingFormat,
  PlayMode,
  PlayoffFormat,
  PlayoffPairingStrategy,
  SaveSessionInput,
  SessionDetail,
  SessionFormat,
  SessionType,
  SkillLevel,
  TeamMode,
  VenueMode,
} from "@courtflex/api";
import {
  ApiError,
  bookingsCoverCourt,
  formatSettings,
  isOfflineSyncEnabled,
  OfflineScheduleUnavailableError,
  repeatDates,
  sessionFormat,
  shiftDate,
  todayIn,
  useCourtOptions,
  useHostCourtBookings,
  useVenueHours,
} from "@courtflex/api";
import { Button, cn, Field, Input, SearchSelect, Select, Textarea, useOnline } from "@courtflex/ui";
import {
  EventCourtFields,
  EventPlaceFields,
  eventAddressMissing,
  eventCourtsMissing,
  eventPlaceDraft,
  eventPlaceInput,
  VenueModeChoice,
} from "./EventPlaceFields";
import { CoHostPicker, CoHostsPanel, type CoHost } from "./CoHosts";
import { REPEAT_COUNTS } from "./CopySession";
import { HostBookingPicker } from "./HostBookingPicker";
import { ImagePicker } from "./ImagePicker";
import { EventAccessField, eventAccessLabel } from "./events/EventAccessField";
import {
  Choices,
  Money,
  PreviewRow,
  ReviewBlock,
  StepBar,
  StepPanel,
  Toggle,
  type ReviewRow,
} from "./SessionFormParts";
import { assignments, blankGroup, GroupCard, type GroupDraft } from "./SkillGroupCard";
import {
  matchFormatLabels,
  pesos,
  playModeLabels,
  sessionTypeLabels,
  shortDay,
  skillLabels,
  teamModeLabels,
} from "./labels";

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

const bookingOverlaps = (booking: HostCourtBooking, startsAt: string, endsAt: string) =>
  Date.parse(booking.starts_at) < Date.parse(endsAt) && Date.parse(booking.ends_at) > Date.parse(startsAt);

const defaultJoinRules: JoinRules = {
  approval: "automatic",
  waitlist: "automatic",
  offer_minutes: 60,
  guests_per_player: 0,
  payment_hours: null,
  levels_only: false,
};

const approvalChoices: Array<{ value: JoinRules["approval"]; label: string; detail: string }> = [
  { value: "automatic", label: "First come, first served", detail: "Players get a spot when they join." },
  { value: "manual", label: "You approve", detail: "Players ask to join. You approve or decline each one." },
];

const waitlistChoices: Array<{ value: JoinRules["waitlist"]; label: string; detail: string }> = [
  { value: "automatic", label: "Move the next player in", detail: "They're told they have the spot." },
  { value: "offer", label: "Offer it first", detail: "The next player has to say yes in time." },
  { value: "manual", label: "You choose", detail: "Nothing happens until you pick someone." },
];

/** "30 minutes", "12 hours", "2 days". */
const holdText = (minutes: number) => {
  const [n, unit] =
    minutes < 60 ? [minutes, "minute"] : minutes < 1440 ? [minutes / 60, "hour"] : [minutes / 1440, "day"];
  return `${Math.round(n * 10) / 10} ${unit}${n === 1 ? "" : "s"}`;
};

/** The usual choices, plus the saved one when it isn't among them. */
const withCurrent = (choices: number[], current: number | null) =>
  current === null || choices.includes(current) ? choices : [...choices, current].sort((a, b) => a - b);

export interface HostOption {
  type: HostType;
  id: string;
  name: string;
}

const STEPS = ["Event", "Schedule", "Courts", "Players", "Format", "Scoring", "Payments", "Review"];

/** The step a field the server refused is on. */
const stepOf = (field: string): number => {
  const root = field.split(".")[0] ?? field;
  if (root === "join_rules") return field === "join_rules.payment_hours" ? 6 : 3;
  if (["venue_mode", "venue_id", "external_venue", "starts_at", "ends_at"].includes(root)) return 1;
  if (["court_ids", "external_courts"].includes(root)) return 2;
  if (
    [
      "capacity",
      "min_participants",
      "registration_deadline",
      "skill_level",
      "group_setup",
      "groups",
    ].includes(root)
  )
    return 3;
  if (["play_mode", "team_mode"].includes(root)) return 4;
  if (["fee", "member_fee", "cancellation_policy"].includes(root)) return 6;
  if (
    [
      "organizer_type",
      "organizer_id",
      "title",
      "description",
      "rules",
      "session_type",
      "co_host_ids",
      "members_only",
      "visibility",
    ].includes(root)
  )
    return 0;
  return 5;
};

const formatLabels: Record<SessionFormat, { label: string; detail: string }> = {
  rotating: {
    label: "Rotating partners",
    detail: "Doubles. A new partner every game, until everyone has teamed up.",
  },
  fixed: { label: "Fixed partners", detail: "Doubles in pairs. Every pair plays every other pair." },
  singles: { label: "Singles round robin", detail: "One on one. Everyone plays everyone." },
  queue: { label: "Dynamic queue", detail: "Players join the line and get even games, with no set end." },
  casual: { label: "Casual open play", detail: "First in line plays next. Good for drop-in games." },
  playoffs: {
    label: "Open play with playoffs",
    detail: "Queue games first, then the best players meet in a bracket.",
  },
};

/**
 * Create or edit a session in eight steps. Courts are checked live against the venue's
 * schedule; the server checks again when saving, so two hosts can't take the same court.
 */
export function SessionForm({
  hosts,
  venues,
  existing,
  pending,
  error,
  onSubmit,
  onCancel,
}: {
  /** Clubs the person can host for. */
  hosts: HostOption[];
  /** Venues a community session can be held at. Venue sessions use the venue itself. */
  venues: ClubListing[];
  existing?: SessionDetail;
  pending: boolean;
  error: Error | null;
  onSubmit: (input: SaveSessionInput) => void;
  onCancel: () => void;
}) {
  const online = useOnline();
  const formId = useId();
  const today = todayIn(TZ);
  // When the form was opened: close enough to tell a time that has passed.
  const [openedAt] = useState(() => Date.now());
  const topRef = useRef<HTMLDivElement>(null);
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
  const [placeMode, setPlaceMode] = useState<VenueMode>(existing?.venue.external ? "external" : "registered");
  const [place, setPlace] = useState(() => eventPlaceDraft(existing));
  const [date, setDate] = useState(existing ? localDate(existing.starts_at) : tomorrow);
  const [from, setFrom] = useState(existing ? localTime(existing.starts_at) : "18:00");
  const [to, setTo] = useState(existing ? localTime(existing.ends_at) : "21:00");
  const [courtIds, setCourtIds] = useState<string[]>(existing?.courts.map((c) => c.id) ?? []);
  const [courtQuery, setCourtQuery] = useState("");
  const [title, setTitle] = useState(existing?.title ?? "");
  const [description, setDescription] = useState(existing?.description ?? "");
  const [type, setType] = useState<SessionType>(existing?.session_type ?? "open_play");
  const [level, setLevel] = useState<SkillLevel>(existing?.skill_level ?? "all");
  // The saved settings; missing for a new session and on older servers.
  const setup = existing?.setup;
  const [joinRules, setJoinRules] = useState<JoinRules>(existing?.join_rules ?? defaultJoinRules);
  const rulesKnown = !existing || existing.join_rules !== undefined;
  const changeRules = (patch: Partial<JoinRules>) => setJoinRules((old) => ({ ...old, ...patch }));
  const saved = setup?.playoff_config;
  const [playMode, setPlayMode] = useState<PlayMode>(existing?.play_mode ?? "doubles");
  const [teamMode, setTeamMode] = useState<TeamMode>(existing?.team_mode ?? "ad_hoc");
  const [automationMode, setAutomationMode] = useState<AutomationMode>(setup?.automation_mode ?? "full_auto");
  const [matchFormat, setMatchFormat] = useState<MatchmakingFormat>(
    setup?.match_format ?? formatSettings.rotating.match_format,
  );
  const [targetScore, setTargetScore] = useState(setup?.target_score ?? 11);
  const [winBy, setWinBy] = useState(setup?.win_by ?? 2);
  const [scoreCap, setScoreCap] = useState(String(setup?.score_cap ?? ""));
  const [timeLimit, setTimeLimit] = useState(String(setup?.time_limit_minutes ?? ""));
  const [qualifyingGames, setQualifyingGames] = useState(String(setup?.max_qualifying_games ?? 0));
  const [maxConsecutiveGames, setMaxConsecutiveGames] = useState(
    setup ? String(setup.max_consecutive_games ?? "") : "2",
  );
  const [minRestMinutes, setMinRestMinutes] = useState(String(setup?.min_rest_minutes ?? 0));
  const [playoffsEnabled, setPlayoffsEnabled] = useState(saved?.enabled ?? false);
  const [playoffFormat, setPlayoffFormat] = useState<PlayoffFormat>(saved?.format ?? "single_elimination");
  const [qualifyCount, setQualifyCount] = useState(
    saved?.qualify_mode === "top_n" ? String(saved.qualify_count ?? 8) : "all",
  );
  const [pairingStrategy, setPairingStrategy] = useState<PlayoffPairingStrategy>(
    saved?.pairing_strategy ?? "balanced_seed",
  );
  const [thirdPlaceMatch, setThirdPlaceMatch] = useState(saved?.third_place_match ?? false);
  const [grandFinalReset, setGrandFinalReset] = useState(saved?.grand_final_reset ?? true);
  const [autoGeneratePlayoffs, setAutoGeneratePlayoffs] = useState(saved?.auto_generate ?? true);
  const [rules, setRules] = useState(existing?.rules ?? "");
  const [refundPolicy, setRefundPolicy] = useState(existing?.cancellation_policy ?? "");
  const [minPlayers, setMinPlayers] = useState(
    existing?.min_participants ? String(existing.min_participants) : "",
  );
  const [coHosts, setCoHosts] = useState<CoHost[]>([]);
  const [cover, setCover] = useState<string | null>(existing?.cover_url ?? null);
  // Undefined leaves the saved photo alone.
  const [coverFile, setCoverFile] = useState<File | null | undefined>(undefined);
  const [groups, setGroups] = useState<GroupDraft[]>([]);
  const [assignment, setAssignment] = useState<GroupAssignment>("hybrid");
  const [repeatEvery, setRepeatEvery] = useState(0);
  const [repeatCount, setRepeatCount] = useState(4);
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
  const [access, setAccess] = useState<EventVisibility>(existing?.access ?? "public");
  const [isRanked, setIsRanked] = useState(existing?.is_ranked ?? false);
  const [sendToDupr, setSendToDupr] = useState(existing?.dupr?.enabled ?? false);

  // Only outside hosts can play somewhere else; a venue uses its own courts.
  const external = hostType !== "venue" && placeMode === "external";
  const venue = external ? "" : hostType === "venue" ? hostId : venueId;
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
  // Clubs and organizers use courts they booked, or ask the venue for free ones. A saved
  // session keeps its place until its time or courts change, and the server checks on save.
  const outsideHost = hostType === "community" || hostType === "personal";
  const keepsItsTime =
    !!existing &&
    Date.parse(existing.starts_at) === Date.parse(startsAt) &&
    Date.parse(existing.ends_at) === Date.parse(endsAt);
  const keepsItsSlot =
    keepsItsTime &&
    courtIds.length === existing.courts.length &&
    existing.courts.every((c) => courtIds.includes(c.id));
  const hostBookings = useHostCourtBookings(outsideHost && !external);
  const isBooked = (courtId: string) =>
    !outsideHost ||
    !hostBookings.data ||
    bookingsCoverCourt(hostBookings.data, courtId, startsAt, endsAt) ||
    (keepsItsTime && existing.courts.some((c) => c.id === courtId));
  // Without a booking for every court and the whole time, the venue decides.
  const asksVenue = outsideHost && !external && !keepsItsSlot && courtIds.some((id) => !isBooked(id));
  const pickBooking = (booking: HostCourtBooking) => {
    const day = localDate(booking.starts_at);
    const midnight = Date.parse(`${day}T00:00:00+08:00`);
    const start = Math.ceil((Date.parse(booking.starts_at) - midnight) / 1_800_000) * 30;
    const end = Math.min(
      Math.floor((Date.parse(booking.ends_at) - midnight) / 1_800_000) * 30,
      1440,
      start + 360,
    );
    const sameTime = venueId === booking.venue.id && day === date && clockValue(start) === fromValue;
    setVenueId(booking.venue.id);
    setDate(day);
    setFrom(clockValue(start));
    if (!sameTime) setTo(clockValue(end));
    // Courts booked for the same time join the session; another time starts over.
    setCourtIds((ids) =>
      !sameTime
        ? [booking.court.id]
        : ids.includes(booking.court.id)
          ? ids.filter((id) => id !== booking.court.id)
          : [...ids, booking.court.id],
    );
  };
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
  const venueName = external
    ? place.name.trim() || "Your venue"
    : hostType === "venue"
      ? (hosts.find((h) => h.type === "venue" && h.id === hostId)?.name ??
        existing?.venue.name ??
        "Your venue")
      : (communityVenue?.name ?? existing?.venue.name ?? "Choose a venue");
  const venueCity = external ? place.city : (communityVenue?.city ?? existing?.venue.city);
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

  const isDraft = existing?.lifecycle_stage === "draft";
  const format = sessionFormat({
    play_mode: playMode,
    team_mode: teamMode,
    match_format: matchFormat,
    playoffs: playoffsEnabled,
  });
  const pickFormat = (next: SessionFormat) => {
    const settings = formatSettings[next];
    setPlayMode(settings.play_mode);
    setTeamMode(settings.team_mode);
    setMatchFormat(settings.match_format);
    setPlayoffsEnabled(settings.playoffs);
  };

  // The courts groups can use, in the order they're sent.
  const groupCourts = external
    ? place.courts.map((c, i) => ({ id: c.key, name: c.name.trim() || `Court ${i + 1}` }))
    : courtIds.map((id) => ({
        id,
        name:
          options.data?.find((c) => c.id === id)?.name ??
          existing?.courts.find((c) => c.id === id)?.name ??
          "Court",
      }));
  // A court taken off the session leaves its group too.
  const usableGroups = groups.map((g) => ({
    ...g,
    court_ids: g.court_ids.filter((id) => groupCourts.some((c) => c.id === id)),
  }));
  const takenCourts = new Set(usableGroups.flatMap((g) => g.court_ids));
  const extraDates =
    existing || !online ? [] : repeatEvery > 0 ? repeatDates(startsAt, repeatEvery, repeatCount) : [];

  const minNumber = Number(minPlayers);
  const isMoney = (value: string) => /^\d*(\.\d{1,2})?$/.test(value.trim());
  const groupNames = usableGroups.map((g) => g.name.trim().toLowerCase());
  const offlineProblem =
    !online && !offlineSupported ? "You're offline. Reconnect to save this session." : null;

  /** What each step still needs, in the order of the steps. */
  const problems: Array<string | null> = [
    !host ? "Choose who you're hosting as." : !title.trim() ? "Give your session a name." : null,
    (external
      ? !online
        ? "Connect to the internet to save a session somewhere that isn't on CourtFlex."
        : eventAddressMissing(place)
      : !venue
        ? "Choose a venue."
        : null) ??
      timeError ??
      (!existing && Date.parse(startsAt) <= openedAt
        ? "That time has already passed. Choose a later one."
        : null),
    external
      ? eventCourtsMissing(place)
      : courtIds.length > 0
        ? null
        : !venue
          ? "Choose a venue first, then its courts."
          : options.isPending
            ? "Checking court availability…"
            : options.error
              ? options.error instanceof OfflineScheduleUnavailableError
                ? options.error.message
                : "Court availability couldn't load. Check the venue and try again."
              : options.data?.length
                ? "Pick at least one court."
                : "No courts available at this venue.",
    !Number.isInteger(capacityNumber) || capacityNumber < 4 || capacityNumber > 200
      ? "Choose between 4 and 200 players."
      : minPlayers.trim() && (!Number.isInteger(minNumber) || minNumber < 2)
        ? "The fewest players has to be 2 or more, or empty."
        : minPlayers.trim() && minNumber > capacityNumber
          ? "The fewest players can't be more than the most players."
          : groupNames.some((n) => !n)
            ? "Name every group."
            : new Set(groupNames).size !== groupNames.length
              ? "Give each group its own name."
              : usableGroups.some((g) => g.court_ids.length === 0)
                ? "Choose at least one court for every group."
                : null,
    null,
    null,
    !isMoney(fee) || (clubHost && !isMoney(memberFee))
      ? "Enter fees in pesos, or 0 for free."
      : clubHost && Number(memberFee) > Number(fee)
        ? "Members can't pay more than everyone else."
        : null,
    null,
  ];
  const missing = offlineProblem ?? problems.find((p) => p !== null) ?? null;

  const [step, setStep] = useState(0);
  const [furthest, setFurthest] = useState(existing ? STEPS.length - 1 : 0);
  // The step whose problem the host has been shown, after trying to go past it.
  const [stopped, setStopped] = useState<number | null>(null);
  const last = step === STEPS.length - 1;
  const goTo = (next: number) => {
    setStep(next);
    setFurthest((f) => Math.max(f, next));
    setStopped(null);
  };
  const opened = useRef(step);
  useEffect(() => {
    if (opened.current === step) return;
    opened.current = step;
    const heading = document.getElementById(`${formId}-step`);
    heading?.focus({ preventScroll: true });
    topRef.current?.scrollIntoView({ block: "start" });
  }, [step, formId]);

  // A field the server refused opens the step it's on.
  const [shownError, setShownError] = useState<Error | null>(null);
  if (error !== shownError) {
    setShownError(error);
    if (error instanceof ApiError) {
      const refused = Object.keys(error.errors).map(stepOf);
      if (refused.length > 0) setStep(Math.min(...refused));
    }
  }
  const refusal =
    error instanceof ApiError
      ? (Object.entries(error.errors).find(([f]) => stepOf(f) === step)?.[1][0] ?? null)
      : null;

  const submit = (intent: "draft" | "publish" | "save") =>
    onSubmit({
      cover: coverFile,
      publish: isDraft && intent === "publish",
      dates: extraDates,
      input: {
        organizer_type: hostType,
        organizer_id: hostId,
        ...(external
          ? eventPlaceInput(place)
          : { venue_mode: "registered" as const, venue_id: venue, court_ids: courtIds }),
        title,
        description,
        rules,
        cancellation_policy: refundPolicy,
        session_type: type,
        skill_level: level,
        starts_at: startsAt,
        ends_at: endsAt,
        registration_deadline: new Date(new Date(startsAt).getTime() - deadline * 3_600_000).toISOString(),
        capacity: capacityNumber,
        min_participants: minPlayers.trim() ? minNumber : null,
        fee: fee.trim() || "0",
        // Only clubs have members. A venue's session charges everyone the same.
        member_fee: clubHost ? memberFee.trim() || "0" : fee.trim() || "0",
        members_only: clubHost && membersOnly,
        // An older server doesn't say who can find it, so an edit leaves that alone.
        ...(existing && !existing.access ? {} : { visibility: access }),
        is_ranked: isRanked,
        ...(existing?.dupr?.available ? { dupr_enabled: isRanked && sendToDupr } : {}),
        // An older server doesn't send these, so an edit leaves them alone.
        ...(existing && !existing.join_rules ? {} : { join_rules: joinRules }),
        play_mode: playMode,
        team_mode: playMode === "doubles" ? teamMode : "ad_hoc",
        // An older server doesn't say what's saved, so an edit leaves these alone.
        ...(existing && !setup
          ? {}
          : {
              automation_mode: automationMode,
              match_format: matchFormat,
              target_score: targetScore,
              win_by: winBy,
              score_cap: Number(scoreCap) > 0 ? Number(scoreCap) : null,
              time_limit_minutes: Number(timeLimit) > 0 ? Number(timeLimit) : null,
              min_qualifying_games:
                playoffsEnabled && Number(qualifyingGames) > 0 ? Number(qualifyingGames) : null,
              max_qualifying_games:
                playoffsEnabled && Number(qualifyingGames) > 0 ? Number(qualifyingGames) : null,
              max_consecutive_games: Number(maxConsecutiveGames) > 0 ? Number(maxConsecutiveGames) : null,
              min_rest_minutes: Number(minRestMinutes) > 0 ? Number(minRestMinutes) : null,
              playoff_config: playoffsEnabled
                ? {
                    ...saved,
                    enabled: true,
                    auto_generate: autoGeneratePlayoffs,
                    qualify_mode: qualifyCount === "all" ? ("all_checked_in" as const) : ("top_n" as const),
                    qualify_count: qualifyCount === "all" ? null : Number(qualifyCount) || 8,
                    pairing_strategy: pairingStrategy,
                    format: playoffFormat,
                    third_place_match: thirdPlaceMatch,
                    grand_final_reset: grandFinalReset,
                  }
                : { enabled: false },
            }),
        ...(existing
          ? {}
          : {
              status: intent === "draft" ? ("draft" as const) : ("published" as const),
              co_host_ids: coHosts.map((p) => Number(p.id)),
              group_setup:
                usableGroups.length === 0
                  ? null
                  : {
                      assignment,
                      allow_mixed: false,
                      groups: usableGroups.map(({ key: _key, id: _id, court_ids, ...group }) => ({
                        ...group,
                        name: group.name.trim(),
                        courts: court_ids.map((id) => groupCourts.findIndex((c) => c.id === id)),
                      })),
                    },
            }),
      },
    });

  const courtCount = groupCourts.length;
  const perCourt = playMode === "singles" ? 2 : 4;
  const startMinutes = slotAt(fromIndex).minutes;
  const outsideHours =
    !external &&
    venueWindow.length >= 2 &&
    (startMinutes < venueWindow[0]!.minutes ||
      startMinutes + durationMinutes > venueWindow[venueWindow.length - 1]!.minutes);
  /** Things worth knowing that don't stop the host. */
  const warnings = [
    outsideHours && `${venueName} is open ${windowLabel} that day.`,
    asksVenue && `${venueName} has to approve the courts before players can register.`,
    external && "CourtFlex doesn't reserve this place. Make sure the courts are yours for that time.",
    courtCount > 0 &&
      capacityNumber < courtCount * perCourt &&
      `${courtCount} courts need ${courtCount * perCourt} players to all be in use. You take up to ${capacityNumber}.`,
    courtCount > 0 &&
      capacityNumber > courtCount * perCourt * 2.5 &&
      `Expect long waits: up to ${capacityNumber} players share ${courtCount} ${courtCount === 1 ? "court" : "courts"}.`,
    teamMode === "fixed_partners" &&
      playMode === "doubles" &&
      "Add the pairs on the session's Teams tab once players register.",
    extraDates.length > 0 &&
      !external &&
      "Courts are checked for every date when you publish. You're told about any date that's taken.",
  ].filter((w): w is string => !!w);

  const nPlayers = `Up to ${capacityNumber}${minPlayers.trim() ? `, at least ${minNumber}` : ""}`;
  const review: ReviewRow[][] = [
    [
      { label: "Name", value: title.trim() || "Not set" },
      { label: "Host", value: hostName },
      ...(existing
        ? existing.co_hosts?.length
          ? [{ label: "Co-hosts", value: existing.co_hosts.map((p) => p.name).join(", ") }]
          : []
        : coHosts.length
          ? [{ label: "Co-hosts", value: coHosts.map((p) => p.name).join(", ") }]
          : []),
      { label: "Type", value: sessionTypeLabels[type] },
      { label: "Who can find it", value: eventAccessLabel(access) },
      ...(clubHost && membersOnly ? [{ label: "Who can join", value: `${hostName} members` }] : []),
      { label: "Cover photo", value: cover ? "Added" : "None" },
    ],
    [
      { label: "Where", value: [venueName, venueCity].filter(Boolean).join(", ") },
      { label: "When", value: `${dayFull(date)}, ${clockLabel(fromValue)} to ${clockLabel(toValue)}` },
      { label: "Length", value: durationText(durationMinutes) },
      ...(extraDates.length
        ? [{ label: "Repeats", value: `Also on ${extraDates.map((d) => shortDay(d)).join(" · ")}` }]
        : []),
    ],
    [{ label: "Courts", value: groupCourts.map((c) => c.name).join(", ") || "None yet" }],
    [
      { label: "Players", value: nPlayers },
      { label: "Level", value: skillLabels[level] },
      { label: "Closes", value: deadlines.find((d) => d.hours === deadline)?.label ?? "When it starts" },
      ...(rulesKnown
        ? [
            {
              label: "Approval",
              value: joinRules.approval === "manual" ? "You approve each player" : "Automatic",
            },
            {
              label: "Waitlist",
              value:
                joinRules.waitlist === "automatic"
                  ? "Next player moves in"
                  : joinRules.waitlist === "offer"
                    ? `Next player is offered it for ${holdText(joinRules.offer_minutes)}`
                    : "You choose who gets it",
            },
            {
              label: "Guests",
              value: joinRules.guests_per_player === 0 ? "None" : `Up to ${joinRules.guests_per_player} each`,
            },
          ]
        : []),
      ...(existing
        ? (existing.skill_groups?.groups.length ?? 0) > 0
          ? [{ label: "Groups", value: existing.skill_groups!.groups.map((g) => g.name).join(", ") }]
          : []
        : usableGroups.length
          ? [
              {
                label: "Groups",
                value: usableGroups
                  .map(
                    (g) =>
                      `${g.name.trim() || "Unnamed"} (${groupCourts
                        .filter((c) => g.court_ids.includes(c.id))
                        .map((c) => c.name)
                        .join(", ")})`,
                  )
                  .join("; "),
              },
            ]
          : []),
    ],
    [
      { label: "Format", value: formatLabels[format].label },
      {
        label: "Played as",
        value:
          playMode === "singles"
            ? playModeLabels.singles
            : `${playModeLabels.doubles}, ${teamModeLabels[teamMode].toLowerCase()}`,
      },
    ],
    [
      {
        label: "Games",
        value: [
          `To ${targetScore}, win by ${winBy}`,
          Number(scoreCap) > 0 && `cap ${scoreCap}`,
          Number(timeLimit) > 0 && `${timeLimit} min limit`,
        ]
          .filter(Boolean)
          .join(", "),
      },
      { label: "Matches", value: matchFormatLabels[matchFormat] },
      ...(Number(minRestMinutes) > 0 ? [{ label: "Rest", value: `${minRestMinutes} minutes` }] : []),
      { label: "Rankings", value: isRanked ? "Results count" : "Results don't count" },
      { label: "Playoffs", value: playoffsEnabled ? "Yes" : "No" },
    ],
    [
      { label: clubHost ? "Guests pay" : "Entry", value: Number(fee) > 0 ? pesos(fee) : "Free" },
      ...(clubHost
        ? [{ label: "Members pay", value: Number(memberFee) > 0 ? pesos(memberFee) : "Free" }]
        : []),
      ...(rulesKnown && Number(fee) > 0
        ? [
            {
              label: "Time to pay",
              value: joinRules.payment_hours === null ? "No limit" : holdText(joinRules.payment_hours * 60),
            },
          ]
        : []),
      { label: "Refunds", value: refundPolicy.trim() || "No policy written" },
    ],
  ];

  const panel = { id: `${formId}-step`, step: step + 1 };

  return (
    <form
      noValidate
      className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem] xl:gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        // Enter moves on; only the buttons on the last step save.
        if (last) return;
        if (problems[step]) setStopped(step);
        else goTo(step + 1);
      }}
    >
      <div ref={topRef} className="flex min-w-0 scroll-mt-24 flex-col gap-4">
        <StepBar steps={STEPS} current={step} furthest={furthest} problems={problems} onPick={goTo} />

        {step === 0 && (
          <StepPanel
            {...panel}
            icon={Sparkles}
            title="Event information"
            description="What players see first, and who runs it."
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
                <p className="text-2xs font-bold tracking-[0.14em] text-line-dim uppercase">Hosting as</p>
                <p className="mt-0.5 truncate text-sm font-bold">{hostName}</p>
              </div>
              <span className="hidden shrink-0 items-center rounded-full border border-line/12 bg-court-surface/40 px-2.5 py-1 text-2xs font-semibold text-line-dim sm:inline-flex">
                {clubHost ? "Community club" : hostType === "personal" ? "Your account" : "Venue"}
              </span>
            </div>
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

            <Choices
              legend="Type"
              name={`${formId}-type`}
              value={type}
              className="grid-cols-2 sm:grid-cols-3"
              options={(Object.keys(sessionTypeLabels) as SessionType[]).map((value) => ({
                value,
                label: sessionTypeLabels[value],
              }))}
              onChange={setType}
            />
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

            <Field
              label="Rules (optional)"
              hint="House rules, dress code, or what happens when someone is late."
              error={err("rules")}
            >
              {(p) => (
                <Textarea
                  {...p}
                  rows={3}
                  maxLength={3000}
                  value={rules}
                  onChange={(e) => setRules(e.target.value)}
                  placeholder="Non-marking shoes only. Be there 15 minutes early."
                />
              )}
            </Field>
            {online ? (
              <ImagePicker
                label="Cover photo (optional)"
                hint="Wide photos look best."
                shape="wide"
                maxBytes={5_000_000}
                value={cover}
                onChange={setCover}
                onFile={setCoverFile}
              />
            ) : (
              <p className="text-xs text-line-dim">Add a cover photo once you're back online.</p>
            )}
            {existing ? (
              <CoHostsPanel session={existing} />
            ) : (
              <CoHostPicker
                people={coHosts}
                error={err("co_host_ids")}
                onAdd={(person) => setCoHosts((list) => [...list, person])}
                onRemove={(person) => setCoHosts((list) => list.filter((p) => p.id !== person.id))}
              />
            )}
            {clubHost && (
              <Toggle
                label="Members only"
                detail="Only active members of the club can register."
                checked={membersOnly}
                onChange={setMembersOnly}
              />
            )}
            <EventAccessField value={access} onChange={setAccess} error={err("visibility")} />
            {access === "private" && (
              <p className="text-xs text-line-dim">
                Invite players from Share on the session's page once it's saved.
              </p>
            )}
          </StepPanel>
        )}

        {step === 1 && (
          <StepPanel
            {...panel}
            icon={CalendarDays}
            title="Schedule and venue"
            description="Where you play and when. You don't need a court booking first."
          >
            {outsideHost && (
              <div>
                <VenueModeChoice
                  value={placeMode}
                  onChange={(mode) => (setPlaceMode(mode), setCourtIds([]))}
                  disabled={existing?.status === "live"}
                />
                {err("venue_mode") && (
                  <p role="alert" className="mt-2 text-sm text-signal-red">
                    {err("venue_mode")}
                  </p>
                )}
              </div>
            )}
            {external && <EventPlaceFields value={place} onChange={setPlace} error={err} courts={false} />}
            {outsideHost && !external && (hostBookings.isLoading || !!hostBookings.data?.length) && (
              <div>
                <p className="text-sm font-semibold">Your court bookings</p>
                <p className="mt-0.5 mb-2 text-xs leading-relaxed text-line-dim">
                  Already booked the courts? Choose the booking to fill in the venue, date and time. You don't
                  need one: you can ask the venue instead.
                </p>
                <HostBookingPicker
                  bookings={hostBookings.data}
                  loading={hostBookings.isLoading}
                  error={hostBookings.error}
                  onRetry={() => void hostBookings.refetch()}
                  eventName="an open-play session"
                  isPicked={(b) => courtIds.includes(b.court.id) && bookingOverlaps(b, startsAt, endsAt)}
                  onPick={pickBooking}
                />
              </div>
            )}

            {external ? null : hostType !== "venue" ? (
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
                    disabled={(!!existing && !existing.venue.external) || venues.length === 0}
                    onChange={(value) => (setVenueId(value), setCourtIds([]))}
                  />
                )}
              </Field>
            ) : (
              <div className="flex items-center gap-3 rounded-xl border border-line/10 bg-court-deep/20 p-3.5">
                <MapPin className="size-4 shrink-0 text-success" aria-hidden />
                <div className="min-w-0">
                  <p className="text-2xs font-bold tracking-[0.14em] text-line-dim uppercase">Venue</p>
                  <p className="mt-0.5 truncate text-sm font-semibold">{venueName}</p>
                  {venueCity && <p className="truncate text-xs text-line-dim">{venueCity}</p>}
                </div>
              </div>
            )}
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
              {external
                ? "Manila time."
                : !venue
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
                  "rounded-full border px-2.5 py-1 text-2xs font-semibold",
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

            {!existing && online && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Repeats">
                  {(p) => (
                    <Select
                      {...p}
                      value={repeatEvery}
                      onChange={(e) => setRepeatEvery(Number(e.target.value))}
                    >
                      <option value={0}>Doesn't repeat</option>
                      <option value={1}>Every week</option>
                      <option value={2}>Every 2 weeks</option>
                    </Select>
                  )}
                </Field>
                {repeatEvery > 0 && (
                  <Field label="How many dates">
                    {(p) => (
                      <Select
                        {...p}
                        value={repeatCount}
                        onChange={(e) => setRepeatCount(Number(e.target.value))}
                      >
                        {REPEAT_COUNTS.map((n) => (
                          <option key={n} value={n}>
                            {n} dates
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                )}
                {repeatEvery > 0 && (
                  <p className="text-xs leading-relaxed text-line-dim sm:col-span-2">
                    Each date is its own session, with its own players, payments and results. Last date:{" "}
                    {dayFull(localDate(extraDates[extraDates.length - 1] ?? startsAt))}.
                  </p>
                )}
              </div>
            )}
          </StepPanel>
        )}

        {step === 2 && (
          <StepPanel
            {...panel}
            icon={LayoutGrid}
            title="Courts"
            description={
              external
                ? "Add every court you'll use."
                : "Courts are checked against the venue's live schedule."
            }
          >
            {external ? (
              <EventCourtFields value={place} onChange={setPlace} error={err} />
            ) : (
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
                      Choose a venue in step 2 to see its courts.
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
                            const free = c.available;
                            return (
                              <label
                                key={c.id}
                                className={cn(
                                  "flex items-center gap-3 rounded-xl border p-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ball",
                                  !free &&
                                    !on &&
                                    "cursor-not-allowed border-line/8 bg-court-deep/15 opacity-60",
                                  free && !on && "cursor-pointer border-line/12 hover:border-line/28",
                                  on &&
                                    "cursor-pointer border-ball/55 bg-ball/8 shadow-[0_10px_28px_-24px_rgb(5_150_105/0.8)]",
                                )}
                              >
                                <input
                                  type="checkbox"
                                  className="sr-only"
                                  checked={on}
                                  disabled={!free && !on}
                                  onChange={() =>
                                    setCourtIds((ids) =>
                                      on ? ids.filter((x) => x !== c.id) : [...ids, c.id],
                                    )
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
                                      "block text-xs capitalize",
                                      free ? "text-line-dim" : "text-signal-amber",
                                    )}
                                  >
                                    {!free
                                      ? c.reason
                                      : outsideHost && hostBookings.data
                                        ? `${c.indoor_outdoor} · ${isBooked(c.id) ? "booked by you" : "ask the venue"}`
                                        : c.indoor_outdoor}
                                  </span>
                                </span>
                                {free && clubHost && !outsideHost && (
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

                {clubHost && !outsideHost && selectedCourts.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-xl border border-field/20 bg-field/6 px-3.5 py-3">
                    <span className="text-xs text-line-dim">
                      Court fee for {selectedCourts.length} {selectedCourts.length === 1 ? "court" : "courts"}
                    </span>
                    <strong className="text-sm font-semibold font-condensed text-success">
                      {pesos(courtFee)}
                    </strong>
                    <span className="w-full text-2xs text-line-dim">Paid to {venueName} on the day.</span>
                  </div>
                )}
                {asksVenue && (
                  <p className="mt-3 rounded-xl border border-signal-amber/60 bg-signal-amber/10 p-3 text-sm leading-relaxed">
                    <span className="font-semibold">{venueName} has to approve the courts.</span> Players can
                    see the session but can't register until then, and others can still book the courts.
                    Booking them yourself skips the wait.
                  </p>
                )}
              </fieldset>
            )}
            <p className="text-xs leading-relaxed text-line-dim">
              You assign umpires to courts from the session's Courts and queue tab.
            </p>
          </StepPanel>
        )}

        {step === 3 && (
          <StepPanel
            {...panel}
            icon={Users}
            title="Players and skill groups"
            description="How many can join, their level, and whether levels play apart."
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

              <Field
                label="Fewest players (optional)"
                hint="Shown to players. The session isn't cancelled by itself."
                error={err("min_participants")}
              >
                {(p) => (
                  <Input
                    {...p}
                    type="number"
                    min={2}
                    max={200}
                    placeholder="No minimum"
                    value={minPlayers}
                    onChange={(e) => setMinPlayers(e.target.value)}
                  />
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
            <Choices
              legend="Skill level"
              name={`${formId}-level`}
              value={level}
              className="grid-cols-2 sm:grid-cols-3"
              options={(Object.keys(skillLabels) as SkillLevel[]).map((value) => ({
                value,
                label: skillLabels[value],
              }))}
              onChange={setLevel}
            />
            {rulesKnown && (
              <>
                <Toggle
                  label="Only players at this level"
                  detail="Players whose level doesn't fit the session or any of its groups can't join."
                  checked={joinRules.levels_only}
                  onChange={(levels_only) => changeRules({ levels_only })}
                />
                <Choices
                  legend="Who gets a spot"
                  name={`${formId}-approval`}
                  value={joinRules.approval}
                  className="sm:grid-cols-2"
                  options={approvalChoices}
                  onChange={(approval) => changeRules({ approval })}
                />
                <Choices
                  legend="When a spot opens up"
                  name={`${formId}-waitlist`}
                  value={joinRules.waitlist}
                  className="sm:grid-cols-3"
                  options={waitlistChoices}
                  onChange={(waitlist) => changeRules({ waitlist })}
                />
                <div className="grid gap-4 sm:grid-cols-2">
                  {joinRules.waitlist !== "automatic" && (
                    <Field
                      label="Hold an offered spot for"
                      hint="Then it goes to the next player."
                      error={err("join_rules.offer_minutes")}
                    >
                      {(p) => (
                        <Select
                          {...p}
                          value={joinRules.offer_minutes}
                          onChange={(e) => changeRules({ offer_minutes: Number(e.target.value) })}
                        >
                          {withCurrent([15, 30, 60, 180, 720, 1440], joinRules.offer_minutes).map((m) => (
                            <option key={m} value={m}>
                              {holdText(m)}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>
                  )}
                  <Field
                    label="Guests each player can bring"
                    hint="People without a CourtFlex account. Each takes a spot."
                    error={err("join_rules.guests_per_player")}
                  >
                    {(p) => (
                      <Select
                        {...p}
                        value={joinRules.guests_per_player}
                        onChange={(e) => changeRules({ guests_per_player: Number(e.target.value) })}
                      >
                        <option value={0}>None</option>
                        {[1, 2, 3, 4].map((n) => (
                          <option key={n} value={n}>
                            {n === 1 ? "1 guest" : `Up to ${n} guests`}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                </div>
              </>
            )}
            {existing ? (
              <p className="rounded-xl border border-line/10 bg-court-deep/20 p-3 text-sm text-line-dim">
                Change skill groups on the session's Groups tab.
              </p>
            ) : (
              <section aria-labelledby={`${formId}-groups`} className="flex flex-col gap-3">
                <div>
                  <h3 id={`${formId}-groups`} className="text-sm font-semibold">
                    Skill groups (optional)
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-line-dim">
                    Each group has its own courts and line. Without groups, everyone plays in one line. You
                    can set this up later too.
                  </p>
                </div>
                {groups.length > 0 && (
                  <>
                    <Choices
                      legend="How players get into groups"
                      name={`${formId}-assignment`}
                      value={assignment}
                      options={assignments.map(({ value, label, detail }) => ({ value, label, detail }))}
                      onChange={setAssignment}
                      className="sm:grid-cols-3"
                    />
                    <ul className="grid gap-4 lg:grid-cols-2">
                      {usableGroups.map((group, index) => (
                        <li key={group.key}>
                          <GroupCard
                            group={group}
                            index={index}
                            courts={groupCourts}
                            taken={takenCourts}
                            disabled={false}
                            playMode={playMode}
                            fixedPartners={teamMode === "fixed_partners"}
                            error={(field) =>
                              err(`group_setup.groups.${index}.${field}`) ?? err(`groups.${index}.${field}`)
                            }
                            onChange={(patch) =>
                              setGroups(
                                usableGroups.map((g) => (g.key === group.key ? { ...g, ...patch } : g)),
                              )
                            }
                            onRemove={() => setGroups(usableGroups.filter((g) => g.key !== group.key))}
                          />
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                <Button
                  type="button"
                  variant="secondary"
                  className="self-start"
                  disabled={courtCount === 0 || (groups.length > 0 && takenCourts.size >= courtCount)}
                  onClick={() =>
                    setGroups(
                      groups.length > 0
                        ? [...usableGroups, blankGroup("", [], [])]
                        : courtCount > 1
                          ? [
                              blankGroup("Beginner", ["beginner", "novice"], []),
                              blankGroup("Advanced", ["advanced", "pro"], []),
                            ]
                          : [
                              blankGroup(
                                "",
                                [],
                                groupCourts.map((c) => c.id),
                              ),
                            ],
                    )
                  }
                >
                  <Plus className="size-4" aria-hidden />
                  {groups.length > 0 ? "Add group" : "Split by level"}
                </Button>
                {courtCount === 0 && <p className="text-xs text-line-dim">Choose courts in step 3 first.</p>}
              </section>
            )}
          </StepPanel>
        )}

        {step === 4 && (
          <StepPanel
            {...panel}
            icon={Swords}
            title="Game format"
            description="How players meet each other. Each one can be adjusted in the next step."
          >
            <Choices
              legend="Format"
              name={`${formId}-format`}
              value={format}
              className="sm:grid-cols-2"
              options={(Object.keys(formatLabels) as SessionFormat[]).map((value) => ({
                value,
                ...formatLabels[value],
              }))}
              onChange={pickFormat}
            />
            {(format === "queue" || format === "casual" || format === "playoffs") && (
              <Choices
                legend="Played as"
                name={`${formId}-play-mode`}
                value={playMode}
                options={(Object.keys(playModeLabels) as PlayMode[]).map((value) => ({
                  value,
                  label: playModeLabels[value],
                }))}
                onChange={(mode) => {
                  setPlayMode(mode);
                  if (mode === "singles") setTeamMode("ad_hoc");
                }}
              />
            )}
            {format === "playoffs" && playMode === "doubles" && (
              <Choices
                legend="Partners"
                name={`${formId}-team-mode`}
                value={teamMode}
                options={(Object.keys(teamModeLabels) as TeamMode[]).map((value) => ({
                  value,
                  label: teamModeLabels[value],
                }))}
                onChange={setTeamMode}
              />
            )}
            {matchFormat === "round_robin" && (
              <p className="flex items-start gap-2 text-xs leading-relaxed text-line-dim">
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
                Matches are made as courts free up. To see every round ahead of time, make a schedule on the
                session's Schedule tab once players have registered.
              </p>
            )}
          </StepPanel>
        )}

        {step === 5 && (
          <StepPanel
            {...panel}
            icon={Target}
            title="Scoring and match rules"
            description="Skill groups can have their own score."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Games are played to" error={err("target_score")}>
                {(p) => (
                  <Select
                    {...p}
                    value={targetScore}
                    onChange={(e) => {
                      const target = Number(e.target.value);
                      setTargetScore(target);
                      // A cap only makes sense from the target up.
                      if (Number(scoreCap) < target || Number(scoreCap) > target + 10) setScoreCap("");
                    }}
                  >
                    {[11, 15, 21].map((n) => (
                      <option key={n} value={n}>
                        {n} points
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Win by" error={err("win_by")}>
                {(p) => (
                  <Select {...p} value={winBy} onChange={(e) => setWinBy(Number(e.target.value))}>
                    <option value={2}>2 points</option>
                    <option value={1}>1 point</option>
                  </Select>
                )}
              </Field>
              <Field
                label="Score cap"
                hint="The first side to it wins, whatever the lead. Use the same number as above for sudden death."
                error={err("score_cap")}
              >
                {(p) => (
                  <Select {...p} value={scoreCap} onChange={(e) => setScoreCap(e.target.value)}>
                    <option value="">No cap</option>
                    {Array.from({ length: 11 }, (_, i) => targetScore + i).map((n) => (
                      <option key={n} value={n}>
                        {n} points
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field
                label="Time limit per match (minutes)"
                hint="The scorer sees when time is up and finishes the match with the side in the lead."
                error={err("time_limit_minutes")}
              >
                {(p) => (
                  <Input
                    {...p}
                    type="number"
                    min={5}
                    max={120}
                    placeholder="No limit"
                    value={timeLimit}
                    onChange={(e) => setTimeLimit(e.target.value)}
                  />
                )}
              </Field>
              <Field label="Who makes the matches">
                {(p) => (
                  <Select
                    {...p}
                    value={automationMode}
                    onChange={(e) => setAutomationMode(e.target.value as AutomationMode)}
                  >
                    <option value="full_auto">CourtFlex, on its own</option>
                    <option value="semi_auto">CourtFlex suggests, I confirm</option>
                    <option value="manual">I make every match</option>
                  </Select>
                )}
              </Field>
              <Field label="How players are matched">
                {(p) => (
                  <Select
                    {...p}
                    value={matchFormat}
                    onChange={(e) => setMatchFormat(e.target.value as MatchmakingFormat)}
                  >
                    {(Object.keys(matchFormatLabels) as MatchmakingFormat[]).map((value) => (
                      <option key={value} value={value}>
                        {matchFormatLabels[value]}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Most games in a row">
                {(p) => (
                  <Input
                    {...p}
                    type="number"
                    min={1}
                    placeholder="No limit"
                    max={20}
                    value={maxConsecutiveGames}
                    onChange={(e) => setMaxConsecutiveGames(e.target.value)}
                  />
                )}
              </Field>
              <Field label="Rest between games (minutes)">
                {(p) => (
                  <Input
                    {...p}
                    type="number"
                    min={0}
                    max={120}
                    value={minRestMinutes}
                    onChange={(e) => setMinRestMinutes(e.target.value)}
                  />
                )}
              </Field>
            </div>
            <Toggle
              label="Counts toward rankings"
              detail="The results you record move players' ratings. Can't be changed after the first result."
              checked={isRanked}
              onChange={setIsRanked}
            />
            {isRanked &&
              (existing?.dupr?.available ? (
                <Toggle
                  label="Send results to DUPR"
                  detail="Only matches where every player has a DUPR ID are sent. CourtFlex rankings stay separate."
                  checked={sendToDupr}
                  onChange={setSendToDupr}
                />
              ) : (
                <p className="text-sm text-line-dim">
                  Results count toward CourtFlex rankings only. DUPR isn&apos;t connected yet.
                </p>
              ))}

            <Toggle
              label="Playoffs"
              detail="The best players from the leaderboard move on to a bracket."
              checked={playoffsEnabled}
              onChange={setPlayoffsEnabled}
            />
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

                <Field
                  label="Games per player before playoffs"
                  hint="0 makes the bracket as soon as you start."
                >
                  {(p) => (
                    <Input
                      {...p}
                      type="number"
                      min={0}
                      max={50}
                      value={qualifyingGames}
                      onChange={(e) => setQualifyingGames(e.target.value)}
                    />
                  )}
                </Field>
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
          </StepPanel>
        )}

        {step === 6 && (
          <StepPanel
            {...panel}
            icon={Wallet}
            title="Payments"
            description="Players pay the host directly. CourtFlex doesn't hold the money."
          >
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

            {rulesKnown && (Number(fee) > 0 || (clubHost && Number(memberFee) > 0)) && (
              <Field
                label="Time to pay"
                hint="An unpaid spot goes to the next player when the time is up. A receipt waiting for you keeps the spot."
                error={err("join_rules.payment_hours")}
              >
                {(p) => (
                  <Select
                    {...p}
                    value={joinRules.payment_hours ?? ""}
                    onChange={(e) =>
                      changeRules({ payment_hours: e.target.value ? Number(e.target.value) : null })
                    }
                  >
                    <option value="">No limit</option>
                    {withCurrent([2, 6, 12, 24, 48, 72], joinRules.payment_hours).map((h) => (
                      <option key={h} value={h}>
                        {holdText(h * 60)}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            )}
            {rulesKnown && joinRules.payment_hours !== null && Number(fee) > 0 && (
              <p className="rounded-xl border border-signal-amber/30 bg-signal-amber/6 p-3 text-xs leading-relaxed">
                Players who plan to pay cash at the venue lose their spot too, unless you record their payment
                in time.
              </p>
            )}

            {existing && existing.payment_channels.length > 0 && (
              <p className="text-sm">
                <span className="text-line-dim">Players can pay with </span>
                {existing.payment_channels.map((c) => c.name).join(", ")}.
              </p>
            )}
            <p className="rounded-xl border border-line/10 bg-court-deep/20 p-3 text-xs leading-relaxed text-line-dim">
              {hostType === "venue"
                ? "Players see the venue's own payment methods, instructions and QR codes."
                : "Players see the payment methods, instructions and QR codes you saved on your Payments page. Without any, they can pay in cash."}
            </p>
            <Field
              label="Refund policy (optional)"
              hint="What happens when a player cancels or you call it off."
              error={err("cancellation_policy")}
            >
              {(p) => (
                <Textarea
                  {...p}
                  rows={3}
                  maxLength={1000}
                  value={refundPolicy}
                  onChange={(e) => setRefundPolicy(e.target.value)}
                  placeholder="Full refund up to a day before. No refund after that unless I cancel."
                />
              )}
            </Field>
          </StepPanel>
        )}

        {last && (
          <StepPanel
            {...panel}
            icon={ClipboardCheck}
            title={existing ? "Review and save" : "Review and publish"}
            description="Check everything over. You can still change it after saving."
          >
            {cover && <img src={cover} alt="" className="aspect-[3/1] w-full rounded-2xl object-cover" />}
            {warnings.length > 0 && (
              <section
                aria-label="Good to know"
                className="rounded-2xl border border-signal-amber/50 bg-signal-amber/8 p-4"
              >
                <h3 className="text-sm font-bold">Good to know</h3>
                <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-5 text-sm leading-relaxed">
                  {warnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </section>
            )}
            <div className="grid gap-3 lg:grid-cols-2">
              {review.map((rows, i) => (
                <ReviewBlock
                  key={STEPS[i]}
                  title={STEPS[i]!}
                  rows={rows}
                  problem={problems[i] ?? null}
                  onEdit={() => goTo(i)}
                />
              ))}
            </div>
          </StepPanel>
        )}

        <section className="app-panel p-4" aria-label={last ? "Save session" : "Move between steps"}>
          {(generalError ??
            refusal ??
            (stopped === step ? problems[step] : null) ??
            (last ? missing : null)) && (
            <p
              role="alert"
              className="mb-3 flex items-start gap-2 rounded-xl border border-signal-red/25 bg-signal-red/6 p-3 text-sm text-signal-red"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
              {generalError ?? refusal ?? (stopped === step ? problems[step] : null) ?? missing}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {step > 0 && (
              <Button type="button" onClick={() => goTo(step - 1)}>
                Back
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
            <div className="ml-auto flex flex-wrap justify-end gap-2">
              {last ? (
                <>
                  {(!existing || isDraft) && online && (
                    <Button type="button" disabled={!!missing || pending} onClick={() => submit("draft")}>
                      Save draft
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="primary"
                    loading={pending}
                    disabled={!!missing}
                    onClick={() => submit(existing && !isDraft ? "save" : "publish")}
                  >
                    {existing && !isDraft ? "Save changes" : online ? "Publish" : "Publish (offline)"}
                  </Button>
                </>
              ) : (
                <>
                  {existing && (
                    <Button type="button" onClick={() => goTo(STEPS.length - 1)}>
                      Review
                    </Button>
                  )}
                  <Button type="submit" variant="primary">
                    Next
                  </Button>
                </>
              )}
            </div>
          </div>
          {last && !missing && (
            <p className="mt-2 text-right text-2xs leading-relaxed text-line-dim">
              {!online
                ? "Saved on this device for now. Courts are confirmed when you're back online."
                : existing && !isDraft
                  ? "Players see the changes right away."
                  : "A draft is only seen by the people who run it, and doesn't hold courts."}
            </p>
          )}
        </section>
      </div>

      <aside className="hidden min-w-0 flex-col gap-4 xl:sticky xl:top-6 xl:flex">
        <section className="app-panel overflow-hidden" aria-labelledby="session-preview-h">
          <header className="flex items-center justify-between gap-3 border-b border-line/10 px-4 py-3.5">
            <h2 id="session-preview-h" className="app-eyebrow">
              Session preview
            </h2>
            <span className="rounded-full border border-line/12 bg-court-surface/40 px-2.5 py-1 text-2xs font-semibold text-line-dim">
              {existing ? "Editing" : "New"}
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
                  external
                    ? `${place.courts.length} ${place.courts.length === 1 ? "court" : "courts"}`
                    : courtIds.length > 0
                      ? `${courtIds.length} ${courtIds.length === 1 ? "court" : "courts"}`
                      : "None yet"
                }
              />
              {clubHost && !outsideHost && courtIds.length > 0 && (
                <PreviewRow icon={Clock3} label="Court fee" value={pesos(courtFee)} />
              )}
            </dl>

            <div className="mt-4 rounded-xl border border-line/10 bg-court-deep/20 p-3 text-[0.7rem] leading-relaxed text-line-dim">
              {external
                ? "Players see the address, map and your directions. CourtFlex doesn't reserve the courts for you."
                : asksVenue
                  ? "The venue is asked as soon as you publish. You're told when it answers."
                  : hostType === "community"
                    ? "Some venues approve community sessions before they go public. You'll see the status on the session page."
                    : "Courts are held as soon as you publish, so they can't be booked by anyone else."}
            </div>
          </div>
        </section>
      </aside>
    </form>
  );
}
