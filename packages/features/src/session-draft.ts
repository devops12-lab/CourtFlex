import type {
  EventVisibility,
  FirstGroupsInput,
  HostType,
  ISODateTime,
  JoinRules,
  OpenPlaySession,
  SessionDetail,
  SessionInput,
  SkillLevel,
  VenueMode,
} from "@courtflex/api";
import { shiftDate, todayIn } from "@courtflex/api";
import type { CourtChoice } from "./CourtFinder";
import {
  eventAddressMissing,
  eventCourtsMissing,
  type EventPlaceDraft,
  eventPlaceDraft,
  eventPlaceInput,
} from "./EventPlaceFields";
import {
  bracketConfig,
  type BracketPlan,
  bracketPlan,
  type CourtLevels,
  gamesFirst,
  groupsFromLevels,
  howItWorks,
  levelsOfGroups,
  noBracket,
  type PlaySettings,
  type PlayStyle,
  playStyleOf,
  playStyles,
  withPlan,
} from "./play-styles";
import type { GroupDraft } from "./SkillGroupCard";
import { isPastQualifying, draftsOf } from "./SkillGroupsPanel";
import { defaultJoinRules, localDate, minutesOf, TZ } from "./session-times";

export interface HostOption {
  type: HostType;
  id: string;
  name: string;
}

export const STEPS = ["When", "Where", "Play", "Details"];
export const LAST = STEPS.length - 1;
const PLAYERS_PER_COURT = 6;

/** Every answer on the form. */
export interface SessionDraft {
  date: string;
  /** Minutes past midnight, and how long. */
  from: number;
  length: number;
  repeatEvery: number;
  repeatCount: number;
  host: string;
  placeMode: VenueMode;
  place: EventPlaceDraft;
  choice: CourtChoice | null;
  style: PlayStyle;
  target: number;
  winBy: number;
  split: boolean;
  levels: CourtLevels;
  bracket: BracketPlan;
  /** Null follows the day and time, and the number of courts, until the host types their own. */
  title: string | null;
  capacity: string | null;
  description: string;
  rules: string;
  minPlayers: string;
  level: SkillLevel;
  /** Hours before the start. Null is an hour, or the start itself when it's sooner than that. */
  closes: number | null;
  join: JoinRules;
  access: EventVisibility;
  membersOnly: boolean;
  fee: string;
  memberFee: string;
  refunds: string;
  ranked: boolean;
  dupr: boolean;
}

export const newDraft = (hosts: HostOption[]): SessionDraft => ({
  date: shiftDate(todayIn(TZ), 1),
  from: 18 * 60,
  length: 120,
  repeatEvery: 0,
  repeatCount: 4,
  host: hosts[0] ? `${hosts[0].type}:${hosts[0].id}` : "",
  placeMode: "registered",
  place: eventPlaceDraft(),
  choice: null,
  style: "mix",
  target: 11,
  winBy: 2,
  split: false,
  levels: {},
  bracket: noBracket,
  title: null,
  capacity: null,
  description: "",
  rules: "",
  minPlayers: "",
  level: "all",
  closes: null,
  join: defaultJoinRules,
  access: "public",
  membersOnly: false,
  fee: "0",
  memberFee: "0",
  refunds: "",
  ranked: false,
  dupr: false,
});

/** The parts of a saved session its answers build on. */
export interface SavedBase {
  session: SessionDetail;
  draft: SessionDraft;
  groups: GroupDraft[];
  play: PlaySettings;
}

const hour = 3_600_000;

export function savedBase(session: SessionDetail): SavedBase {
  const setup = session.setup;
  const play: PlaySettings = {
    play_mode: session.play_mode ?? "doubles",
    team_mode: session.team_mode ?? "ad_hoc",
    match_format: setup?.match_format ?? session.game?.match_format ?? "fair_queue",
    max_consecutive_games: setup?.max_consecutive_games ?? null,
  };
  const groups = session.skill_groups ? draftsOf(session.skill_groups) : [];
  const withOne = groups.find((g) => g.playoff_config?.enabled);
  return {
    session,
    groups,
    play,
    draft: {
      ...newDraft([]),
      date: localDate(session.starts_at),
      from: minutesOf(session.starts_at),
      length: Math.round((Date.parse(session.ends_at) - Date.parse(session.starts_at)) / 60_000),
      host: `${session.organizer.type}:${session.organizer.id}`,
      placeMode: session.venue.external ? "external" : "registered",
      place: eventPlaceDraft(session),
      choice: session.venue.external
        ? null
        : {
            venueId: session.venue.id,
            venueName: session.venue.name,
            courts: session.courts.map((c) => ({ id: c.id, name: c.name, needs_approval: false })),
          },
      style: playStyleOf(play),
      target: setup?.target_score ?? 11,
      winBy: setup?.win_by ?? 2,
      split: groups.length > 0,
      levels: levelsOfGroups(groups),
      bracket:
        groups.length > 0
          ? bracketPlan(withOne?.playoff_config, withOne?.games_per_player, play.play_mode, false)
          : bracketPlan(setup?.playoff_config, setup?.max_qualifying_games, play.play_mode),
      title: session.title,
      capacity: String(session.capacity),
      description: session.description ?? "",
      rules: session.rules ?? "",
      minPlayers: session.min_participants ? String(session.min_participants) : "",
      level: session.skill_level,
      closes: (Date.parse(session.starts_at) - Date.parse(session.registration_deadline)) / hour,
      join: session.join_rules ?? defaultJoinRules,
      access: session.access ?? "public",
      membersOnly: session.members_only,
      fee: String(Number(session.fee)),
      memberFee: String(Number(session.member_fee)),
      refunds: session.cancellation_policy ?? "",
      ranked: session.is_ranked ?? false,
      dupr: session.dupr?.enabled ?? false,
    },
  };
}

const partOfDay = (minutes: number) => (minutes < 720 ? "morning" : minutes < 1020 ? "afternoon" : "evening");
const weekday = (date: string) =>
  new Intl.DateTimeFormat("en-PH", { weekday: "long", timeZone: TZ }).format(
    new Date(`${date}T12:00:00+08:00`),
  );
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const isMoney = (value: string) => /^\d*(\.\d{1,2})?$/.test(value.trim());
const money = (value: string) => value.trim() || "0";

/** Everything worked out from the answers. The form shows it and sends it. */
export function readDraft(d: SessionDraft, base: SavedBase | null) {
  const [hostType, hostId] = d.host.split(":") as [HostType, string];
  const isClub = hostType === "community";
  const external = d.placeMode === "external";
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(d.date);
  const at = (minutes: number): ISODateTime =>
    new Date(Date.parse(`${d.date}T00:00:00+08:00`) + minutes * 60_000).toISOString();
  const startsAt = validDate ? at(d.from) : "";
  const endsAt = validDate ? at(d.from + d.length) : "";
  const courts = external
    ? d.place.courts.map((c, i) => ({ id: c.id ?? c.key, name: c.name.trim() || `Court ${i + 1}` }))
    : (d.choice?.courts ?? []).map(({ id, name }) => ({ id, name }));
  const courtIds = courts.map((c) => c.id);

  // Settings the form doesn't ask about stay as they were saved.
  const play = base && d.style === base.draft.style ? base.play : playStyles[d.style].settings;
  const setup = base?.session.setup;
  const cap = setup?.score_cap ?? null;
  const split = d.split && (courts.length > 1 || !!base?.groups.length);
  const newPlan = !base || !same(d.bracket, base.draft.bracket) || !same(play, base.play);
  const groups = split
    ? groupsFromLevels(courtIds, d.levels, base?.groups).map((g) =>
        newPlan || !g.id ? withPlan(g, d.bracket, play) : g,
      )
    : [];
  const wasSplit = !!base?.groups.length;
  const games = split ? null : gamesFirst(d.bracket);
  // Levels have brackets of their own. The session's comes back when the split is taken off.
  const keepsWhole = !!base && split === wasSplit && (split || !newPlan);
  const whole = keepsWhole
    ? {
        playoff_config: setup?.playoff_config ?? null,
        min_qualifying_games: setup?.min_qualifying_games ?? null,
        max_qualifying_games: setup?.max_qualifying_games ?? null,
      }
    : {
        playoff_config: bracketConfig(split ? noBracket : d.bracket, play, setup?.playoff_config),
        min_qualifying_games: games,
        max_qualifying_games: games,
      };

  const title = d.title ?? (validDate ? `${weekday(d.date)} ${partOfDay(d.from)} open play` : "Open play");
  const capacity = d.capacity ?? String(Math.max(courts.length, 1) * PLAYERS_PER_COURT);
  const start = Date.parse(startsAt);
  const closesAt = !validDate
    ? ""
    : d.closes === null
      ? new Date(start - hour > Date.now() ? start - hour : start).toISOString()
      : new Date(start - d.closes * hour).toISOString();

  const input: SessionInput = {
    organizer_type: hostType,
    organizer_id: hostId,
    ...(external
      ? eventPlaceInput(d.place)
      : { venue_mode: "registered" as const, venue_id: d.choice?.venueId ?? "", court_ids: courtIds }),
    title: title.trim(),
    description: d.description.trim(),
    rules: d.rules.trim(),
    cancellation_policy: d.refunds.trim(),
    session_type: base?.session.session_type ?? "open_play",
    skill_level: d.level,
    starts_at: startsAt,
    ends_at: endsAt,
    registration_deadline: closesAt,
    capacity: Number(capacity),
    min_participants: d.minPlayers.trim() ? Number(d.minPlayers) : null,
    fee: money(d.fee),
    // Only clubs have members. Everyone else pays the same.
    member_fee: isClub ? money(d.memberFee) : money(d.fee),
    members_only: isClub && d.membersOnly,
    visibility: d.access,
    is_ranked: d.ranked,
    dupr_enabled: d.ranked && d.dupr,
    join_rules: d.join,
    ...play,
    automation_mode: setup?.automation_mode ?? "full_auto",
    target_score: d.target,
    win_by: d.winBy,
    score_cap: cap !== null && cap >= d.target ? cap : null,
    time_limit_minutes: setup?.time_limit_minutes ?? null,
    ...whole,
  };

  const lines = howItWorks({
    ...play,
    target_score: d.target,
    win_by: d.winBy,
    score_cap: input.score_cap,
    time_limit_minutes: input.time_limit_minutes,
    max_wins: base?.session.game?.max_wins,
    by_level: groups.length > 0,
    levels: groups.map((g) => ({
      name: g.name,
      courts: courts.filter((c) => g.court_ids.includes(c.id)).map((c) => c.name),
    })),
    bracket: d.bracket,
  });

  return {
    hostType,
    isClub,
    external,
    validDate,
    startsAt,
    endsAt,
    courts,
    courtIds,
    play,
    split,
    groups,
    title,
    capacity,
    input,
    lines,
  };
}

export type ReadDraft = ReturnType<typeof readDraft>;

/** What each step still needs, in the order of the steps. */
export function problemsOf(
  d: SessionDraft,
  read: ReadDraft,
  base: SavedBase | null,
  { openedAt, taken, online }: { openedAt: number; taken: string[]; online: boolean },
): Array<string | null> {
  const { startsAt, courts, isClub } = read;
  const moved = !base || startsAt !== new Date(base.session.starts_at).toISOString();
  const count = Number(read.capacity);
  const fewest = Number(d.minPlayers);
  const bare = read.split
    ? courts.filter((c) => !d.levels[c.id]?.length && !isSavedUnused(base, c.id)).map((c) => c.name)
    : [];
  const closing = Date.parse(read.input.registration_deadline);
  return [
    !read.validDate
      ? "Choose a date."
      : moved && Date.parse(startsAt) <= openedAt
        ? "That time has already passed. Choose a later one."
        : null,
    read.external
      ? !online
        ? "Connect to the internet to save a session somewhere that isn't on CourtFlex."
        : (eventAddressMissing(d.place) ?? eventCourtsMissing(d.place))
      : !d.choice
        ? "Pick at least one court."
        : taken.length > 0
          ? `${taken.join(", ")} ${taken.length === 1 ? "isn't" : "aren't"} free then. Take ${taken.length === 1 ? "it" : "them"} out or pick another time.`
          : null,
    bare.length > 0
      ? `Choose at least one level for ${bare.join(", ")}, or turn the split off.`
      : read.split && read.groups.length < 2 && !base?.groups.length
        ? "Every court has the same levels. Change one, or turn the split off."
        : null,
    !d.host
      ? "Choose who you're hosting as."
      : !read.title.trim()
        ? "Give your session a name."
        : !Number.isInteger(count) || count < 4 || count > 200
          ? "Choose between 4 and 200 players."
          : d.minPlayers.trim() && (!Number.isInteger(fewest) || fewest < 2 || fewest > count)
            ? "The fewest players has to be between 2 and the number of spots."
            : d.closes !== null && (!base || moved || d.closes !== base.draft.closes) && closing <= openedAt
              ? "Sign-ups would already be closed. Choose a later closing time."
              : !isMoney(d.fee) || (isClub && !isMoney(d.memberFee))
                ? "Enter the fee in pesos, or 0 for free."
                : isClub && Number(d.memberFee) > Number(d.fee)
                  ? "Members can't pay more than everyone else."
                  : null,
  ];
}

/** A court a saved split left without a level. The host may keep it that way. */
const isSavedUnused = (base: SavedBase | null, id: string) =>
  !!base?.groups.length &&
  base.session.courts.some((c) => c.id === id) &&
  !base.groups.some((g) => g.court_ids.includes(id));

/** Fields that only make sense together. */
const together: Array<Array<keyof SessionInput>> = [
  ["starts_at", "ends_at"],
  ["fee", "member_fee"],
  ["venue_mode", "external_venue", "external_courts"],
];

/** Only what the host changed, so everything else keeps its saved value. */
export function changedInput(now: SessionInput, before: SessionInput): Partial<SessionInput> {
  const keys = new Set(
    (Object.keys(now) as Array<keyof SessionInput>).filter((k) => !same(now[k], before[k])),
  );
  for (const set of together)
    if (set.some((k) => keys.has(k))) set.filter((k) => now[k] !== undefined).forEach((k) => keys.add(k));
  if (now.venue_mode !== before.venue_mode && now.venue_mode === "registered")
    keys.add("venue_id").add("court_ids");
  return Object.fromEntries([...keys].map((k) => [k, now[k]]));
}

export const sameGroups = (a: GroupDraft[], b: GroupDraft[]) => {
  const plain = (list: GroupDraft[]) =>
    list
      .map(({ key: _key, ...g }) => ({ ...g, court_ids: [...g.court_ids].sort() }))
      .sort((x, y) => String(x.id ?? x.name).localeCompare(String(y.id ?? y.name)));
  return same(plain(a), plain(b));
};

/** The groups of a new session. Courts go by their place in the list. */
export const firstGroups = (groups: GroupDraft[], courtIds: string[]): FirstGroupsInput | null =>
  groups.length === 0
    ? null
    : {
        assignment: "automatic",
        allow_mixed: false,
        groups: groups.map(({ key: _key, id: _id, court_ids, ...group }) => ({
          ...group,
          courts: court_ids.map((id) => courtIds.indexOf(id)),
        })),
      };

/** Courts added at a place outside CourtFlex get their ids when the session is saved. */
export function withSavedCourts(
  groups: GroupDraft[],
  courts: Array<{ id: string; name: string }>,
  saved: OpenPlaySession,
): GroupDraft[] {
  const known = new Set(saved.courts.map((c) => c.id));
  const idOf = (id: string) => {
    if (known.has(id)) return id;
    const name = courts.find((c) => c.id === id)?.name;
    return saved.courts.find((c) => c.name === name)?.id ?? id;
  };
  return groups.map((g) => ({ ...g, court_ids: g.court_ids.map(idOf) }));
}

export interface Locks {
  /** Why the way to play, the split and the bracket can't change. */
  play?: string;
  split?: string;
  bracket?: string;
  /** Matches run: doubles with changing partners stays that way. */
  rotatingOnly: boolean;
}

export function locksOf(base: SavedBase | null, stage?: string): Locks {
  if (!base) return { rotatingOnly: false };
  const { session, play } = base;
  // An older server doesn't say what's saved.
  const unknown = session.setup ? undefined : "This can't be changed right now. Refresh and try again.";
  const live = session.status === "live";
  const made =
    live &&
    (isPastQualifying(stage) ||
      !!session.skill_groups?.groups.some((g) => isPastQualifying(g.competition_stage)))
      ? "The bracket has been made, so this can't change."
      : undefined;
  const settled = unknown ?? made;
  return {
    play:
      settled ??
      (live && (play.play_mode === "singles" || play.team_mode === "fixed_partners")
        ? "Matches have started, so this can't change."
        : undefined),
    split: settled,
    bracket: settled,
    rotatingOnly: live,
  };
}

/** The step a field the server refused is on. */
export const stepOf = (field: string) => {
  const root = field.split(".")[0]!;
  if (["starts_at", "ends_at"].includes(root)) return 0;
  if (["court_ids", "venue_id", "venue_mode", "external_venue", "external_courts"].includes(root)) return 1;
  if (
    [
      ...["play_mode", "team_mode", "match_format", "playoff_config", "group_setup", "groups"],
      ...["target_score", "win_by", "score_cap", "time_limit_minutes", "assignment", "allow_mixed"],
      ...["min_qualifying_games", "max_qualifying_games", "max_consecutive_games", "automation_mode"],
    ].includes(root)
  )
    return 2;
  return LAST;
};
