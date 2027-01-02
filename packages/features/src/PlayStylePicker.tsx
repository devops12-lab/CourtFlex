import { useId, useState } from "react";
import type { PlayMode } from "@courtflex/api";
import { cn, Field, Select } from "@courtflex/ui";
import { skillLabels } from "./labels";
import { Choices } from "./SessionFormParts";
import {
  type BracketPlan,
  bracketOptions,
  type CourtLevels,
  groupLevels,
  groupsFromLevels,
  levelsLeftOut,
  levelsTwice,
  mainStyles,
  nextRules,
  type PlayStyle,
  playStyles,
} from "./play-styles";
import { type GroupDraft, LEVELS, type PlayerLevel } from "./SkillGroupCard";

const listed = (items: string[], type: "conjunction" | "disjunction" = "conjunction") =>
  new Intl.ListFormat("en", { type }).format(items);

/** How to play, then who plays next. Everything is on the page, also what doesn't apply. */
export function PlayStylePicker({
  value,
  onChange,
  rotatingOnly,
  locked,
}: {
  value: PlayStyle;
  onChange: (style: PlayStyle) => void;
  /** Once matches started, only styles with doubles and changing partners can follow each other. */
  rotatingOnly?: boolean;
  /** Why nothing here can change now. */
  locked?: string;
}) {
  const main = mainStyles.includes(value) ? value : "mix";
  const canRotate = (style: PlayStyle) =>
    playStyles[style].settings.team_mode === "ad_hoc" && playStyles[style].settings.play_mode === "doubles";
  const fixedRule: Partial<Record<PlayStyle, string>> = {
    fixed: "With fixed partners, every pair plays every other pair.",
    winners: "The winners stay, and the next in line come on.",
    singles: "In singles, everyone plays everyone.",
  };
  return (
    <>
      <Choices
        legend="How do you want to play?"
        name={useId()}
        value={main}
        options={mainStyles.map((style) => ({
          value: style,
          label: playStyles[style].label,
          detail: playStyles[style].detail,
          disabled: rotatingOnly && !canRotate(style),
        }))}
        // Tapping "Mix partners" again keeps who plays next.
        onChange={(style) => onChange(style === main ? value : style)}
        className="sm:grid-cols-2"
        disabled={!!locked}
        note={
          locked ??
          (rotatingOnly
            ? "Matches have started, so you can't switch to fixed partners or singles."
            : value === "fixed"
              ? "You pick every pair on the session's Pairs tab, before play starts."
              : undefined)
        }
      />
      <Choices
        legend="Who plays next?"
        name={useId()}
        value={main === "mix" ? value : ""}
        options={nextRules}
        onChange={(style) => style && onChange(style)}
        className="sm:grid-cols-2"
        disabled={!!locked || main !== "mix"}
        note={locked ?? fixedRule[main]}
      />
    </>
  );
}

/** Whether the session ends in a bracket, how players get in, and who makes its teams. */
export function BracketPicker({
  mode,
  fixedPartners,
  value,
  onChange,
  byLevel,
  /** A session saved without a number of games keeps that choice. */
  canWait,
  locked,
}: {
  mode: PlayMode;
  fixedPartners: boolean;
  value: BracketPlan;
  onChange: (plan: BracketPlan) => void;
  byLevel: boolean;
  canWait?: boolean;
  locked?: string;
}) {
  const off = value.size === "off";
  const straight = value.entry === "straight";
  const none = off ? "Choose a bracket first." : undefined;
  // Straight to playoffs takes everyone. Going back to stats brings the number back.
  const [sized, setSized] = useState(value.size);
  const set = (patch: Partial<BracketPlan>) => onChange({ ...value, ...patch });
  const games = [...new Set([1, 2, 3, 4, 5, 6, 8, 10, ...(value.games ? [value.games] : [])])].sort(
    (a, b) => a - b,
  );
  return (
    <>
      <Choices
        legend="Finish with a bracket?"
        name={useId()}
        value={value.size}
        options={bracketOptions(mode, value.size).map((o) => ({
          ...o,
          disabled: straight && !off && o.value !== "off" && o.value !== "all" && o.value !== value.size,
        }))}
        onChange={(size) => set({ size, ...(size === "off" ? { entry: "stats" as const } : {}) })}
        className="grid-cols-2 sm:grid-cols-4"
        disabled={!!locked}
        note={
          locked ??
          (off
            ? undefined
            : straight
              ? value.size === "all"
                ? "Everyone who checked in is in it."
                : "The best by rating are in it, without games first."
              : byLevel
                ? "Each level gets its own bracket, on its own courts, with its own champion."
                : undefined)
        }
      />
      <Choices
        legend="How do players get into the bracket?"
        name={useId()}
        value={value.entry}
        options={[
          { value: "stats", label: "By stats", detail: "Games come first. The best results go through." },
          {
            value: "straight",
            label: "Straight to playoffs",
            detail: "No games first. The bracket starts with the session.",
          },
        ]}
        onChange={(entry) => {
          if (entry === "straight") setSized(value.size);
          set({
            entry,
            size: entry === "straight" ? "all" : straight && sized !== "off" ? sized : value.size,
          });
        }}
        className="sm:grid-cols-2"
        disabled={!!locked || off}
        note={locked ?? none}
      />
      <Field
        label="Games for each player first"
        hint={
          locked ??
          none ??
          (straight
            ? "Straight to playoffs has no games first."
            : value.games
              ? "Then the bracket is made. You can also make it earlier."
              : "Games go on until you make the bracket.")
        }
      >
        {(p) => (
          <Select
            {...p}
            disabled={!!locked || off || straight}
            value={value.games ?? ""}
            onChange={(e) => set({ games: e.target.value ? Number(e.target.value) : null })}
          >
            {(canWait || value.games === null) && <option value="">Until I make the bracket</option>}
            {games.map((n) => (
              <option key={n} value={n}>
                {n === 1 ? "1 game" : `${n} games`}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Choices
        legend="Who makes the bracket teams?"
        name={useId()}
        value={mode === "singles" || fixedPartners ? "" : value.teams}
        options={[
          {
            value: "auto",
            label: "Automatic",
            detail: "The best player teams up with the lowest. The bracket starts by itself.",
          },
          {
            value: "host",
            label: "I pick the teams",
            detail: "The first 2 players you tap are Team 1, the next 2 are Team 2, and so on.",
          },
        ]}
        onChange={(teams) => teams && set({ teams })}
        className="sm:grid-cols-2"
        disabled={!!locked || off || mode === "singles" || fixedPartners}
        note={
          locked ??
          none ??
          (mode === "singles"
            ? "Singles has no teams. The best players go through by themselves."
            : fixedPartners
              ? "Your pairs stay together. The bracket starts by itself once everyone has a partner."
              : undefined)
        }
      />
    </>
  );
}

/** The levels of each court. Tap as many as you like; courts with the same levels share players. */
export function CourtSplit({
  courts,
  value,
  onChange,
  saved = [],
  disabled,
}: {
  courts: Array<{ id: string; name: string }>;
  value: CourtLevels;
  onChange: (levels: CourtLevels) => void;
  saved?: GroupDraft[];
  disabled?: boolean;
}) {
  const groups = groupsFromLevels(
    courts.map((c) => c.id),
    value,
    saved,
  );
  const left = levelsLeftOut(groups);
  const twice = levelsTwice(groups);
  const shared = groups.filter((g) => g.court_ids.length > 1);
  const nameOf = (id: string) => courts.find((c) => c.id === id)?.name ?? "Court";
  const flip = (id: string, level: PlayerLevel) => {
    const now = value[id] ?? [];
    onChange({ ...value, [id]: now.includes(level) ? now.filter((l) => l !== level) : [...now, level] });
  };
  return (
    <div data-guide="Levels on each court" className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {courts.map((court) => {
          const group = groups.find((g) => g.court_ids.includes(court.id));
          return (
            <li key={court.id}>
              <fieldset disabled={disabled} className="min-w-0 rounded-xl border border-line/12 p-3">
                <legend className="px-1 text-sm font-semibold">{court.name}</legend>
                <div className="flex flex-wrap gap-2">
                  {LEVELS.map((level) => {
                    const on = !!value[court.id]?.includes(level);
                    return (
                      <label
                        key={level}
                        className={cn(
                          "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition-colors has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ball",
                          on
                            ? "border-ball/55 bg-ball/8 text-accent"
                            : "border-line/12 text-line-dim hover:border-line/28 hover:text-line",
                        )}
                      >
                        <input
                          type="checkbox"
                          className="size-4 shrink-0 accent-ball"
                          checked={on}
                          onChange={() => flip(court.id, level)}
                        />
                        {skillLabels[level]}
                      </label>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs text-line-dim">
                  {group
                    ? group.name === groupLevels(group.levels)
                      ? `For ${group.name === skillLabels.all ? "every level" : group.name}.`
                      : `${group.name}: ${groupLevels(group.levels)}.`
                    : "No level yet, so no matches start here by themselves."}
                </p>
              </fieldset>
            </li>
          );
        })}
      </ul>
      <ul className="flex list-disc flex-col gap-1 pl-5 text-xs leading-relaxed text-line-dim">
        <li>
          Players go to the court for their level when they register. Anyone without a level waits for you.
        </li>
        {shared.map((g) => (
          <li key={g.key}>{listed(g.court_ids.map(nameOf))} have the same levels, so they share players.</li>
        ))}
        {twice.length > 0 && (
          <li>
            {listed(twice)} players can go to more than one court. They get the closest match, then the one
            with more room.
          </li>
        )}
      </ul>
      {left.length > 0 && (
        <p role="status" className="rounded-xl border border-signal-amber/45 bg-signal-amber/8 p-3 text-sm">
          {listed(left)} players have no court. They wait until you place them.
        </p>
      )}
    </div>
  );
}

/** The rules, written from the host's answers. */
export function HowItWorks({ lines }: { lines: string[] }) {
  return (
    <section
      aria-label="How it works"
      data-guide="How it works"
      className="rounded-2xl border border-line/10 bg-court-deep/20 p-4"
    >
      <h3 className="text-sm font-bold">How it works</h3>
      <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm leading-relaxed">
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  );
}
