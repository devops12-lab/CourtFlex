import type { ReactNode } from "react";
import { Check, GitFork, Layers, Plus, Repeat, Split, Swords, Trash2 } from "lucide-react";
import type {
  DivisionGenderRule,
  DivisionInput,
  DivisionLevel,
  MatchFormat,
  TournamentDivision,
  TournamentFormat,
} from "@courtflex/api";
import { divisionGenderLabels, formatHasPools, formatIsDouble, tournamentFormatLabels } from "@courtflex/api";
import { Button, cn, Field, Input, Segmented, Select } from "@courtflex/ui";
import { Money, Toggle } from "./SessionFormParts";
import { skillLabels } from "./labels";

export const MAX_DIVISIONS = 12;
export const DIVISION_LEVELS: DivisionLevel[] = ["beginner", "novice", "intermediate", "advanced", "pro"];

export interface GameDraft {
  target: 11 | 15 | 21;
  best_of: 1 | 3;
  scoring: "side_out" | "rally";
  cap: string;
  limit: string;
}

/** A division while it's being edited. `key` keeps its card in place. */
export interface DivisionDraft {
  key: string;
  id?: string;
  name: string;
  match_type: "singles" | "doubles";
  gender_rule: DivisionGenderRule;
  levels: DivisionLevel[];
  min_rating: string;
  max_rating: string;
  format: TournamentFormat;
  pools: string;
  capacity: string;
  fee: string;
  /** Null to use the tournament's scoring rules. */
  game: GameDraft | null;
  reset: boolean;
  /** Entries already in it. */
  entries: number;
}

export const gameDraft = (game?: MatchFormat): GameDraft => ({
  target: game?.target ?? 11,
  best_of: game?.best_of ?? 1,
  scoring: game?.scoring ?? "side_out",
  cap: game?.cap ? String(game.cap) : "",
  limit: game?.time_limit_minutes ? String(game.time_limit_minutes) : "",
});

export const gameInput = (draft: GameDraft): MatchFormat => ({
  target: draft.target,
  win_by: 2,
  best_of: draft.best_of,
  scoring: draft.scoring,
  ...(draft.cap ? { cap: Number(draft.cap) } : {}),
  ...(draft.limit ? { time_limit_minutes: Number(draft.limit) } : {}),
});

export const gameSummary = (draft: GameDraft) =>
  [
    `To ${draft.target}, win by 2`,
    draft.best_of === 3 ? "best of 3" : "one game",
    draft.scoring === "rally" ? "rally" : "side-out",
    draft.cap && `cap ${draft.cap}`,
    draft.limit && `${draft.limit} min limit`,
  ]
    .filter(Boolean)
    .join(", ");

let draftKey = 0;

export function divisionDraft(from?: Partial<DivisionDraft>): DivisionDraft {
  return {
    name: "",
    match_type: "doubles",
    gender_rule: "open",
    levels: [],
    min_rating: "",
    max_rating: "",
    format: "single_elimination",
    pools: "2",
    capacity: "8",
    fee: "0",
    game: null,
    reset: true,
    entries: 0,
    ...from,
    key: `division-${++draftKey}`,
  };
}

/** A saved division to edit. Rules that match the tournament's count as its own. */
export const divisionDraftOf = (d: TournamentDivision, game: MatchFormat): DivisionDraft =>
  divisionDraft({
    id: d.id,
    name: d.name,
    match_type: d.match_type,
    gender_rule: d.gender_rule,
    levels: d.levels ?? [],
    min_rating: d.min_rating === null ? "" : String(d.min_rating),
    max_rating: d.max_rating === null ? "" : String(d.max_rating),
    format: d.format,
    pools: String(d.pools ?? 2),
    capacity: String(d.capacity),
    fee: d.entry_fee,
    game: gameSummary(gameDraft(d.game)) === gameSummary(gameDraft(game)) ? null : gameDraft(d.game),
    reset: d.grand_final_reset,
    entries: d.entries_count,
  });

export function divisionInput(d: DivisionDraft): DivisionInput {
  const rating = (value: string) => (value.trim() ? Number(value) : null);
  return {
    ...(d.id ? { id: Number(d.id) } : {}),
    name: d.name.trim(),
    match_type: d.match_type,
    gender_rule: d.gender_rule,
    levels: d.levels.length > 0 ? d.levels : null,
    min_rating: rating(d.min_rating),
    max_rating: rating(d.max_rating),
    format: d.format,
    pools: formatHasPools(d.format) ? Number(d.pools) : null,
    capacity: Number(d.capacity),
    entry_fee: d.fee.trim() || "0",
    game: d.game ? gameInput(d.game) : null,
    grand_final_reset: d.reset,
  };
}

const isPeso = (value: string) => /^\d*(\.\d{1,2})?$/.test(value.trim()) && Number(value || 0) <= 5000;

/** What a field needs, or null. Shared by single draws and divisions. */
export const capacityProblem = (capacity: string) =>
  Number(capacity) >= 4 && Number(capacity) <= 32 ? null : "Choose 4 to 32 entries.";
export const feeProblem = (fee: string) => (isPeso(fee) ? null : "Enter ₱0 to ₱5,000.");
export function poolsProblem(format: TournamentFormat, pools: string, capacity: string) {
  return formatHasPools(format) && Number(capacity) < Number(pools) * 3
    ? `${pools} pools need at least ${Number(pools) * 3} entries.`
    : null;
}
export function gameProblem(game: GameDraft) {
  const limit = Number(game.limit);
  return game.limit && (limit < 5 || limit > 120)
    ? "Set the time limit between 5 and 120 minutes, or leave it empty."
    : null;
}

/** What the divisions still need about who can enter. */
export function divisionsProblem(divisions: DivisionDraft[]): string | null {
  const names = divisions.map((d) => d.name.trim().toLowerCase());
  if (names.some((n) => n.length < 2)) return "Name every division.";
  if (new Set(names).size !== names.length) return "Give each division its own name.";
  for (const d of divisions) {
    const problem =
      capacityProblem(d.capacity) ??
      (Number(d.capacity) < d.entries ? `There are already ${d.entries} entries.` : null) ??
      (d.min_rating && d.max_rating && Number(d.min_rating) > Number(d.max_rating)
        ? "The highest rating can't be below the lowest."
        : null);
    if (problem) return `${d.name.trim()}: ${problem}`;
  }
  return null;
}

/** The first problem any division has, named. */
export function firstDivisionProblem(
  divisions: DivisionDraft[],
  check: (d: DivisionDraft) => string | null,
): string | null {
  for (const d of divisions) {
    const problem = check(d);
    if (problem) return `${d.name.trim() || "A division"}: ${problem}`;
  }
  return null;
}

const formatHelp: Record<TournamentFormat, string> = {
  single_elimination: "Lose once and you're out. The top seeds get byes when the draw isn't full.",
  double_elimination: "Two losses and you're out. Losing once moves you to the losers bracket.",
  round_robin: "Everyone plays everyone. Most wins takes it, then point difference.",
  pool_knockout: "Pools play a round robin. The top two of each go to a seeded knockout.",
  pool_double_elimination: "Pools first. The top two of each go to a double elimination.",
};
const formatIcons = {
  single_elimination: Swords,
  double_elimination: GitFork,
  round_robin: Repeat,
  pool_knockout: Layers,
  pool_double_elimination: Split,
} as const;

/** The draw, its pools, and whether a grand final can be replayed. */
export function FormatFields({
  name,
  format,
  pools,
  reset,
  compact,
  error,
  onChange,
}: {
  /** Tells this group of radio buttons apart from the others on the page. */
  name: string;
  format: TournamentFormat;
  pools: string;
  reset: boolean;
  /** A dropdown in place of the cards, for a list of divisions. */
  compact?: boolean;
  error?: string | null;
  onChange: (patch: { format?: TournamentFormat; pools?: string; reset?: boolean }) => void;
}) {
  const formats = Object.keys(tournamentFormatLabels) as TournamentFormat[];
  return (
    <div className="flex flex-col gap-4">
      {compact ? (
        <Field label="Format" hint={formatHelp[format]} error={error ?? undefined}>
          {(p) => (
            <Select
              {...p}
              value={format}
              onChange={(e) => onChange({ format: e.target.value as TournamentFormat })}
            >
              {formats.map((f) => (
                <option key={f} value={f}>
                  {tournamentFormatLabels[f]}
                </option>
              ))}
            </Select>
          )}
        </Field>
      ) : (
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm font-medium">Format</legend>
          <div className="grid gap-2">
            {formats.map((f) => {
              const Icon = formatIcons[f];
              const on = format === f;
              return (
                <label
                  key={f}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors focus-within:ring-2 focus-within:ring-ball/40",
                    on ? "border-ball bg-ball/8" : "border-line/15 bg-court-deep/15 hover:border-line/30",
                  )}
                >
                  <input
                    type="radio"
                    name={name}
                    className="sr-only"
                    checked={on}
                    onChange={() => onChange({ format: f })}
                  />
                  <Icon
                    className={cn("mt-0.5 size-4 shrink-0", on ? "text-accent" : "text-line-dim")}
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      {tournamentFormatLabels[f]}
                      {on && <Check className="size-3.5 text-accent" aria-hidden />}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-line-dim">
                      {formatHelp[f]}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          {error && <p className="mt-2 text-sm text-signal-red">{error}</p>}
        </fieldset>
      )}
      {formatHasPools(format) && (
        <Field label="Pools" className="sm:max-w-56">
          {(p) => (
            <Select {...p} value={pools} onChange={(e) => onChange({ pools: e.target.value })}>
              {[2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n} pools
                </option>
              ))}
            </Select>
          )}
        </Field>
      )}
      {formatIsDouble(format) && (
        <Toggle
          label="Grand final reset"
          detail="The team from the losers bracket has to beat the unbeaten team twice."
          checked={reset}
          onChange={(on) => onChange({ reset: on })}
        />
      )}
    </div>
  );
}

/** How a match is won. */
export function GameFields({
  value,
  onChange,
  error,
}: {
  value: GameDraft;
  onChange: (next: GameDraft) => void;
  error?: string | null;
}) {
  const set = (patch: Partial<GameDraft>) => onChange({ ...value, ...patch });
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Games to">
          {(p) => (
            <Select
              {...p}
              value={value.target}
              onChange={(e) => set({ target: Number(e.target.value) as GameDraft["target"], cap: "" })}
            >
              {[11, 15, 21].map((n) => (
                <option key={n} value={n}>
                  {n}, win by 2
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Games">
          {(p) => (
            <Select
              {...p}
              value={value.best_of}
              onChange={(e) => set({ best_of: Number(e.target.value) as GameDraft["best_of"] })}
            >
              <option value={1}>One game</option>
              <option value={3}>Best of 3</option>
            </Select>
          )}
        </Field>
        <Field label="Scoring">
          {(p) => (
            <Select
              {...p}
              value={value.scoring}
              onChange={(e) => set({ scoring: e.target.value as GameDraft["scoring"] })}
            >
              <option value="side_out">Side-out</option>
              <option value="rally">Rally</option>
            </Select>
          )}
        </Field>
        <Field label="Score cap" hint="The first to this score wins.">
          {(p) => (
            <Select {...p} value={value.cap} onChange={(e) => set({ cap: e.target.value })}>
              <option value="">No cap</option>
              {Array.from({ length: 11 }, (_, i) => value.target + i).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Time limit (minutes)" hint="Empty for none.">
          {(p) => (
            <Input
              {...p}
              inputMode="numeric"
              value={value.limit}
              onChange={(e) => set({ limit: e.target.value.replace(/\D/g, "") })}
            />
          )}
        </Field>
      </div>
      {error && <p className="text-sm text-signal-red">{error}</p>}
    </div>
  );
}

/** Buttons that can each be on or off. */
export function PickSome<T extends string | number>({
  legend,
  hint,
  options,
  value,
  onChange,
}: {
  legend: string;
  hint?: string;
  options: Array<{ value: T; label: string }>;
  value: T[];
  onChange: (next: T[]) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-medium">{legend}</legend>
      {hint && <p className="mt-0.5 text-xs text-line-dim">{hint}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => {
          const on = value.includes(o.value);
          return (
            <label
              key={o.value}
              className={cn(
                "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ball",
                on
                  ? "border-ball/55 bg-ball/10 text-accent"
                  : "border-line/15 text-line-dim hover:border-line/30 hover:text-line",
              )}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={on}
                onChange={() =>
                  onChange(
                    options.map((x) => x.value).filter((x) => (x === o.value ? !on : value.includes(x))),
                  )
                }
              />
              {on && <Check className="size-3.5" aria-hidden />}
              {o.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export type DivisionPart = "who" | "format" | "scoring" | "fee";

/** One card for each division, showing only the parts asked for. */
export function DivisionListFields({
  id,
  divisions,
  parts,
  game,
  error,
  onChange,
}: {
  id: string;
  divisions: DivisionDraft[];
  parts: DivisionPart[];
  /** The tournament's own scoring rules. */
  game: GameDraft;
  /** The server's message for a field, such as `divisions.0.name`. */
  error: (field: string) => string | null | undefined;
  onChange: (next: DivisionDraft[]) => void;
}) {
  const canEditList = parts.includes("who");
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3">
        {divisions.map((d, i) => {
          const set = (patch: Partial<DivisionDraft>) =>
            onChange(divisions.map((x) => (x.key === d.key ? { ...x, ...patch } : x)));
          const err = (field: string) => error(`divisions.${i}.${field}`) ?? undefined;
          const label = d.name.trim() || `Division ${i + 1}`;
          return (
            <li key={d.key}>
              <section
                aria-label={label}
                className="flex flex-col gap-4 rounded-2xl border border-line/12 bg-court-deep/20 p-4"
              >
                <header className="flex min-h-9 items-center justify-between gap-3">
                  <h3 className="min-w-0 truncate text-sm font-bold">{label}</h3>
                  {canEditList && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      aria-label={`Remove ${label}`}
                      disabled={divisions.length === 1 || d.entries > 0}
                      onClick={() => onChange(divisions.filter((x) => x.key !== d.key))}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  )}
                </header>
                {parts.includes("who") && <WhoFields draft={d} set={set} err={err} />}
                {parts.includes("format") && (
                  <FormatFields
                    name={`${id}-${d.key}-format`}
                    compact
                    format={d.format}
                    pools={d.pools}
                    reset={d.reset}
                    error={err("format") ?? err("pools")}
                    onChange={set}
                  />
                )}
                {parts.includes("scoring") && (
                  <>
                    <Toggle
                      label="Its own scoring rules"
                      detail={d.game ? "Only this division uses these." : gameSummary(game)}
                      checked={!!d.game}
                      onChange={(on) => set({ game: on ? { ...game } : null })}
                    />
                    {d.game && (
                      <GameFields
                        value={d.game}
                        onChange={(next) => set({ game: next })}
                        error={err("game") ?? gameProblem(d.game)}
                      />
                    )}
                  </>
                )}
                {parts.includes("fee") && (
                  <Field
                    label={`Entry fee per ${d.match_type === "doubles" ? "team" : "player"}`}
                    hint="0 for free."
                    error={err("entry_fee")}
                    className="sm:max-w-56"
                  >
                    {(p) => <Money {...p} value={d.fee} onChange={(fee) => set({ fee })} />}
                  </Field>
                )}
              </section>
            </li>
          );
        })}
      </ul>
      {canEditList && (
        <Button
          type="button"
          variant="secondary"
          className="self-start"
          disabled={divisions.length >= MAX_DIVISIONS}
          onClick={() => {
            const last = divisions.at(-1);
            // The next division usually differs only in who can enter.
            onChange([
              ...divisions,
              divisionDraft(
                last && {
                  ...last,
                  id: undefined,
                  name: "",
                  levels: [],
                  min_rating: "",
                  max_rating: "",
                  entries: 0,
                },
              ),
            ]);
          }}
        >
          <Plus className="size-4" aria-hidden />
          Add division
        </Button>
      )}
    </div>
  );
}

function WhoFields({
  draft: d,
  set,
  err,
}: {
  draft: DivisionDraft;
  set: (patch: Partial<DivisionDraft>) => void;
  err: (field: string) => string | undefined;
}): ReactNode {
  const rating = (key: "min_rating" | "max_rating", label: string) => (
    <Field label={label} error={err(key)}>
      {(p) => (
        <Input
          {...p}
          inputMode="numeric"
          placeholder="Any"
          value={d[key]}
          onChange={(e) => set({ [key]: e.target.value.replace(/\D/g, "") })}
        />
      )}
    </Field>
  );
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_9rem]">
        <Field label="Division name" error={err("name")}>
          {(p) => (
            <Input
              {...p}
              maxLength={60}
              placeholder="Women's doubles, Novice"
              value={d.name}
              onChange={(e) => set({ name: e.target.value })}
            />
          )}
        </Field>
        <Field
          label={d.match_type === "doubles" ? "Teams" : "Players"}
          hint={d.entries > 0 ? `${d.entries} entered.` : "4 to 32."}
          error={err("capacity")}
        >
          {(p) => (
            <Input
              {...p}
              inputMode="numeric"
              value={d.capacity}
              onChange={(e) => set({ capacity: e.target.value.replace(/\D/g, "") })}
            />
          )}
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Segmented
            label="Played as"
            value={d.match_type}
            onChange={(match_type) =>
              set({
                match_type,
                ...(match_type === "singles" && d.gender_rule === "mixed"
                  ? { gender_rule: "open" as const }
                  : {}),
              })
            }
            options={[
              { value: "doubles", label: "Doubles", disabled: d.entries > 0 && d.match_type !== "doubles" },
              { value: "singles", label: "Singles", disabled: d.entries > 0 && d.match_type !== "singles" },
            ]}
          />
          {err("match_type") && <p className="mt-1.5 text-sm text-signal-red">{err("match_type")}</p>}
        </div>
        <Field label="Category" error={err("gender_rule")}>
          {(p) => (
            <Select
              {...p}
              value={d.gender_rule}
              onChange={(e) => set({ gender_rule: e.target.value as DivisionGenderRule })}
            >
              {(Object.keys(divisionGenderLabels) as DivisionGenderRule[])
                .filter((g) => g !== "mixed" || d.match_type === "doubles")
                .map((g) => (
                  <option key={g} value={g}>
                    {divisionGenderLabels[g]}
                  </option>
                ))}
            </Select>
          )}
        </Field>
      </div>
      <PickSome
        legend="Skill levels"
        hint="Choose none to take every level."
        options={DIVISION_LEVELS.map((value) => ({ value, label: skillLabels[value] }))}
        value={d.levels}
        onChange={(levels) => set({ levels })}
      />
      <div className="grid gap-4 sm:max-w-md sm:grid-cols-2">
        {rating("min_rating", "Lowest rating (optional)")}
        {rating("max_rating", "Highest rating (optional)")}
      </div>
    </>
  );
}
