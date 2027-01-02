import { useMemo, useState } from "react";
import { Link } from "react-router";
import {
  ArrowRight,
  CalendarDays,
  Clock,
  Gauge,
  History,
  MapPin,
  Plus,
  Radio,
  Search,
  ShieldCheck,
  Trophy,
  UserRound,
  X,
} from "lucide-react";
import type { MatchSummary, PersonRef } from "@courtflex/api";
import { useMe, useMyMatches, usePlayerDirectory, pagePath } from "@courtflex/api";
import {
  cn,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  PaginationBar,
  Skeleton,
  usePagination,
} from "@courtflex/ui";
import { gameRules } from "@courtflex/features";
import { sideTone, statusText } from "./MatchPage";

const names = (team: PersonRef[]) => team.map((p) => p.name.split(" ")[0]).join(" & ");

const TZ = "Asia/Manila";

const whenFormat = new Intl.DateTimeFormat("en-PH", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: TZ,
});

/** Where a match comes from: an open play session, a tournament draw, or a club game. */
type MatchSource = "open_play" | "tournament" | "club";

function sourceOf(m: MatchSummary): MatchSource {
  if (m.session) {
    return "open_play";
  }
  if (m.tournament || m.category === "tournament") {
    return "tournament";
  }
  return "club";
}

const sourceLabel: Record<MatchSource, string> = {
  open_play: "Open play",
  tournament: "Tournament",
  club: "Club match",
};

/** The session, tournament round or club game the match belongs to. */
function sourceName(m: MatchSummary): string | null {
  if (m.session) {
    return m.session.title;
  }
  if (m.tournament) {
    return m.tournament.stage ? `${m.tournament.name} · ${m.tournament.stage}` : m.tournament.name;
  }
  return m.category === "competitive" ? "Competitive" : "Casual";
}

function formatText(m: MatchSummary): string {
  const bestOf = m.format.best_of === 3 ? "Best of 3 · " : "";
  const scoring = m.format.scoring === "rally" ? "rally" : "side-out";
  return `${bestOf}${gameRules(m.format)} · ${scoring}`;
}

type SourceFilter = "all" | MatchSource;

const FILTERS: { key: SourceFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "open_play", label: "Open play" },
  { key: "tournament", label: "Tournament" },
  { key: "club", label: "Club" },
];

export function MatchesPage() {
  const q = useMyMatches();
  // A zero would say "nothing here" when the list simply didn't load.
  const countOr = (count: number) => (q.data ? count : "–");
  const me = useMe();
  const uid = me.data?.id;
  const [filter, setFilter] = useState<SourceFilter>("all");
  const [search, setSearch] = useState("");

  const searched = useMemo(() => {
    const all = q.data ?? [];
    const term = search.trim().toLowerCase();
    if (!term) return all;
    return all.filter((m) =>
      [
        ...m.teams[0].map((p) => p.name),
        ...m.teams[1].map((p) => p.name),
        m.court?.name,
        m.venue?.name,
        m.session?.title,
        m.tournament?.name,
        m.scorer?.name,
        m.score,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
  }, [q.data, search]);

  const shown = searched.filter((m) => filter === "all" || sourceOf(m) === filter);
  // Results waiting for me (I'm on the side that confirms).
  const toConfirm = shown.filter(
    (m) => m.awaiting_side !== null && m.teams[m.awaiting_side].some((p) => p.id === uid),
  );
  const live = shown.filter((m) => m.status === "in_progress");
  const upcoming = shown.filter((m) => m.status === "scheduled");
  const done = shown.filter(
    (m) => m.status !== "in_progress" && m.status !== "scheduled" && !toConfirm.includes(m),
  );
  const donePagination = usePagination(done, 10);
  // How many matches each filter holds, so the count sits beside its label.
  const countFor = (key: SourceFilter) =>
    key === "all" ? searched.length : searched.filter((m) => sourceOf(m) === key).length;
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-7">
      <PageHeader
        eyebrow="Every rally counts"
        title="Matches"
        description={
          <>
            Every game you played, are playing, or keep score for, with the open play session, tournament
            round or club game it belongs to.{" "}
            <Link to="/players/me" className="font-semibold text-accent underline underline-offset-4">
              See my stats
            </Link>
          </>
        }
        actions={
          <Link
            to="/matches/new"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-linear-to-b from-ball-bright to-ball px-5 font-semibold text-ball-ink shadow-[0_10px_28px_-14px_rgb(5_150_105/0.6)] transition hover:brightness-105"
          >
            <Plus className="size-4" aria-hidden />
            Log a match
          </Link>
        }
      />

      <MatchPulse
        live={countOr(live.length)}
        pending={countOr(toConfirm.length)}
        upcoming={countOr(upcoming.length)}
        recent={countOr(done.length)}
      />

      {q.isPending ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : q.error ? (
        <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
      ) : q.data.length === 0 ? (
        <EmptyState
          title="No matches yet"
          body="Log one you're about to play, and keep score from your phone. Anyone with the link can watch."
          action={
            <Link
              to="/matches/new"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ball px-4 text-sm font-semibold text-ball-ink transition hover:bg-ball-bright"
            >
              Log a match
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          }
        />
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              className="flex flex-wrap items-center gap-2"
              role="group"
              aria-label="Show matches from one place"
            >
              {FILTERS.map(({ key, label }) => {
                const on = filter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    aria-pressed={on}
                    className={cn(
                      "inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors",
                      on
                        ? "border-ball/45 bg-ball/12 text-accent"
                        : "border-line/15 text-line-dim hover:border-line/30 hover:text-line",
                    )}
                  >
                    {label}
                    <span className="text-xs font-bold tabular-nums opacity-80">{countFor(key)}</span>
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-line-dim"
                aria-hidden="true"
              />
              <Input
                type="search"
                aria-label="Search matches"
                placeholder="Live search player, court, or event..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-10 pr-10 pl-10"
              />
              {search.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-1 grid size-8 -translate-y-1/2 place-items-center rounded-full text-line-dim transition hover:bg-court-raised hover:text-line"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          {shown.length === 0 ? (
            <div className="rounded-2xl border border-line/10 bg-court-surface/45 p-5 text-sm text-line-dim">
              <p>
                {search.trim()
                  ? `No matches matched "${search.trim()}".`
                  : "Nothing in this group yet. Pick another filter to see the rest."}
              </p>
              {search.trim() && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="mt-2 text-xs font-semibold text-accent hover:underline"
                >
                  Clear search
                </button>
              )}
            </div>
          ) : (
            <>
              {toConfirm.length > 0 && (
                <MatchList
                  title="Needs your confirmation"
                  note="Confirm the score if it's right, or dispute it. It's official in 48 hours if no one disputes it."
                  list={toConfirm}
                />
              )}
              {live.length > 0 && <MatchList title="Live now" list={live} />}
              {upcoming.length > 0 && <MatchList title="Ready to start" list={upcoming} />}
              {done.length > 0 && (
                <div>
                  <MatchList title="Recent" list={donePagination.pageItems ?? []} totalCount={done.length} />
                  <PaginationBar
                    page={donePagination.page}
                    totalItems={donePagination.totalItems}
                    pageSize={donePagination.pageSize}
                    onPageChange={donePagination.setPage}
                    itemLabel="matches"
                  />
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

function MatchList({
  title,
  list,
  note,
  totalCount,
}: {
  title: string;
  list: MatchSummary[];
  note?: string;
  totalCount?: number;
}) {
  return (
    <section aria-labelledby={`${title.toLowerCase().replace(/\W+/g, "-")}-h`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id={`${title.toLowerCase().replace(/\W+/g, "-")}-h`} className="text-xl font-expanded">
            {title}
          </h2>
          {note && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-line-dim">{note}</p>}
        </div>
        <span className="shrink-0 rounded-full border border-line/15 px-2.5 py-1 text-xs font-semibold font-condensed text-line-dim tabular-nums">
          {totalCount ?? list.length}
        </span>
      </div>
      <ul className="mt-3 flex flex-col gap-3">
        {list.map((m) => (
          <li key={m.id}>
            <MatchCard m={m} />
          </li>
        ))}
      </ul>
    </section>
  );
}

const sourceIcon = {
  open_play: Radio,
  tournament: Trophy,
  club: MapPin,
} as const;

export function MatchCard({ m }: { m: MatchSummary }) {
  const games = m.score ? m.score.split(", ") : [];
  const live = m.status === "in_progress";
  const waiting = m.awaiting_side !== null;
  const where =
    m.court && m.venue ? `${m.court.name}, ${m.venue.name}` : (m.venue?.name ?? "CourtFlex match");
  const source = sourceOf(m);
  const SourceIcon = sourceIcon[source];
  const name = sourceName(m);
  const playedAt = m.started_at ?? m.ended_at ?? m.created_at;

  return (
    <Link
      to={pagePath("matches", m.id)}
      aria-label={`${names(m.teams[0])} versus ${names(m.teams[1])}. ${statusText[m.status]}. ${sourceLabel[source]}${
        name ? `, ${name}` : ""
      }. Open match.`}
      className="app-card app-card-hover group block overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/10 bg-court-deep/20 px-4 py-2.5 text-xs text-line-dim sm:px-5">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 font-semibold",
            live && "text-line",
            waiting && "text-signal-amber",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "size-1.5 rounded-full",
              live ? "animate-pulse bg-signal-red" : waiting ? "bg-signal-amber" : "bg-line-dim/60",
            )}
          />
          {statusText[m.status]}
        </span>
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-semibold",
              source === "open_play"
                ? "border-ball/35 bg-ball/10 text-accent"
                : source === "tournament"
                  ? "border-success/35 bg-success/10 text-success"
                  : "border-line/20 text-line-dim",
            )}
          >
            <SourceIcon className="size-3" aria-hidden />
            {sourceLabel[source]}
          </span>
          <span className="font-medium">
            {m.match_type === "singles" ? "Singles" : "Doubles"} · {m.category}
          </span>
        </span>
      </div>

      <div className="p-4 sm:p-5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2">
          {([0, 1] as const).map((side) => (
            <div key={side} className="contents">
              <p
                className={cn(
                  "flex min-w-0 items-center gap-2.5 font-semibold",
                  m.winner === side ? "text-line" : m.winner !== null ? "text-line-dim" : "text-line/85",
                )}
              >
                <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", sideTone[side].dot)} />
                <span className="truncate">{names(m.teams[side])}</span>
                {m.winner === side && (
                  <span className="shrink-0 text-2xs font-bold tracking-[0.1em] text-accent uppercase">
                    Won
                  </span>
                )}
              </p>
              <p className="flex justify-end gap-3 text-lg font-condensed tabular-nums">
                {games.length === 0 ? (
                  <span className="text-line-dim">–</span>
                ) : (
                  games.map((g, i) => (
                    <span
                      key={i}
                      className={cn(
                        Number(g.split("-")[side]) > Number(g.split("-")[side === 0 ? 1 : 0])
                          ? "font-semibold text-line"
                          : "text-line-dim",
                      )}
                    >
                      {g.split("-")[side]}
                    </span>
                  ))
                )}
              </p>
            </div>
          ))}
        </div>

        <dl className="mt-4 grid gap-1.5 border-t border-line/10 pt-3 text-xs text-line-dim sm:grid-cols-2">
          {name && (
            <div className="min-w-0 sm:col-span-2">
              <dt className="sr-only">{sourceLabel[source]}</dt>
              <dd className="flex min-w-0 items-center gap-1.5">
                <SourceIcon
                  className={cn(
                    "size-3.5 shrink-0",
                    source === "open_play"
                      ? "text-accent"
                      : source === "tournament"
                        ? "text-success"
                        : "text-line-dim",
                  )}
                  aria-hidden
                />
                <span className="min-w-0 truncate font-semibold text-line/85">
                  {source === "open_play" ? "Session" : source === "tournament" ? "Tournament" : "Played as"}:{" "}
                  {name}
                </span>
              </dd>
            </div>
          )}
          <div className="min-w-0">
            <dt className="sr-only">Court</dt>
            <dd className="flex min-w-0 items-center gap-1.5">
              <MapPin className="size-3.5 shrink-0 text-success" aria-hidden />
              <span className="min-w-0 truncate">{where}</span>
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="sr-only">Played</dt>
            <dd className="flex min-w-0 items-center gap-1.5">
              <Clock className="size-3.5 shrink-0" aria-hidden />
              <span className="min-w-0 truncate">{whenFormat.format(new Date(playedAt))}</span>
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="sr-only">Format</dt>
            <dd className="flex min-w-0 items-center gap-1.5">
              <Gauge className="size-3.5 shrink-0" aria-hidden />
              <span className="min-w-0 truncate">{formatText(m)}</span>
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="sr-only">Scorer</dt>
            <dd className="flex min-w-0 items-center gap-1.5">
              <UserRound className="size-3.5 shrink-0" aria-hidden />
              <span className="min-w-0 truncate">Scorer: {m.scorer.name}</span>
            </dd>
          </div>
        </dl>

        <div className="mt-3 flex items-center justify-end border-t border-line/10 pt-3 text-xs text-line-dim">
          <span className="inline-flex shrink-0 items-center gap-1 font-semibold transition-colors group-hover:text-accent">
            {live ? "Open live match" : "Open match"}
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}

function MatchPulse({
  live,
  pending,
  upcoming,
  recent,
}: {
  live: number | string;
  pending: number | string;
  upcoming: number | string;
  recent: number | string;
}) {
  const items = [
    { label: "Live now", value: live, icon: Radio, tone: "text-signal-red" },
    { label: "Needs you", value: pending, icon: ShieldCheck, tone: "text-signal-amber" },
    { label: "Ready to start", value: upcoming, icon: CalendarDays, tone: "text-accent" },
    { label: "Recent", value: recent, icon: History, tone: "text-line-dim" },
  ] as const;
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Match overview">
      {items.map(({ label, value, icon: Icon, tone }) => (
        <div
          key={label}
          className="relative flex flex-col-reverse justify-center rounded-2xl border border-line/10 bg-court-surface/45 p-3 pl-14"
        >
          <dt className="mt-1 text-2xs leading-tight font-semibold tracking-[0.06em] text-line-dim uppercase min-[380px]:text-2xs">
            <span
              className={cn(
                "absolute top-1/2 left-3 grid size-8 -translate-y-1/2 place-items-center rounded-xl bg-court-deep/35",
                tone,
              )}
            >
              <Icon className="size-4" aria-hidden />
            </span>
            {label}
          </dt>
          <dd className="text-xl leading-none font-extrabold font-condensed tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

// ── Log a match ───────────────────────────────────────────

export function PlayerPicker({
  label,
  chosen,
  onAdd,
  onRemove,
  max,
  exclude,
}: {
  label: string;
  chosen: PersonRef[];
  onAdd: (p: PersonRef) => void;
  onRemove: (id: string) => void;
  max: number;
  exclude: string[];
}) {
  const [q, setQ] = useState("");
  const found = usePlayerDirectory(q);
  const results = (found.data ?? []).filter((p) => !exclude.includes(p.id));
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      <ul className="flex flex-wrap gap-2">
        {chosen.map((p) => (
          <li
            key={p.id}
            className="inline-flex h-11 items-center gap-1 rounded-full border border-line-faint pr-1 pl-4 text-sm font-semibold"
          >
            {p.name}
            <button
              type="button"
              onClick={() => onRemove(p.id)}
              className="grid size-11 place-items-center rounded-full text-line-dim hover:bg-court-raised hover:text-line"
              aria-label={`Remove ${p.name}`}
            >
              <X className="size-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {chosen.length < max && (
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
            aria-hidden
          />
          <Input
            type="search"
            aria-label={`Find a player for ${label}`}
            className="pl-9"
            placeholder="Type a name"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {q.trim().length >= 2 && (
            <ul className="mt-1 overflow-hidden rounded-xl border border-line-faint bg-court-raised">
              {results.length === 0 ? (
                <li className="p-3 text-sm text-line-dim">
                  {found.isPending ? "Searching…" : "No players with that name."}
                </li>
              ) : (
                results.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-court-surface"
                      onClick={() => {
                        onAdd({ id: p.id, name: p.name });
                        setQ("");
                      }}
                    >
                      <span className="font-semibold">{p.name}</span>
                      <span className="text-sm text-line-dim">{p.home_city ?? ""}</span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>
      )}
    </fieldset>
  );
}

export { NewMatchPage } from "./NewMatchPage";
