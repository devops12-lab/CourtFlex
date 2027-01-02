import { Trash2 } from "lucide-react";
import type {
  GroupAssignment,
  GroupPlayoffConfig,
  GroupTieBreaker,
  MatchmakingFormat,
  PlayoffFormat,
  PlayoffPairingStrategy,
  SkillGroupInput,
  SkillLevel,
} from "@courtflex/api";
import { Button, cn, Field, Input, Select } from "@courtflex/ui";
import { matchFormatLabels, skillLabels } from "./labels";

export type PlayerLevel = Exclude<SkillLevel, "all">;

/** From new to strongest. */
export const LEVELS: PlayerLevel[] = ["beginner", "novice", "intermediate", "advanced", "pro"];

export const assignments: Array<{ value: GroupAssignment; label: string; detail: string }> = [
  {
    value: "hybrid",
    label: "Suggest, I confirm",
    detail: "You see a suggested group for each player first.",
  },
  {
    value: "automatic",
    label: "Place players for me",
    detail: "By level, rating and room as they register.",
  },
  { value: "manual", label: "I place everyone", detail: "Nobody plays until you put them in a group." },
];

/** The usual order first. Each list decides ties from left to right. */
const tieBreakerOrders: Array<{ value: string; label: string }> = [
  { value: "", label: "Win rate, wins, point difference" },
  { value: "wins,point_diff,points_for,head_to_head", label: "Wins, point difference, points scored" },
  { value: "point_diff,wins,points_for,head_to_head", label: "Point difference, wins, points scored" },
  { value: "win_pct,wins,head_to_head,point_diff,points_for", label: "Win rate, wins, head to head" },
];

/** A group on the form. The key keeps its place while it has no id yet. */
export type GroupDraft = SkillGroupInput & { key: string };

let nextKey = 0;
export const blankGroup = (name: string, levels: PlayerLevel[], court_ids: string[]): GroupDraft => ({
  key: `new-${++nextKey}`,
  name,
  levels,
  court_ids,
  min_rating: null,
  max_rating: null,
  max_players: null,
  match_format: null,
  games_per_player: null,
  target_score: null,
  win_by: null,
  score_cap: null,
  time_limit_minutes: null,
  playoff_config: null,
  auto_match: true,
  rules: null,
});

/** One group on the form: its name, levels, courts and own rules. */
export function GroupCard({
  group,
  index,
  courts,
  players,
  taken,
  disabled,
  error,
  playMode = "doubles",
  fixedPartners = false,
  locked = false,
  onChange,
  onRemove,
}: {
  group: GroupDraft;
  index: number;
  courts: Array<{ id: string; name: string }>;
  players?: number;
  /** Courts already in a group, this one included. */
  taken: Set<string>;
  disabled: boolean;
  error: (field: string) => string | undefined;
  playMode?: "singles" | "doubles";
  fixedPartners?: boolean;
  /** The group's playoffs have begun, so its playoff settings stay as they are. */
  locked?: boolean;
  onChange: (patch: Partial<GroupDraft>) => void;
  onRemove: () => void;
}) {
  const number = (value: string) => (value.trim() === "" ? null : Number(value));
  const title = group.name || `Group ${index + 1}`;
  const flip = <T,>(list: T[], item: T) =>
    list.includes(item) ? list.filter((x) => x !== item) : [...list, item];

  return (
    <fieldset disabled={disabled} className="app-card flex h-full min-w-0 flex-col gap-4 p-4">
      <legend className="sr-only">{title}</legend>
      <div className="flex items-end gap-2">
        <Field label="Group name" error={error("name")} className="min-w-0 flex-1">
          {(p) => (
            <Input
              {...p}
              value={group.name}
              maxLength={60}
              placeholder="Beginner"
              onChange={(e) => onChange({ name: e.target.value })}
            />
          )}
        </Field>
        <Button variant="ghost" onClick={onRemove} aria-label={`Remove ${title}`}>
          <Trash2 className="size-4" aria-hidden />
        </Button>
      </div>
      {players !== undefined && (
        <p className="-mt-2 text-xs text-line-dim">
          {players} {players === 1 ? "player" : "players"}
        </p>
      )}

      <div>
        <p className="text-sm font-semibold">Skill levels</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Chip on={group.levels.length === 0} onClick={() => onChange({ levels: [] })}>
            All levels
          </Chip>
          {LEVELS.map((level) => (
            <Chip
              key={level}
              on={group.levels.includes(level)}
              onClick={() => onChange({ levels: flip(group.levels, level) })}
            >
              {skillLabels[level]}
            </Chip>
          ))}
        </div>
      </div>

      <div>
        <p className="text-sm font-semibold">Courts</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {courts.map((court) => {
            const on = group.court_ids.includes(court.id);
            return (
              <Chip
                key={court.id}
                on={on}
                disabled={!on && taken.has(court.id)}
                onClick={() => onChange({ court_ids: flip(group.court_ids, court.id) })}
              >
                {court.name}
              </Chip>
            );
          })}
        </div>
        {error("court_ids") && <p className="mt-1.5 text-sm text-signal-red">{error("court_ids")}</p>}
      </div>

      <details className="group/more">
        <summary className="cursor-pointer text-sm font-semibold text-accent">Limits and rules</summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <Field label="Most players" error={error("max_players")}>
            {(p) => (
              <Input
                {...p}
                type="number"
                min={2}
                max={200}
                placeholder="No limit"
                value={group.max_players ?? ""}
                onChange={(e) => onChange({ max_players: number(e.target.value) })}
              />
            )}
          </Field>
          <Field label="Games per player" error={error("games_per_player")}>
            {(p) => (
              <Input
                {...p}
                type="number"
                min={1}
                max={50}
                placeholder="Same as session"
                value={group.games_per_player ?? ""}
                onChange={(e) => onChange({ games_per_player: number(e.target.value) })}
              />
            )}
          </Field>
          <Field label="Matchmaking" error={error("match_format")} className="sm:col-span-2">
            {(p) => (
              <Select
                {...p}
                value={group.match_format ?? ""}
                onChange={(e) =>
                  onChange({ match_format: (e.target.value || null) as MatchmakingFormat | null })
                }
              >
                <option value="">Same as session</option>
                {Object.entries(matchFormatLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Play to" error={error("target_score")}>
            {(p) => (
              <Select
                {...p}
                value={group.target_score ?? ""}
                onChange={(e) => onChange({ target_score: number(e.target.value) })}
              >
                <option value="">Same as session</option>
                {[11, 15, 21].map((points) => (
                  <option key={points} value={points}>
                    {points} points
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Win by" error={error("win_by")}>
            {(p) => (
              <Select
                {...p}
                value={group.win_by ?? ""}
                onChange={(e) => onChange({ win_by: number(e.target.value) })}
              >
                <option value="">Same as session</option>
                <option value={1}>1 point</option>
                <option value={2}>2 points</option>
              </Select>
            )}
          </Field>
          <Field
            label="Score cap"
            hint="The first side to it wins, whatever the lead."
            error={error("score_cap")}
          >
            {(p) => (
              <Input
                {...p}
                type="number"
                min={11}
                max={31}
                placeholder="Same as session"
                value={group.score_cap ?? ""}
                onChange={(e) => onChange({ score_cap: number(e.target.value) })}
              />
            )}
          </Field>
          <Field label="Time limit (minutes)" error={error("time_limit_minutes")}>
            {(p) => (
              <Input
                {...p}
                type="number"
                min={5}
                max={120}
                placeholder="Same as session"
                value={group.time_limit_minutes ?? ""}
                onChange={(e) => onChange({ time_limit_minutes: number(e.target.value) })}
              />
            )}
          </Field>
          <Field label="Lowest CourtFlex rating" error={error("min_rating")}>
            {(p) => (
              <Input
                {...p}
                type="number"
                min={0}
                placeholder="Any"
                value={group.min_rating ?? ""}
                onChange={(e) => onChange({ min_rating: number(e.target.value) })}
              />
            )}
          </Field>
          <Field label="Highest CourtFlex rating" error={error("max_rating")}>
            {(p) => (
              <Input
                {...p}
                type="number"
                min={0}
                placeholder="Any"
                value={group.max_rating ?? ""}
                onChange={(e) => onChange({ max_rating: number(e.target.value) })}
              />
            )}
          </Field>
          <Field label="Notes for players" error={error("rules")} className="sm:col-span-2">
            {(p) => (
              <Input
                {...p}
                value={group.rules ?? ""}
                maxLength={500}
                placeholder="Coach Mia is on this court"
                onChange={(e) => onChange({ rules: e.target.value || null })}
              />
            )}
          </Field>
          <label className="flex cursor-pointer items-center gap-3 text-sm sm:col-span-2">
            <input
              type="checkbox"
              className="size-4 accent-ball"
              checked={group.auto_match}
              onChange={(e) => onChange({ auto_match: e.target.checked })}
            />
            Make this group's matches automatically
          </label>
        </div>
      </details>

      <PlayoffSettings
        config={group.playoff_config ?? null}
        playMode={playMode}
        fixedPartners={fixedPartners}
        locked={locked}
        error={error}
        onChange={(playoff_config) => onChange({ playoff_config })}
      />
    </fieldset>
  );
}

function PlayoffSettings({
  config,
  playMode,
  fixedPartners,
  locked,
  error,
  onChange,
}: {
  config: GroupPlayoffConfig | null;
  playMode: "singles" | "doubles";
  fixedPartners: boolean;
  locked: boolean;
  error: (field: string) => string | undefined;
  onChange: (config: GroupPlayoffConfig) => void;
}) {
  const set = (patch: Partial<GroupPlayoffConfig>) => onChange({ enabled: false, ...config, ...patch });
  const on = config?.enabled ?? false;
  const format = config?.format ?? "single_elimination";
  const order = (config?.tiebreakers ?? []).join(",");
  const problem = (field: string) => error(`playoff_config.${field}`);

  return (
    <details>
      <summary className="cursor-pointer text-sm font-semibold text-accent">
        Standings and playoffs{on ? " (on)" : ""}
      </summary>
      <fieldset disabled={locked} className="mt-3 grid min-w-0 gap-4 sm:grid-cols-2">
        {locked && (
          <p className="text-xs text-line-dim sm:col-span-2">
            This group's playoffs have begun, so these settings stay as they are.
          </p>
        )}
        <Field
          label="Rank players by"
          hint="A tie goes to the next one in the list."
          error={problem("tiebreakers")}
          className="sm:col-span-2"
        >
          {(p) => (
            <Select
              {...p}
              value={order}
              onChange={(e) =>
                set({ tiebreakers: e.target.value.split(",").filter(Boolean) as GroupTieBreaker[] })
              }
            >
              {tieBreakerOrders.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
              {order !== "" && !tieBreakerOrders.some((option) => option.value === order) && (
                <option value={order}>Custom order</option>
              )}
            </Select>
          )}
        </Field>
        <label className="flex cursor-pointer items-center gap-3 text-sm sm:col-span-2">
          <input
            type="checkbox"
            className="size-4 accent-ball"
            checked={on}
            onChange={(e) =>
              set({
                enabled: e.target.checked,
                format,
                qualify_count: config?.qualify_count ?? (playMode === "singles" ? 4 : 8),
              })
            }
          />
          Finish this group with playoffs
        </label>
        {on && (
          <>
            <Field label="Name" error={problem("name")} className="sm:col-span-2">
              {(p) => (
                <Input
                  {...p}
                  value={config?.name ?? ""}
                  maxLength={60}
                  placeholder="Beginner Championship"
                  onChange={(e) => set({ name: e.target.value })}
                />
              )}
            </Field>
            <Field label="Players who qualify" error={problem("qualify_count")}>
              {(p) => (
                <Input
                  {...p}
                  type="number"
                  min={playMode === "singles" ? 2 : 4}
                  max={64}
                  step={playMode === "singles" ? 1 : 2}
                  value={config?.qualify_count ?? ""}
                  onChange={(e) =>
                    set({ qualify_count: e.target.value.trim() === "" ? null : Number(e.target.value) })
                  }
                />
              )}
            </Field>
            <Field label="Bracket" error={problem("format")}>
              {(p) => (
                <Select
                  {...p}
                  value={format}
                  onChange={(e) => set({ format: e.target.value as PlayoffFormat })}
                >
                  <option value="single_elimination">Single elimination</option>
                  <option value="double_elimination">Double elimination</option>
                  <option value="championship_only">Final only</option>
                </Select>
              )}
            </Field>
            {playMode === "doubles" && !fixedPartners && (
              <Field
                label="Playoff partners"
                hint="Players rank one by one, so say how the teams are made."
                error={problem("pairing_strategy")}
                className="sm:col-span-2"
              >
                {(p) => (
                  <Select
                    {...p}
                    value={config?.pairing_strategy ?? ""}
                    onChange={(e) =>
                      set({ pairing_strategy: (e.target.value || null) as PlayoffPairingStrategy | null })
                    }
                  >
                    <option value="">Choose</option>
                    <option value="balanced_seed">First with last, second with second to last</option>
                    <option value="ranked">First with second, third with fourth</option>
                    <option value="skill_balanced">Highest rating with lowest</option>
                    <option value="random">Drawn at random</option>
                  </Select>
                )}
              </Field>
            )}
            {format === "single_elimination" && (
              <Check
                on={config?.third_place_match ?? false}
                onChange={(third_place_match) => set({ third_place_match })}
              >
                Play for third place
              </Check>
            )}
            {format === "double_elimination" && (
              <Check
                on={config?.grand_final_reset ?? true}
                onChange={(grand_final_reset) => set({ grand_final_reset })}
              >
                Replay the final if the unbeaten side loses it
              </Check>
            )}
            <Check on={config?.auto_generate ?? false} onChange={(auto_generate) => set({ auto_generate })}>
              Start the playoffs once everyone has played their games
            </Check>
          </>
        )}
      </fieldset>
    </details>
  );
}

function Check({
  on,
  onChange,
  children,
}: {
  on: boolean;
  onChange: (on: boolean) => void;
  children: string;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm sm:col-span-2">
      <input
        type="checkbox"
        className="size-4 accent-ball"
        checked={on}
        onChange={(e) => onChange(e.target.checked)}
      />
      {children}
    </label>
  );
}

export function Chip({
  on,
  disabled,
  onClick,
  children,
}: {
  on: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "min-h-9 rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ball disabled:cursor-not-allowed disabled:opacity-40",
        on ? "border-ball/60 bg-ball/12 text-accent" : "border-line/15 text-line-dim hover:border-line/35",
      )}
    >
      {children}
    </button>
  );
}
