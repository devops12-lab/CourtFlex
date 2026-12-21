import { useDeferredValue, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import type { LucideIcon } from "lucide-react";
import {
  Check,
  ChevronLeft,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  UserPlus,
  UserRound,
  Users,
  X,
} from "lucide-react";
import type { MatchFormat, PersonRef, Side } from "@courtflex/api";
import {
  ApiError,
  defaultFormat,
  isOfflineSyncEnabled,
  useCourts,
  useCreateMatch,
  useMe,
  usePlayerDirectory,
} from "@courtflex/api";
import { Button, cn, Field, Input, PageHeader, Select, Skeleton, useOnline } from "@courtflex/ui";
import { useClubContext } from "../../app/club-context";
import { PortalEyebrow, PortalPage } from "../../shared/PageChrome";

type MatchType = "singles" | "doubles";
type MatchCategory = "casual" | "competitive";

const typeOptions: Array<{ value: MatchType; label: string; note: string; icon: LucideIcon }> = [
  { value: "doubles", label: "Doubles", note: "Two players a side", icon: Users },
  { value: "singles", label: "Singles", note: "One player a side", icon: UserRound },
];

const categoryOptions: Array<{ value: MatchCategory; label: string; note: string; icon: LucideIcon }> = [
  { value: "casual", label: "Casual", note: "For fun, no rating change", icon: Sparkles },
  { value: "competitive", label: "Competitive", note: "Counts once confirmed", icon: Trophy },
];

const points = [11, 15, 21] as const;

const sideLabel = (side: Side) => (side === 0 ? "Side A" : "Side B");

const firstNames = (team: PersonRef[]) =>
  team
    .map((p) => p.name.trim().split(/\s+/)[0])
    .filter(Boolean)
    .join(" & ");

const playerInitials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "?";

/** Side A is court green, side B is ball gold, everywhere a match is shown. */
const sideDot = ["bg-field", "bg-ball"] as const;

/**
 * Put a game on one of this venue's courts and start scoring it. The staff member
 * who sets it up holds the scoreboard unless they hand it to one of the players.
 */
export function NewMatchPage() {
  const { club } = useClubContext();
  const me = useMe();
  const navigate = useNavigate();
  const create = useCreateMatch();
  const online = useOnline();
  const courts = useCourts(club.id);
  const activeCourts = courts.data?.filter((c) => c.status === "active") ?? [];

  const self = me.data ? { id: me.data.id, name: me.data.name } : null;
  const selfId = self?.id;
  const [courtId, setCourtId] = useState("");
  const [type, setType] = useState<MatchType>("doubles");
  const [category, setCategory] = useState<MatchCategory>("casual");
  const [teams, setTeams] = useState<[PersonRef[], PersonRef[]]>([[], []]);
  const [format, setFormat] = useState<MatchFormat>({ ...defaultFormat });
  const [first, setFirst] = useState<Side>(0);
  const [scorer, setScorer] = useState(selfId ?? "");

  const size = type === "singles" ? 1 : 2;
  const everyone = [...teams[0], ...teams[1]];
  const complete = teams[0].length === size && teams[1].length === size;
  const err = create.error instanceof ApiError ? create.error : null;
  const court = activeCourts.find((c) => c.id === courtId);
  // If the chosen scorekeeper is no longer in the match, fall back to whoever set it up.
  const scorerValue =
    scorer && (scorer === selfId || everyone.some((p) => p.id === scorer)) ? scorer : (selfId ?? "");
  const generalError =
    err && !["teams", "scorer_id", "court_id"].some((field) => err.field(field)) ? err.message : null;

  const setTeam = (side: Side, list: PersonRef[]) =>
    setTeams((current) => (side === 0 ? [list, current[1]] : [current[0], list]));

  const addPlayer = (side: Side, player: PersonRef) => {
    if (teams[side].length >= size || everyone.some((p) => p.id === player.id)) return;
    setTeam(side, [...teams[side], player]);
  };

  const removePlayer = (side: Side, id: string) => {
    setTeam(
      side,
      teams[side].filter((p) => p.id !== id),
    );
    if (scorer === id) setScorer(selfId ?? "");
  };

  const changeType = (next: MatchType) => {
    const count = next === "singles" ? 1 : 2;
    const trimmed: [PersonRef[], PersonRef[]] = [teams[0].slice(0, count), teams[1].slice(0, count)];
    setType(next);
    setTeams(trimmed);
    if (scorer !== selfId && !trimmed.flat().some((p) => p.id === scorer)) setScorer(selfId ?? "");
  };

  return (
    <PortalPage>
      <Link
        to=".."
        relative="path"
        className="tap inline-flex items-center gap-1 text-sm font-semibold text-line-dim hover:text-line"
      >
        <ChevronLeft className="size-4" aria-hidden />
        Matches
      </Link>
      <PageHeader
        className="mt-3"
        eyebrow={<PortalEyebrow icon={Swords}>Live scorer</PortalEyebrow>}
        title="New match on a court"
        description="Pick the court, add the players, then keep every rally. You hold the scoreboard unless you give it to a player."
      />

      <form
        noValidate
        className="mt-7 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_21rem] xl:gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          if ((!online && !isOfflineSyncEnabled()) || !complete || create.isPending) return;
          create.mutate(
            {
              match_type: type,
              category,
              format,
              team_a: teams[0].map((p) => p.id),
              team_b: teams[1].map((p) => p.id),
              first_serving: first,
              scorer_id: scorerValue || undefined,
              court_id: courtId || undefined,
            },
            { onSuccess: (m) => navigate(`../${m.id}`, { relative: "path" }) },
          );
        }}
      >
        <div className="app-panel overflow-hidden">
          <SetupSection
            title="The game"
            description="Which court is it on, and does the result count?"
            icon={Swords}
            className="border-b border-line/10"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <fieldset>
                <legend className="text-sm font-semibold">Match type</legend>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {typeOptions.map((option) => (
                    <ChoiceCard
                      key={option.value}
                      selected={type === option.value}
                      onClick={() => changeType(option.value)}
                      icon={option.icon}
                      title={option.label}
                      note={option.note}
                    />
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend className="text-sm font-semibold">Category</legend>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {categoryOptions.map((option) => (
                    <ChoiceCard
                      key={option.value}
                      selected={category === option.value}
                      onClick={() => setCategory(option.value)}
                      icon={option.icon}
                      title={option.label}
                      note={option.note}
                    />
                  ))}
                </div>
              </fieldset>
            </div>

            <p className="mt-3 flex items-start gap-2 rounded-xl border border-line/10 bg-court-deep/25 px-3 py-2.5 text-xs leading-relaxed text-line-dim">
              <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />
              {category === "competitive"
                ? "Competitive results count for ratings once the other side confirms them."
                : "Casual matches go in everyone's history but don't change ratings."}
            </p>

            <div className="mt-4">
              <Field
                label="Court"
                hint={
                  courts.isPending
                    ? "Loading courts…"
                    : activeCourts.length === 0
                      ? "This venue has no active courts yet."
                      : "Leave it blank for a game that isn't on a court."
                }
                error={err?.field("court_id")}
              >
                {(p) => (
                  <Select
                    {...p}
                    value={courtId}
                    disabled={courts.isPending}
                    onChange={(e) => setCourtId(e.target.value)}
                  >
                    <option value="">No specific court</option>
                    {activeCourts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            </div>
          </SetupSection>

          <SetupSection
            title="Who's on court"
            description="Search by name and add each player to a side. Singles takes one per side; doubles takes two."
            icon={Users}
            className="border-b border-line/10"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {([0, 1] as const).map((side) => (
                <TeamBuilder
                  key={side}
                  side={side}
                  players={teams[side]}
                  size={size}
                  exclude={everyone.map((p) => p.id)}
                  onAdd={(player) => addPlayer(side, player)}
                  onRemove={(id) => removePlayer(side, id)}
                />
              ))}
            </div>
            {err?.field("teams") && (
              <p role="alert" className="mt-3 text-sm text-signal-red">
                {err.field("teams")}
              </p>
            )}
          </SetupSection>

          <SetupSection
            title="Format"
            description="The scorer uses these rules for every point, game and match."
            icon={Trophy}
            className="border-b border-line/10"
          >
            <fieldset>
              <legend className="text-sm font-semibold">Points to win</legend>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {points.map((target) => {
                  const selected = format.target === target;
                  return (
                    <button
                      key={target}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setFormat({ ...format, target })}
                      className={cn(
                        "flex min-h-16 flex-col items-center justify-center rounded-xl border px-2 py-2.5 transition",
                        selected
                          ? "border-ball/55 bg-ball/[0.075]"
                          : "border-line/12 bg-court-deep/20 hover:border-line/30 hover:bg-court-raised/30",
                      )}
                    >
                      <span className="text-xl leading-none font-extrabold font-condensed">{target}</span>
                      <span className="mt-1 text-[0.62rem] font-bold tracking-[0.1em] text-line-dim uppercase">
                        points
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-xs text-line-dim">Every game is win by 2.</p>
            </fieldset>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <fieldset>
                <legend className="text-sm font-semibold">Games</legend>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <MiniChoice
                    selected={format.best_of === 1}
                    onClick={() => setFormat({ ...format, best_of: 1 })}
                    title="Single game"
                    note={`First to ${format.target}`}
                  />
                  <MiniChoice
                    selected={format.best_of === 3}
                    onClick={() => setFormat({ ...format, best_of: 3 })}
                    title="Best of 3"
                    note="Up to three games"
                  />
                </div>
              </fieldset>

              <fieldset>
                <legend className="text-sm font-semibold">Scoring</legend>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <MiniChoice
                    selected={format.scoring === "side_out"}
                    onClick={() => setFormat({ ...format, scoring: "side_out" })}
                    title="Side-out"
                    note="Only the serving side scores."
                  />
                  <MiniChoice
                    selected={format.scoring === "rally"}
                    onClick={() => setFormat({ ...format, scoring: "rally" })}
                    title="Rally"
                    note="Every rally scores a point."
                  />
                </div>
              </fieldset>
            </div>
          </SetupSection>

          <SetupSection
            title="Serve and score"
            description="Choose who serves first and who holds the scoreboard. You can change the scorekeeper later."
            icon={MapPin}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <fieldset>
                <legend className="text-sm font-semibold">Serves first</legend>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {([0, 1] as const).map((side) => (
                    <button
                      key={side}
                      type="button"
                      aria-pressed={first === side}
                      onClick={() => setFirst(side)}
                      className={cn(
                        "rounded-xl border p-3 text-left transition",
                        first === side
                          ? side === 0
                            ? "border-field/55 bg-field/[0.075]"
                            : "border-ball/55 bg-ball/[0.075]"
                          : "border-line/12 bg-court-deep/20 hover:border-line/30 hover:bg-court-raised/30",
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <span aria-hidden className={cn("size-2 shrink-0 rounded-full", sideDot[side])} />
                        <span className="text-sm font-semibold">{sideLabel(side)}</span>
                        {first === side && <Check className="ml-auto size-3.5" aria-hidden />}
                      </span>
                      <span className="mt-1 block truncate text-xs text-line-dim">
                        {firstNames(teams[side]) || "No players yet"}
                      </span>
                    </button>
                  ))}
                </div>
              </fieldset>

              <Field
                label="Who keeps score?"
                hint="You, or one of the players in this match."
                error={err?.field("scorer_id")}
              >
                {(p) => (
                  <Select {...p} value={scorerValue} onChange={(e) => setScorer(e.target.value)}>
                    {self && <option value={self.id}>Me</option>}
                    {everyone
                      .filter((person) => person.id !== selfId)
                      .map((person) => (
                        <option key={person.id} value={person.id}>
                          {person.name}
                        </option>
                      ))}
                  </Select>
                )}
              </Field>
            </div>
          </SetupSection>
        </div>

        <aside aria-label="Match summary" className="app-panel overflow-hidden xl:sticky xl:top-24">
          <div className="border-b border-line/10 p-5">
            <p className="app-eyebrow">Match card</p>
            <h2 className="mt-2 text-xl font-expanded">This game</h2>
            <p className="mt-2 text-sm text-line-dim">
              {type === "doubles" ? "Doubles" : "Singles"} ·{" "}
              {category === "competitive" ? "Competitive" : "Casual"}
            </p>
          </div>

          <div className="p-5">
            <div className="flex flex-col gap-2">
              {([0, 1] as const).map((side) => {
                const team = teams[side];
                const open = size - team.length;
                return (
                  <div
                    key={side}
                    className={cn(
                      "rounded-2xl border p-3",
                      side === 0 ? "border-field/20 bg-field/[0.045]" : "border-ball/20 bg-ball/[0.045]",
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-bold">
                        <span aria-hidden className={cn("size-2 rounded-full", sideDot[side])} />
                        {sideLabel(side)}
                      </span>
                      <span className="text-[0.65rem] text-line-dim tabular-nums">
                        {team.length}/{size}
                      </span>
                    </div>
                    <p className={cn("mt-2 truncate text-sm font-semibold", !team.length && "text-line-dim")}>
                      {firstNames(team) || (size === 1 ? "Add a player" : "Add two players")}
                    </p>
                    {open > 0 && (
                      <p className="mt-0.5 text-[0.65rem] text-line-dim">
                        {open} {open === 1 ? "spot" : "spots"} open
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <dl className="mt-4 divide-y divide-line/8 border-t border-line/10 text-xs">
              <SummaryRow label="Court" value={court?.name ?? "No specific court"} />
              <SummaryRow
                label="Format"
                value={`${format.target} pts · ${format.best_of === 3 ? "Best of 3" : "Single game"}`}
              />
              <SummaryRow label="Scoring" value={format.scoring === "side_out" ? "Side-out" : "Rally"} />
              <SummaryRow label="Serves first" value={sideLabel(first)} />
              <SummaryRow
                label="Keeps score"
                value={
                  !scorerValue || scorerValue === selfId
                    ? "You"
                    : (everyone.find((p) => p.id === scorerValue)?.name ?? "You")
                }
              />
            </dl>
          </div>

          <div className="border-t border-line/10 bg-court-deep/20 p-5">
            {generalError && (
              <p
                role="alert"
                className="mb-3 rounded-xl border border-signal-red/25 bg-signal-red/8 p-3 text-sm leading-relaxed text-signal-red"
              >
                {generalError}
              </p>
            )}
            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              disabled={!complete || (!online && !isOfflineSyncEnabled())}
              loading={create.isPending}
            >
              <Swords className="size-4" aria-hidden />
              {!online && isOfflineSyncEnabled() ? "Create match (Offline)" : "Create match"}
            </Button>
            <p className="mt-2 text-center text-xs leading-relaxed text-line-dim">
              {!online && !isOfflineSyncEnabled()
                ? "Reconnect to create the match."
                : complete
                  ? !online
                    ? "Saved locally — you'll go straight to the offline scorer."
                    : "You'll go straight to the live scorer."
                  : `Add ${size * 2 - everyone.length} more player${size * 2 - everyone.length === 1 ? "" : "s"} to continue.`}
            </p>
          </div>
        </aside>
      </form>
    </PortalPage>
  );
}

function SetupSection({
  title,
  description,
  icon: Icon,
  children,
  className,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={className}>
      <div className="px-4 pt-5 pb-4 sm:px-6">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl border border-field/20 bg-field/8 text-success">
            <Icon className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-bold tracking-[-0.02em] sm:text-lg">{title}</h2>
            <p className="mt-0.5 text-sm leading-relaxed text-line-dim">{description}</p>
          </div>
        </div>
      </div>
      <div className="px-4 pb-5 sm:px-6 sm:pb-6">{children}</div>
    </section>
  );
}

function ChoiceCard({
  selected,
  onClick,
  icon: Icon,
  title,
  note,
}: {
  selected: boolean;
  onClick: () => void;
  icon: LucideIcon;
  title: string;
  note: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "group relative flex min-h-28 flex-col items-start rounded-xl border p-3 text-left transition",
        selected
          ? "border-ball/55 bg-ball/[0.075]"
          : "border-line/12 bg-court-deep/20 hover:border-line/30 hover:bg-court-raised/30",
      )}
    >
      <span className="flex w-full items-center justify-between gap-2">
        <span
          className={cn(
            "grid size-8 shrink-0 place-items-center rounded-lg border",
            selected
              ? "border-ball/30 bg-ball/10 text-accent"
              : "border-line/12 bg-court-raised/45 text-line-dim group-hover:text-line",
          )}
        >
          <Icon className="size-4" aria-hidden />
        </span>
        <span
          aria-hidden
          className={cn(
            "grid size-5 shrink-0 place-items-center rounded-full border",
            selected ? "border-ball bg-ball text-ball-ink" : "border-line/20 text-transparent",
          )}
        >
          {selected && <Check className="size-3.5" strokeWidth={3} />}
        </span>
      </span>
      <span className="mt-2 block text-sm font-semibold">{title}</span>
      <span className="mt-0.5 block text-xs leading-relaxed text-line-dim">{note}</span>
    </button>
  );
}

function MiniChoice({
  selected,
  onClick,
  title,
  note,
}: {
  selected: boolean;
  onClick: () => void;
  title: string;
  note: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "rounded-xl border p-3 text-left transition",
        selected
          ? "border-ball/55 bg-ball/[0.075]"
          : "border-line/12 bg-court-deep/20 hover:border-line/30 hover:bg-court-raised/30",
      )}
    >
      <span className="flex items-start justify-between gap-2">
        <span className={cn("text-sm font-semibold", selected ? "text-line" : "text-line/85")}>{title}</span>
        <span
          aria-hidden
          className={cn(
            "mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border",
            selected ? "border-ball bg-ball text-ball-ink" : "border-line/20 text-transparent",
          )}
        >
          {selected && <Check className="size-3" strokeWidth={3} />}
        </span>
      </span>
      <span className="mt-1 block text-xs leading-relaxed text-line-dim">{note}</span>
    </button>
  );
}

function TeamBuilder({
  side,
  players,
  size,
  exclude,
  onAdd,
  onRemove,
}: {
  side: Side;
  players: PersonRef[];
  size: number;
  exclude: string[];
  onAdd: (player: PersonRef) => void;
  onRemove: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const term = query.trim();
  const deferred = useDeferredValue(term);
  const found = usePlayerDirectory(deferred);
  const settled = deferred === term;
  const results = settled
    ? (found.data ?? []).filter((p) => !exclude.includes(p.id) && !players.some((c) => c.id === p.id))
    : [];
  const searching = term.length >= 2 && (!settled || found.isPending);
  const full = players.length >= size;
  const label = sideLabel(side);

  return (
    <div
      role="group"
      aria-label={`${label} players`}
      className={cn("app-card overflow-hidden border", side === 0 ? "border-field/20" : "border-ball/20")}
    >
      <div
        className={cn(
          "flex items-center justify-between gap-3 border-b px-4 py-3",
          side === 0 ? "border-field/15 bg-field/[0.055]" : "border-ball/15 bg-ball/[0.055]",
        )}
      >
        <span className="flex items-center gap-2 text-sm font-bold">
          <span aria-hidden className={cn("size-2.5 rounded-full", sideDot[side])} />
          {label}
        </span>
        <span
          aria-live="polite"
          className={cn(
            "text-xs font-semibold font-condensed tabular-nums",
            full ? "text-success" : "text-line-dim",
          )}
        >
          {players.length}/{size}
        </span>
      </div>

      <div className="p-4">
        <ul className="flex flex-col gap-2">
          {Array.from({ length: size }, (_, index) => {
            const player = players[index];
            if (!player) {
              return (
                <li
                  key={`empty-${index}`}
                  className="flex min-h-12 items-center gap-3 rounded-xl border border-dashed border-line/15 px-3 text-sm text-line-dim/80"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line/12 bg-court-deep/30">
                    <UserPlus className="size-4" aria-hidden />
                  </span>
                  Open spot
                </li>
              );
            }
            return (
              <li
                key={player.id}
                className="flex min-h-12 items-center gap-2.5 rounded-xl border border-line/10 bg-court-deep/25 p-2 pr-1.5"
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-full border text-[0.62rem] font-bold",
                    side === 0
                      ? "border-field/30 bg-field/10 text-success"
                      : "border-ball/30 bg-ball/10 text-accent",
                  )}
                >
                  {playerInitials(player.name)}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold">{player.name}</span>
                <button
                  type="button"
                  onClick={() => onRemove(player.id)}
                  className="grid size-11 shrink-0 place-items-center rounded-full text-line-dim transition hover:bg-court-raised hover:text-line"
                  aria-label={`Remove ${player.name} from ${label}`}
                >
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>

        {full ? (
          <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-success">
            <Check className="size-3.5" aria-hidden />
            Side complete
          </p>
        ) : (
          <div className="mt-3">
            <label htmlFor={`portal-find-player-${side}`} className="text-xs font-semibold text-line-dim">
              Find a player
            </label>
            <div className="relative mt-1.5">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
                aria-hidden
              />
              <Input
                id={`portal-find-player-${side}`}
                type="search"
                autoComplete="off"
                className="h-11 pl-9 text-sm"
                placeholder="Type a name"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            {term.length < 2 ? (
              <p className="mt-1.5 text-[0.68rem] text-line-dim">Type at least 2 letters to search.</p>
            ) : (
              <div className="mt-2 overflow-hidden rounded-xl border border-line/15 bg-court-deep/45">
                {found.error ? (
                  <p role="alert" className="p-3 text-xs leading-relaxed text-signal-red">
                    {found.error.message}
                  </p>
                ) : searching ? (
                  <div className="flex flex-col gap-2 p-2">
                    <Skeleton className="h-11" />
                    <Skeleton className="h-11" />
                  </div>
                ) : results.length === 0 ? (
                  <p role="status" className="p-3 text-xs leading-relaxed text-line-dim">
                    No players match that name. They need a CourtFlex player profile to be added.
                  </p>
                ) : (
                  <ul className="max-h-56 overflow-y-auto p-1">
                    {results.map((player) => (
                      <li key={player.id}>
                        <button
                          type="button"
                          onClick={() => {
                            onAdd({ id: player.id, name: player.name });
                            setQuery("");
                          }}
                          aria-label={`Add ${player.name} to ${label}`}
                          className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-left transition hover:bg-court-raised/60"
                        >
                          <span
                            aria-hidden
                            className="grid size-8 shrink-0 place-items-center rounded-full border border-line/15 bg-court-raised/50 text-[0.62rem] font-bold text-line-dim"
                          >
                            {playerInitials(player.name)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{player.name}</span>
                            {player.home_city && (
                              <span className="block truncate text-xs text-line-dim">{player.home_city}</span>
                            )}
                          </span>
                          <Plus className="size-4 shrink-0 text-line-dim" aria-hidden />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="text-xs text-line-dim">{label}</dt>
      <dd className="max-w-[58%] truncate text-right text-xs font-semibold text-line">{value}</dd>
    </div>
  );
}
