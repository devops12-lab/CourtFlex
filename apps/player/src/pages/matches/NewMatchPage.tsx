import { useDeferredValue, useState, type ReactNode } from "react";
import { useNavigate, useSearchParams } from "react-router";
import type { LucideIcon } from "lucide-react";
import {
  Check,
  ClipboardList,
  MapPin,
  Play,
  Plus,
  Radio,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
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
import { PageBack } from "../../components/PageBack";
import { sideTone } from "./MatchPage";

type MatchType = "singles" | "doubles";
type MatchCategory = "casual" | "competitive";

const typeOptions: Array<{
  value: MatchType;
  label: string;
  note: string;
  icon: LucideIcon;
}> = [
  { value: "doubles", label: "Doubles", note: "Two players a side", icon: Users },
  { value: "singles", label: "Singles", note: "One player a side", icon: UserRound },
];

const categoryOptions: Array<{
  value: MatchCategory;
  label: string;
  note: string;
  icon: LucideIcon;
}> = [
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

export function NewMatchPage() {
  const me = useMe();
  const navigate = useNavigate();
  const create = useCreateMatch();
  const online = useOnline();
  const [params] = useSearchParams();

  const self = me.data ? { id: me.data.id, name: me.data.name } : null;
  const selfId = self?.id;
  // Staff accounts without a player profile keep score; they don't play.
  const plays = !!me.data?.has_player_profile;
  const staffVenues = me.data?.memberships ?? [];
  const [venueId, setVenueId] = useState(params.get("venue") ?? "");
  const [courtId, setCourtId] = useState("");
  const [courtName, setCourtName] = useState("");
  const [type, setType] = useState<MatchType>("doubles");
  const [category, setCategory] = useState<MatchCategory>("casual");
  const [teams, setTeams] = useState<[PersonRef[], PersonRef[]]>([
    self && plays && !params.get("venue") ? [self] : [],
    [],
  ]);
  const [format, setFormat] = useState<MatchFormat>({ ...defaultFormat });
  const [first, setFirst] = useState<Side>(0);
  const [scorer, setScorer] = useState(selfId ?? "");

  const size = type === "singles" ? 1 : 2;
  const everyone = [...teams[0], ...teams[1]];
  const complete = teams[0].length === size && teams[1].length === size;
  const err = create.error instanceof ApiError ? create.error : null;
  const venue = staffVenues.find((v) => v.club_id === venueId);
  const venueName = venue?.club_name ?? "";
  // If the chosen scorekeeper is no longer in the match, fall back to the creator.
  const scorerValue =
    scorer && (scorer === selfId || everyone.some((p) => p.id === scorer)) ? scorer : (selfId ?? "");
  const scorerName =
    !scorerValue || scorerValue === selfId
      ? "You"
      : (everyone.find((p) => p.id === scorerValue)?.name ?? "You");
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
    <div className="mx-auto w-full max-w-6xl">
      <PageBack to="/matches">Matches</PageBack>
      <PageHeader
        eyebrow={
          <>
            <Radio className="size-3.5" aria-hidden />
            Live scorer
          </>
        }
        title="Log a match"
        description="Set the sides, choose how you're playing, then keep every rally from your phone. Anyone with the link can follow along."
      />

      <form
        noValidate
        className="mt-6 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_21rem] xl:gap-6"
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
            { onSuccess: (m) => navigate(`/matches/${m.id}`) },
          );
        }}
      >
        <div className="app-panel overflow-hidden">
          <SetupSection
            step="01"
            eyebrow="The game"
            title="What are you playing?"
            description="Pick the shape of the game and whether this result should count toward ratings."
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
                : "Casual matches go in your history but don't change ratings."}
            </p>

            {staffVenues.length > 0 && (
              <div className="mt-5 border-t border-line/10 pt-5">
                <div className="flex items-start gap-2">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
                  <div>
                    <p className="text-sm font-semibold">Playing at a venue?</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-line-dim">
                      Optional. Tagging the court helps players find the game later.
                    </p>
                  </div>
                </div>
                <div className={cn("mt-3 grid gap-4", venueId && "sm:grid-cols-2")}>
                  <Field label="Venue">
                    {(p) => (
                      <Select
                        {...p}
                        value={venueId}
                        onChange={(e) => {
                          setVenueId(e.target.value);
                          setCourtId("");
                          setCourtName("");
                        }}
                      >
                        <option value="">Not on a venue court</option>
                        {staffVenues.map((v) => (
                          <option key={v.club_id} value={v.club_id}>
                            {v.club_name}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                  {venueId && (
                    <CourtSelect
                      clubId={venueId}
                      value={courtId}
                      onChange={(id, name) => {
                        setCourtId(id);
                        setCourtName(name);
                      }}
                      error={err?.field("court_id")}
                    />
                  )}
                </div>
              </div>
            )}
          </SetupSection>

          <SetupSection
            step="02"
            eyebrow="Players"
            title="Who's on court?"
            description="Search by name and add each player to a side. Singles takes one per side; doubles takes two."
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
                  selfId={selfId}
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
            step="03"
            eyebrow="Format"
            title="Set the pace"
            description="The scorer uses these rules for every point, game and match."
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
                          ? "border-ball/55 bg-ball/[0.075] shadow-[0_12px_30px_-24px_rgb(252_191_14/0.8)]"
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
            step="04"
            eyebrow="Serve & score"
            title="Start it clean"
            description="Choose who serves first and who holds the scoreboard. You can change the scorekeeper later."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <fieldset>
                <legend className="text-sm font-semibold">Serves first</legend>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {([0, 1] as const).map((side) => (
                    <ServeChoice
                      key={side}
                      side={side}
                      selected={first === side}
                      onClick={() => setFirst(side)}
                      team={teams[side]}
                    />
                  ))}
                </div>
              </fieldset>

              <Field
                label="Who keeps score?"
                hint="Must be you or a player in this match."
                error={err?.field("scorer_id")}
              >
                {(p) => (
                  <Select {...p} value={scorerValue} onChange={(e) => setScorer(e.target.value)}>
                    {self && <option value={self.id}>Me</option>}
                    {everyone
                      .filter((p) => p.id !== selfId)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </Select>
                )}
              </Field>
            </div>
          </SetupSection>
        </div>

        <MatchSummary
          teams={teams}
          size={size}
          type={type}
          category={category}
          format={format}
          first={first}
          scorerName={scorerName}
          venueName={venueName}
          courtName={courtName}
          complete={complete}
          online={online}
          pending={create.isPending}
          error={generalError}
          className="xl:sticky xl:top-24"
        />
      </form>
    </div>
  );
}

function SetupSection({
  step,
  eyebrow,
  title,
  description,
  children,
  className,
}: {
  step: string;
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={className}>
      <div className="px-4 pt-5 pb-4 sm:px-6">
        <div className="flex items-start gap-3">
          <span
            aria-hidden
            className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full border border-ball/25 bg-ball/10 text-[0.68rem] font-bold text-accent tabular-nums"
          >
            {step}
          </span>
          <div className="min-w-0">
            <p className="app-eyebrow">{eyebrow}</p>
            <h2 className="mt-1 text-lg font-bold tracking-[-0.02em] sm:text-xl">{title}</h2>
            <p className="mt-1 text-sm leading-relaxed text-line-dim">{description}</p>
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
          ? "border-ball/55 bg-ball/[0.075] shadow-[0_12px_30px_-24px_rgb(252_191_14/0.8)]"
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
          ? "border-ball/55 bg-ball/[0.075] shadow-[0_12px_30px_-24px_rgb(252_191_14/0.8)]"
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

function ServeChoice({
  side,
  selected,
  onClick,
  team,
}: {
  side: Side;
  selected: boolean;
  onClick: () => void;
  team: PersonRef[];
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "rounded-xl border p-3 text-left transition",
        selected
          ? side === 0
            ? "border-field/55 bg-field/[0.075]"
            : "border-ball/55 bg-ball/[0.075]"
          : "border-line/12 bg-court-deep/20 hover:border-line/30 hover:bg-court-raised/30",
      )}
    >
      <span className="flex items-center gap-2">
        <span aria-hidden className={cn("size-2 shrink-0 rounded-full", sideTone[side].dot)} />
        <span className="text-sm font-semibold">{sideLabel(side)}</span>
        {selected && <Check className={cn("ml-auto size-3.5", sideTone[side].text)} aria-hidden />}
      </span>
      <span className="mt-1 block truncate text-xs text-line-dim">
        {firstNames(team) || "No players yet"}
      </span>
    </button>
  );
}

function TeamBuilder({
  side,
  players,
  size,
  exclude,
  selfId,
  onAdd,
  onRemove,
}: {
  side: Side;
  players: PersonRef[];
  size: number;
  exclude: string[];
  selfId: string | undefined;
  onAdd: (player: PersonRef) => void;
  onRemove: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const term = query.trim();
  const deferred = useDeferredValue(term);
  const found = usePlayerDirectory(deferred);
  const settled = deferred === term;
  const results = settled
    ? (found.data ?? []).filter(
        (p) => !exclude.includes(p.id) && !players.some((chosen) => chosen.id === p.id),
      )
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
          <span aria-hidden className={cn("size-2.5 rounded-full", sideTone[side].dot)} />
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
                <PlayerMark name={player.name} side={side} />
                <span className="flex min-w-0 flex-1 items-center gap-1.5">
                  <span className="truncate text-sm font-semibold">{player.name}</span>
                  {player.id === selfId && (
                    <span className="shrink-0 rounded-full bg-ball/12 px-1.5 py-0.5 text-[0.58rem] font-bold tracking-[0.06em] text-accent uppercase">
                      You
                    </span>
                  )}
                </span>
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
            <label htmlFor={`find-player-${side}`} className="text-xs font-semibold text-line-dim">
              Find a player
            </label>
            <div className="relative mt-1.5">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
                aria-hidden
              />
              <Input
                id={`find-player-${side}`}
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
                    No players match that name. Check the spelling, or add them after they join.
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
                          <PlayerMark name={player.name} />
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

function PlayerMark({ name, side }: { name: string; side?: Side }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-full border text-[0.62rem] font-bold",
        side === 0
          ? "border-field/30 bg-field/10 text-success"
          : side === 1
            ? "border-ball/30 bg-ball/10 text-accent"
            : "border-line/15 bg-court-raised/50 text-line-dim",
      )}
    >
      {playerInitials(name)}
    </span>
  );
}

function MatchSummary({
  teams,
  size,
  type,
  category,
  format,
  first,
  scorerName,
  venueName,
  courtName,
  complete,
  online,
  pending,
  error,
  className,
}: {
  teams: [PersonRef[], PersonRef[]];
  size: number;
  type: MatchType;
  category: MatchCategory;
  format: MatchFormat;
  first: Side;
  scorerName: string;
  venueName: string;
  courtName: string;
  complete: boolean;
  online: boolean;
  pending: boolean;
  error: string | null;
  className?: string;
}) {
  const rosterCount = teams[0].length + teams[1].length;
  const missing = size * 2 - rosterCount;
  const fill = Math.round((rosterCount / (size * 2)) * 100);
  const venueLabel = venueName ? (courtName ? `${courtName}, ${venueName}` : venueName) : "";

  return (
    <aside aria-label="Match summary" className={cn("app-panel overflow-hidden", className)}>
      <div className="border-b border-line/10 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="app-eyebrow">Match card</p>
            <h2 className="mt-2 text-xl font-expanded">Your game</h2>
          </div>
          <span
            className={cn(
              "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[0.65rem] font-bold",
              complete
                ? "border-field/35 bg-field/10 text-success"
                : "border-line/15 bg-court-raised/35 text-line-dim",
            )}
          >
            <span
              aria-hidden
              className={cn("size-1.5 rounded-full", complete ? "bg-field" : "bg-line-dim/60")}
            />
            {complete ? "Ready" : "Setup"}
          </span>
        </div>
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
                    <span aria-hidden className={cn("size-2 rounded-full", sideTone[side].dot)} />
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

        <div className="mt-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold">Roster</span>
            <span className="text-line-dim tabular-nums">
              {rosterCount}/{size * 2}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Players added"
            aria-valuemin={0}
            aria-valuemax={size * 2}
            aria-valuenow={rosterCount}
            className="mt-2 h-1.5 overflow-hidden rounded-full bg-court-deep/70"
          >
            <div
              className="h-full rounded-full bg-linear-to-r from-field to-ball transition-[width] duration-300"
              style={{ width: `${fill}%` }}
            />
          </div>
        </div>

        <dl className="mt-4 divide-y divide-line/8 border-t border-line/10">
          <SummaryRow
            icon={Target}
            label="Format"
            value={`${format.target} pts · ${format.best_of === 3 ? "Best of 3" : "Single game"}`}
          />
          <SummaryRow
            icon={Sparkles}
            label="Scoring"
            value={format.scoring === "side_out" ? "Side-out" : "Rally"}
          />
          <SummaryRow
            icon={Play}
            label="Serves first"
            value={
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className={cn("size-1.5 rounded-full", sideTone[first].dot)} />
                {sideLabel(first)}
              </span>
            }
          />
          <SummaryRow icon={ClipboardList} label="Keeps score" value={scorerName} />
          {venueLabel && <SummaryRow icon={MapPin} label="Court" value={venueLabel} />}
        </dl>
      </div>

      <div className="border-t border-line/10 bg-court-deep/20 p-5">
        {error && (
          <p
            role="alert"
            className="mb-3 rounded-xl border border-signal-red/25 bg-signal-red/8 p-3 text-sm leading-relaxed text-signal-red"
          >
            {error}
          </p>
        )}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          disabled={!complete || (!online && !isOfflineSyncEnabled())}
          loading={pending}
        >
          <Play className="size-4" aria-hidden />
          {!online && isOfflineSyncEnabled() ? "Create match (Offline)" : "Create match"}
        </Button>
        <p className="mt-2 text-center text-xs leading-relaxed text-line-dim">
          {!online && !isOfflineSyncEnabled()
            ? "Reconnect to create the match."
            : complete
              ? !online
                ? "Saved locally — you'll go straight to the offline scorer."
                : "You'll go straight to the live scorer."
              : `Add ${missing} more ${missing === 1 ? "player" : "players"} to continue.`}
        </p>
        <div className="mt-3 flex items-center justify-center gap-1.5 border-t border-line/8 pt-3 text-[0.65rem] text-line-dim">
          <Radio className="size-3.5 shrink-0 text-accent" aria-hidden />
          Anyone with the link can watch.
        </div>
      </div>
    </aside>
  );
}

function SummaryRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="flex items-center gap-2 text-xs text-line-dim">
        <Icon className="size-3.5 shrink-0" aria-hidden />
        {label}
      </dt>
      <dd className="max-w-[58%] truncate text-right text-xs font-semibold text-line">{value}</dd>
    </div>
  );
}

function CourtSelect({
  clubId,
  value,
  onChange,
  error,
}: {
  clubId: string;
  value: string;
  onChange: (id: string, name: string) => void;
  error?: string;
}) {
  const courts = useCourts(clubId);
  const active = courts.data?.filter((c) => c.status === "active") ?? [];

  return (
    <Field
      label="Court"
      hint={
        courts.isPending
          ? "Loading courts…"
          : active.length === 0
            ? "No active courts listed. You can still log the match."
            : "Optional, but helpful for players."
      }
      error={error}
    >
      {(p) => (
        <Select
          {...p}
          value={value}
          disabled={courts.isPending}
          onChange={(e) => onChange(e.target.value, active.find((c) => c.id === e.target.value)?.name ?? "")}
        >
          <option value="">{courts.isPending ? "Loading courts…" : "No specific court"}</option>
          {active.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}
