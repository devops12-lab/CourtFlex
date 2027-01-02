import type {
  GroupPlayoffConfig,
  MatchmakingFormat,
  PlayMode,
  PlayoffConfig,
  SessionDetail,
  TeamMode,
} from "@courtflex/api";
import { type SessionFormat, formatSettings } from "@courtflex/api";
import { skillLabels } from "./labels";
import { blankGroup, type GroupDraft, LEVELS, type PlayerLevel } from "./SkillGroupCard";

/** What the server needs to run one way of playing. */
export interface PlaySettings {
  play_mode: PlayMode;
  team_mode: TeamMode;
  match_format: MatchmakingFormat;
  max_consecutive_games: number | null;
}

export type PlayStyle =
  "mix" | "fixed" | "winners" | "singles" | "queue" | "casual" | "level" | "winners_vs" | "king" | "random";

const doubles = (
  match_format: MatchmakingFormat,
  max_consecutive_games: number | null = 2,
): PlaySettings => ({
  play_mode: "doubles",
  team_mode: "ad_hoc",
  match_format,
  max_consecutive_games,
});

const from = (format: SessionFormat): PlaySettings => {
  const { playoffs: _playoffs, ...settings } = formatSettings[format];
  // A limit on games in a row would send winners off the court they won.
  return { ...settings, max_consecutive_games: format === "winners" ? null : 2 };
};

export const playStyles: Record<PlayStyle, { label: string; detail: string; settings: PlaySettings }> = {
  mix: { label: "Mix partners", detail: "Doubles. A new partner every game.", settings: from("rotating") },
  fixed: { label: "Fixed partners", detail: "Doubles. Pairs stay together.", settings: from("fixed") },
  winners: {
    label: "Winners stay",
    detail: "Doubles. Winners keep the court, up to 3 wins in a row.",
    settings: from("winners"),
  },
  singles: { label: "Singles", detail: "One against one.", settings: from("singles") },
  queue: {
    label: "Longest wait plays next",
    detail: "Doubles with no set end. The line keeps moving.",
    settings: from("queue"),
  },
  casual: {
    label: "First in, first out",
    detail: "Doubles in the exact order people line up.",
    settings: from("casual"),
  },
  level: {
    label: "Same level together",
    detail: "Doubles. Matches use players of one level.",
    settings: doubles("skill_based"),
  },
  winners_vs: {
    label: "Winners meet winners",
    detail: "Doubles. Winning teams play each other next.",
    settings: doubles("winners_vs_winners", null),
  },
  king: {
    label: "King of the court",
    detail: "Doubles. Winners move up a court, losers move down.",
    settings: doubles("king_of_court", null),
  },
  random: {
    label: "Random",
    detail: "Doubles. Teams are drawn by chance.",
    settings: doubles("random_fair"),
  },
};

export const mainStyles: PlayStyle[] = ["mix", "fixed", "winners", "singles"];

/** Who plays next when partners mix. The first one is the usual. */
export const nextRules: Array<{ value: PlayStyle; label: string; detail: string }> = [
  { value: "mix", label: "Everyone plays everyone", detail: "A new partner every game." },
  { value: "queue", label: "Longest wait", detail: "Whoever has waited longest plays next." },
  { value: "casual", label: "First in, first out", detail: "The exact order people line up." },
  { value: "level", label: "Same level together", detail: "Matches use players of one level." },
  { value: "winners_vs", label: "Winners meet winners", detail: "Winning teams play each other next." },
  { value: "king", label: "King of the court", detail: "Winners move up a court, losers move down." },
  { value: "random", label: "Random", detail: "Teams are drawn by chance." },
];

/** The style that describes saved settings best. */
export function playStyleOf(s: Pick<PlaySettings, "play_mode" | "team_mode" | "match_format">): PlayStyle {
  if (s.play_mode === "singles") return "singles";
  if (s.team_mode === "fixed_partners") return "fixed";
  return (
    (Object.keys(playStyles) as PlayStyle[]).find((key) => {
      const { play_mode, team_mode, match_format } = playStyles[key].settings;
      return play_mode === "doubles" && team_mode === "ad_hoc" && match_format === s.match_format;
    }) ?? "queue"
  );
}

// ── The bracket ─────────────────────────────────────────

/** "off", "all", or how many teams go through. In singles a team is one player. */
export type BracketChoice = "off" | "all" | `${number}`;

export interface BracketPlan {
  size: BracketChoice;
  /** Games first, or everyone who checked in goes straight in. */
  entry: "stats" | "straight";
  /** Games for each player first. Null until the host makes the bracket. */
  games: number | null;
  /** Who makes the teams when partners mix. */
  teams: "auto" | "host";
}

export const noBracket: BracketPlan = { size: "off", entry: "stats", games: 3, teams: "auto" };

const teamSize = (mode: PlayMode) => (mode === "singles" ? 1 : 2);
/** The server counts players and takes at most 64, which is everyone in a skill group. */
const EVERYONE = 64;

export function bracketChoice(
  config: PlayoffConfig | GroupPlayoffConfig | null | undefined,
  mode: PlayMode,
): BracketChoice {
  if (!config?.enabled) return "off";
  const count = config.qualify_count;
  if (("qualify_mode" in config && config.qualify_mode === "all_checked_in") || !count || count >= EVERYONE)
    return "all";
  return `${Math.max(1, Math.floor(count / teamSize(mode)))}`;
}

export function bracketOptions(mode: PlayMode, current: BracketChoice) {
  const label = (n: number) => (mode === "singles" ? `Top ${n} players` : `Top ${n} teams`);
  const usual: BracketChoice[] = ["4", "8"];
  const own = current === "off" || current === "all" || usual.includes(current) ? [] : [current];
  return [
    { value: "off" as BracketChoice, label: "No bracket" },
    ...[...own, ...usual].map((value) => ({ value, label: label(Number(value)) })),
    { value: "all" as BracketChoice, label: "Everyone" },
  ];
}

/** What was saved, as the host's choices. `whole` is the session's own bracket, not a level's. */
export function bracketPlan(
  config: PlayoffConfig | GroupPlayoffConfig | null | undefined,
  games: number | null | undefined,
  mode: PlayMode,
  whole = true,
): BracketPlan {
  if (!config?.enabled) return noBracket;
  // Before hosts could choose, a session without a number of games started its bracket at once.
  const entry = config.entry ?? (whole && !games && config.auto_generate !== false ? "straight" : "stats");
  return {
    size: bracketChoice(config, mode),
    entry,
    games: entry === "straight" ? noBracket.games : (games ?? null),
    // Older sessions waited for the host to press the button, not to pick teams.
    teams: config.auto_generate === false && config.entry ? "host" : "auto",
  };
}

const planned = (
  plan: BracketPlan,
  fixedTeams: boolean,
  saved?: PlayoffConfig | GroupPlayoffConfig | null,
) => ({
  entry: plan.entry,
  auto_generate: fixedTeams || plan.teams === "auto",
  // Without results yet, ratings make the fairest teams.
  pairing_strategy:
    plan.entry === "straight"
      ? ("skill_balanced" as const)
      : saved?.entry === "straight"
        ? ("balanced_seed" as const)
        : (saved?.pairing_strategy ?? ("balanced_seed" as const)),
});

type Played = Pick<PlaySettings, "play_mode" | "team_mode">;
/** Singles and fixed partners have no teams to make. */
const hasFixedTeams = (play: Played) => play.play_mode === "singles" || play.team_mode === "fixed_partners";

/** The session's bracket settings. Whatever else was saved stays. */
export function bracketConfig(plan: BracketPlan, play: Played, saved?: PlayoffConfig | null): PlayoffConfig {
  if (plan.size === "off") return { ...saved, enabled: false };
  const { size } = plan;
  return {
    format: "single_elimination",
    ...saved,
    ...planned(plan, hasFixedTeams(play), saved),
    enabled: true,
    qualify_mode: size === "all" ? "all_checked_in" : "top_n",
    qualify_count: size === "all" ? null : Number(size) * teamSize(play.play_mode),
  };
}

export function groupBracketConfig(
  plan: BracketPlan,
  play: Played,
  name: string,
  saved?: GroupPlayoffConfig | null,
): GroupPlayoffConfig | null {
  if (plan.size === "off") return saved ? { ...saved, enabled: false } : null;
  const { size } = plan;
  return {
    name: `${name} bracket`,
    format: "single_elimination",
    ...saved,
    ...planned(plan, hasFixedTeams(play), saved),
    enabled: true,
    qualify_count: size === "all" ? EVERYONE : Number(size) * teamSize(play.play_mode),
  };
}

/** Games for each player before the bracket. Null without a number. */
export const gamesFirst = (plan: BracketPlan) =>
  plan.size === "off" || plan.entry === "straight" ? null : plan.games;

/** Gives a level this bracket. */
export const withPlan = (group: GroupDraft, plan: BracketPlan, play: Played): GroupDraft => ({
  ...group,
  games_per_player: plan.size === "off" ? group.games_per_player : gamesFirst(plan),
  playoff_config: groupBracketConfig(plan, play, group.name, group.playoff_config),
});

/** Levels that are new to the session get the bracket the others already have. */
export const withBracket = (groups: GroupDraft[], plan: BracketPlan, play: Played): GroupDraft[] =>
  groups.map((g) => (g.id || g.playoff_config ? g : withPlan(g, plan, play)));

// ── Courts by level ─────────────────────────────────────

/** The levels each court is for, by court id. All five also takes players without a level. */
export type CourtLevels = Record<string, PlayerLevel[]>;

/** In the usual order. Every level at once is saved as an empty list. */
const tidy = (levels: PlayerLevel[]): PlayerLevel[] => {
  const list = LEVELS.filter((l) => levels.includes(l));
  return list.length === LEVELS.length ? [] : list;
};
const listed = (items: string[]) => new Intl.ListFormat("en", { type: "conjunction" }).format(items);

/** What a group's levels read as: "Beginner and Novice", or "All levels". */
export const groupLevels = (levels: PlayerLevel[]) =>
  levels.length === 0 ? skillLabels.all : listed(levels.map((l) => skillLabels[l]));

/** Names CourtFlex gave before levels were listed one by one. */
const olderNames = ["Any level", "Beginner", "Advanced", "Intermediate and up"];
const isOurName = (g: GroupDraft) => g.name === groupLevels(tidy(g.levels)) || olderNames.includes(g.name);

/** A fair start: the first courts for beginners, the last for the strongest. */
export function suggestLevels(courtIds: string[]): CourtLevels {
  const order: PlayerLevel[][] =
    courtIds.length < 3
      ? [
          ["beginner", "novice"],
          ["intermediate", "advanced", "pro"],
        ]
      : [["beginner", "novice"], ["intermediate"], ["advanced", "pro"]];
  return Object.fromEntries(
    courtIds.map((id, i) => [id, order[Math.floor((i * order.length) / courtIds.length)]!]),
  );
}

export const levelsOfGroups = (groups: GroupDraft[]): CourtLevels =>
  Object.fromEntries(
    groups.flatMap((g) => g.court_ids.map((id) => [id, g.levels.length === 0 ? [...LEVELS] : g.levels])),
  );

/**
 * Courts with the same levels play as one group. A saved group keeps its name, rules and
 * players: while its courts keep their levels, and when all of them change together.
 */
export function groupsFromLevels(
  courtIds: string[],
  levels: CourtLevels,
  saved: GroupDraft[] = [],
): GroupDraft[] {
  const same = (g: GroupDraft, list: PlayerLevel[]) => tidy(g.levels).join() === list.join();
  const lines = new Map<string, { levels: PlayerLevel[]; court_ids: string[]; old?: GroupDraft }>();
  for (const id of courtIds) {
    if (!levels[id]?.length) continue;
    const list = tidy(levels[id]);
    const old =
      saved.find((g) => g.court_ids.includes(id) && same(g, list)) ?? saved.find((g) => same(g, list));
    const key = old?.key ?? list.join();
    const line = lines.get(key);
    if (line) line.court_ids.push(id);
    else lines.set(key, { levels: list, court_ids: [id], old });
  }

  const used = new Set([...lines.values()].map((line) => line.old?.key));
  const groups = [...lines.values()].map(({ levels: list, court_ids, old }): GroupDraft => {
    if (old) return { ...old, court_ids };
    const before = saved.find((g) => !used.has(g.key) && g.court_ids.some((id) => court_ids.includes(id)));
    if (!before) return blankGroup(groupLevels(list), list, court_ids);
    used.add(before.key);
    if (!isOurName(before)) return { ...before, levels: list, court_ids };
    const config = before.playoff_config;
    return {
      ...before,
      name: groupLevels(list),
      levels: list,
      court_ids,
      playoff_config:
        config?.name === `${before.name} bracket`
          ? { ...config, name: `${groupLevels(list)} bracket` }
          : config,
    };
  });

  // An older "Beginner" group that also takes novices makes room for a real one.
  const isTaken = (g: GroupDraft) =>
    groups.some((o) => o !== g && o.name.toLowerCase() === g.name.toLowerCase());
  return groups.map((g) => (isTaken(g) && isOurName(g) ? { ...g, name: groupLevels(tidy(g.levels)) } : g));
}

/** Levels no court is for. Those players would wait for the host. */
export function levelsLeftOut(groups: Array<Pick<GroupDraft, "levels">>): string[] {
  if (groups.length === 0 || groups.some((g) => g.levels.length === 0)) return [];
  const covered = new Set(groups.flatMap((g) => g.levels));
  return LEVELS.filter((l) => !covered.has(l)).map((l) => skillLabels[l]);
}

/** Levels that more than one group takes. */
export function levelsTwice(groups: Array<Pick<GroupDraft, "levels">>): string[] {
  const takes = (l: PlayerLevel) => groups.filter((g) => g.levels.length === 0 || g.levels.includes(l));
  return LEVELS.filter((l) => takes(l).length > 1).map((l) => skillLabels[l]);
}

// ── How it works ────────────────────────────────────────

export interface GameSummary extends Pick<PlaySettings, "play_mode" | "team_mode" | "match_format"> {
  target_score: number;
  win_by: number;
  score_cap?: number | null;
  time_limit_minutes?: number | null;
  /** Wins in a row before the winners make room. */
  max_wins?: number;
  max_consecutive_games?: number | null;
  by_level?: boolean;
  /** Each group and the courts it plays on. */
  levels?: Array<{ name: string; courts: string[] }>;
  bracket: Omit<BracketPlan, "teams"> & { teams?: BracketPlan["teams"] };
}

/** The session's rules in a few short sentences, for the host and the players alike. */
export function howItWorks(g: GameSummary): string[] {
  const singles = g.play_mode === "singles";
  const fixed = !singles && g.team_mode === "fixed_partners";
  const hasBracket = g.bracket.size !== "off";
  const straight = hasBracket && g.bracket.entry === "straight";
  const games = hasBracket && !straight ? g.bracket.games : null;
  const levels = g.levels ?? [];

  const next: Record<MatchmakingFormat, string> = {
    round_robin: singles
      ? games
        ? "You play someone new every game."
        : "Everyone plays everyone once."
      : fixed
        ? games
          ? "Your pair plays a new pair every game."
          : "Every pair plays every other pair once."
        : "You get a new partner every game.",
    fair_queue: "Whoever has waited longest plays next.",
    fifo: "You play in the order you line up.",
    random_fair: "Matches are drawn by chance.",
    skill_based: "You play with people of your level.",
    winners_stay: `Winners stay on the court, up to ${g.max_wins ?? 3} wins in a row.`,
    winners_vs_winners: "Winners play winners next.",
    king_of_court: "Winners move up a court. Losers move down.",
  };
  const each = g.by_level ? " of each level" : "";
  const top = Number(g.bracket.size);
  const advance = !hasBracket
    ? null
    : straight
      ? g.bracket.size === "all"
        ? "There are no games first. Everyone who checked in goes straight into the bracket."
        : `There are no games first. The top ${singles ? top : top * 2} players${each} by rating go straight into the bracket.`
      : g.bracket.size === "all"
        ? "Everyone plays a knockout at the end."
        : singles
          ? `The top ${top} players${each} play a knockout at the end.`
          : fixed
            ? `The top ${top} pairs${each} play a knockout at the end.`
            : `The top ${top * 2} players${each} team up for a knockout at the end.`;

  return [
    `${singles ? "Singles" : "Doubles"} to ${g.target_score}, win by ${g.win_by}.`,
    g.score_cap ? `The first to ${g.score_cap} wins, whatever the gap.` : null,
    fixed ? "You keep the same partner." : null,
    straight ? null : next[g.match_format],
    g.time_limit_minutes ? `Games stop after ${g.time_limit_minutes} minutes.` : null,
    g.max_consecutive_games && !straight
      ? `Nobody plays more than ${g.max_consecutive_games} games in a row.`
      : null,
    ...levels.map(({ name, courts }) => {
      const who = name === skillLabels.all ? "Players of every level" : `${name} players`;
      return `${who} ${hasBracket ? "have their own bracket" : "play"} on ${listed(courts)}.`;
    }),
    g.by_level && levels.length === 0
      ? `Courts are split by level, so each ${singles ? "player" : "pair"} plays on their own level's courts.`
      : null,
    games ? `Everyone plays ${games === 1 ? "1 game" : `${games} games`} first.` : null,
    advance,
    hasBracket && !singles && !fixed && g.bracket.teams === "host"
      ? "The host picks the bracket teams."
      : null,
  ].filter((line): line is string => line !== null);
}

/** The same for a saved session. Null from an older server. */
export function sessionHowItWorks(s: SessionDetail): string[] | null {
  if (!s.game) return null;
  const play_mode = s.play_mode ?? "doubles";
  const saved = s.game.bracket;
  return howItWorks({
    ...s.game,
    play_mode,
    team_mode: s.team_mode ?? "ad_hoc",
    bracket: saved
      ? {
          size: bracketChoice({ enabled: true, qualify_count: saved.players }, play_mode),
          entry: saved.straight ? "straight" : "stats",
          games: saved.games ?? null,
        }
      : noBracket,
  });
}
