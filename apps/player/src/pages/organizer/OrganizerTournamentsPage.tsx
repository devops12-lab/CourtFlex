import { useMemo, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Award, ClipboardList, MapPin, Plus, Radio, Search, Trophy, Users, X } from "lucide-react";
import type { TournamentStatus, TournamentSummary } from "@courtflex/api";
import { formatDateShort, formatTime, useHostedTournaments, useMe } from "@courtflex/api";
import { cn, ErrorState, Input, PaginationBar, Skeleton, Tabs, usePagination } from "@courtflex/ui";
import { PageBack } from "../../components/PageBack";

const TZ = "Asia/Manila";

const statusLabels: Record<TournamentStatus, string> = {
  registration: "Taking entries",
  in_progress: "Being played",
  completed: "Finished",
  cancelled: "Cancelled",
};

const statusTone: Record<TournamentStatus, string> = {
  registration: "border-ball/30 bg-ball/10 text-accent",
  in_progress: "border-field/30 bg-field/10 text-success",
  completed: "border-line/15 bg-court-raised/35 text-line-dim",
  cancelled: "border-signal-red/30 bg-signal-red/10 text-signal-red",
};

const formatLabels = {
  single_elimination: "Single elimination",
  round_robin: "Round robin",
  pool_knockout: "Pools, then knockout",
} as const;

const openLabel = {
  registration: "Manage entries",
  in_progress: "Open draw",
  completed: "View results",
  cancelled: "View details",
} as const;

const dayLong = (iso: string) =>
  new Intl.DateTimeFormat("en-PH", { weekday: "short", timeZone: TZ }).format(new Date(iso));
const dayNumber = (iso: string) =>
  new Intl.DateTimeFormat("en-PH", { day: "2-digit", timeZone: TZ }).format(new Date(iso));
const monthShort = (iso: string) =>
  new Intl.DateTimeFormat("en-PH", { month: "short", timeZone: TZ }).format(new Date(iso));

type Filter = "all" | "registration" | "in_progress" | "past";

/** Tournaments this organizer runs. The API only returns the ones they can manage. */
export function OrganizerTournamentsPage() {
  const me = useMe();
  const tournaments = useHostedTournaments();
  const canOrganize = !!me.data?.can_organize;
  const rows = tournaments.data ?? [];
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");

  const searchedRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((t) =>
      [t.name, t.venue?.name, t.host?.name, t.format, t.status, t.match_type]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
  }, [rows, search]);

  const open = searchedRows.filter((t) => t.status === "registration").length;
  const playing = searchedRows.filter((t) => t.status === "in_progress").length;
  const past = searchedRows.filter((t) => t.status === "completed" || t.status === "cancelled").length;
  const entries = rows.reduce((total, t) => total + t.entries_count, 0);

  const visible =
    filter === "all"
      ? searchedRows
      : filter === "past"
        ? searchedRows.filter((t) => t.status === "completed" || t.status === "cancelled")
        : searchedRows.filter((t) => t.status === filter);
  const pagination = usePagination(visible, 10);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col">
      <PageBack to="/organizer" className="mb-0">
        Organizer
      </PageBack>

      <section className="app-hero mt-3" aria-labelledby="organizer-tournaments-h">
        <div className="relative z-10 p-5 sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-ball/25 bg-ball/8 px-2.5 text-[0.62rem] font-bold tracking-[0.12em] text-accent uppercase">
                <Award className="size-3.5" aria-hidden />
                Tournaments
              </span>
              <h1
                id="organizer-tournaments-h"
                className="mt-3 text-2xl leading-[1.06] font-extrabold tracking-[-0.035em] sm:text-4xl"
              >
                Tournaments you run
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-line-dim">
                Only the tournaments your account created or hosts show here. Open one to manage entries, the
                draw, and live scoring.
              </p>
            </div>
            {canOrganize && (
              <Link
                to="/organizer/tournaments/new"
                className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-ball px-5 text-sm font-semibold text-ball-ink shadow-[0_10px_24px_-12px_rgb(5_150_105/0.55)] transition hover:bg-ball-bright active:scale-[0.98] sm:w-auto"
              >
                <Plus className="size-4" aria-hidden />
                New tournament
              </Link>
            )}
          </div>

          {canOrganize && rows.length > 0 && (
            <dl className="mt-5 grid grid-cols-3 gap-2 rounded-2xl border border-line/12 bg-court-deep/25 p-2">
              <HeroStat icon={ClipboardList} label="Taking entries" value={open} />
              <HeroStat icon={Radio} label="Being played" value={playing} live={playing > 0} />
              <HeroStat icon={Users} label="Entries" value={entries} />
            </dl>
          )}
        </div>
      </section>

      {!canOrganize ? (
        <p className="app-panel mt-5 p-5 text-sm text-line-dim sm:mt-6">
          This list is for organizers. Open Tournaments in the player app to register for one.
        </p>
      ) : tournaments.isPending ? (
        <div className="mt-5 grid gap-3 sm:mt-6 xl:grid-cols-2">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-60 rounded-2xl" />
          ))}
        </div>
      ) : tournaments.error ? (
        <div className="mt-5 sm:mt-6">
          <ErrorState message={tournaments.error.message} onRetry={() => tournaments.refetch()} />
        </div>
      ) : rows.length === 0 ? (
        <div className="app-panel mt-5 flex flex-col items-start gap-3 p-5 sm:mt-6">
          <span className="grid size-11 place-items-center rounded-full border border-ball/25 bg-ball/10 text-accent">
            <Trophy className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-lg font-bold tracking-[-0.02em] sm:text-xl">No tournaments yet</h2>
            <p className="mt-1 max-w-prose text-sm leading-relaxed text-line-dim">
              Run one at a venue you manage or for your club. The draw is seeded by rating and every match is
              scored live.
            </p>
          </div>
          <Link
            to="/organizer/tournaments/new"
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line/20 px-4 text-sm font-semibold text-line transition hover:border-line/35"
          >
            <Plus className="size-4" aria-hidden />
            New tournament
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-5 flex flex-col gap-2 sm:mt-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-md">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-line-dim"
                aria-hidden="true"
              />
              <Input
                type="search"
                aria-label="Search hosted tournaments"
                placeholder="Live search tournaments by name, venue, or format..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-11 pr-10 pl-10"
              />
              {search.trim().length > 0 && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-full text-line-dim transition hover:bg-court-raised hover:text-line"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            <span className="text-xs font-medium text-line-dim tabular-nums">
              Latest first · {visible.length} {visible.length === 1 ? "tournament" : "tournaments"}
            </span>
          </div>

          <Tabs<Filter>
            className="mt-4"
            label="Tournament status"
            value={filter}
            onChange={setFilter}
            items={[
              { value: "all", label: "All", count: searchedRows.length },
              { value: "registration", label: "Entries open", count: open },
              { value: "in_progress", label: "Live", count: playing },
              { value: "past", label: "Past", count: past },
            ]}
          >
            {() =>
              visible.length === 0 ? (
                search.trim().length > 0 ? (
                  <div className="app-panel flex flex-col items-start gap-2 p-5 text-sm text-line-dim">
                    <p className="font-semibold text-line">No tournaments matched "{search.trim()}"</p>
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      className="text-xs font-semibold text-accent hover:underline"
                    >
                      Clear search
                    </button>
                  </div>
                ) : (
                  <FilterEmpty filter={filter} />
                )
              ) : (
                <>
                  <ul className="grid gap-3 xl:grid-cols-2">
                    {(pagination.pageItems ?? []).map((t) => (
                      <li key={t.id} className="min-w-0">
                        <TournamentCard t={t} />
                      </li>
                    ))}
                  </ul>
                  <PaginationBar
                    page={pagination.page}
                    totalItems={pagination.totalItems}
                    pageSize={pagination.pageSize}
                    onPageChange={pagination.setPage}
                    itemLabel="tournaments"
                  />
                </>
              )
            }
          </Tabs>
        </>
      )}
    </div>
  );
}

function HeroStat({
  icon: Icon,
  label,
  value,
  live,
}: {
  icon: typeof ClipboardList;
  label: string;
  value: number;
  live?: boolean;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-line/10 bg-court-surface/35 px-3 py-2.5">
      <dt className="flex min-h-6 items-start gap-1.5 text-[0.56rem] leading-[1.3] font-bold tracking-[0.12em] text-line-dim uppercase">
        {live ? (
          <span aria-hidden className="mt-1 size-1.5 shrink-0 animate-pulse rounded-full bg-field" />
        ) : (
          <Icon className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />
        )}
        <span>{label}</span>
      </dt>
      <dd
        className={cn(
          "mt-1.5 text-2xl leading-none font-extrabold font-condensed tabular-nums",
          live && "text-success",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function FilterEmpty({ filter }: { filter: Filter }) {
  const copy = {
    registration: {
      title: "Nothing taking entries",
      body: "Tournaments open for registration will show up here.",
    },
    in_progress: {
      title: "No tournaments on court",
      body: "Started tournaments stay here while they're being played.",
    },
    past: {
      title: "Nothing in the books yet",
      body: "Finished and cancelled tournaments are kept here for reference.",
    },
    all: { title: "No tournaments here yet", body: "Run one to get started." },
  }[filter];

  return (
    <div className="app-panel flex flex-col items-start gap-3 p-5">
      <span className="grid size-11 place-items-center rounded-full border border-line/15 bg-court-deep/30 text-line-dim">
        <Trophy className="size-5" aria-hidden />
      </span>
      <div>
        <h2 className="text-lg font-bold tracking-[-0.02em] sm:text-xl">{copy.title}</h2>
        <p className="mt-1 max-w-prose text-sm leading-relaxed text-line-dim">{copy.body}</p>
      </div>
    </div>
  );
}

function TournamentCard({ t }: { t: TournamentSummary }) {
  const fill = t.capacity > 0 ? Math.min((t.entries_count / t.capacity) * 100, 100) : 0;
  const full = t.capacity > 0 && t.entries_count >= t.capacity;
  const noun = t.match_type === "doubles" ? "teams" : "players";
  const spots = Math.max(t.capacity - t.entries_count, 0);
  const fillHint = full
    ? "Full"
    : t.status === "registration"
      ? `${spots} spots left`
      : t.status === "in_progress"
        ? "Registration closed"
        : "Final field";
  const live = t.status === "in_progress";

  return (
    <Link
      to={`/organizer/tournaments/${t.slug}`}
      className={cn(
        "app-card app-card-hover group flex h-full flex-col overflow-hidden p-4 sm:p-5",
        live && "border-field/30",
      )}
    >
      <div className="flex items-start gap-3.5 sm:gap-4">
        <span
          aria-hidden
          className="flex w-14 shrink-0 flex-col items-center justify-center rounded-xl border border-line/12 bg-court-deep/35 py-2"
        >
          <span className="text-[0.56rem] font-bold tracking-[0.14em] text-accent uppercase">
            {dayLong(t.starts_at)}
          </span>
          <span className="text-2xl leading-none font-extrabold font-condensed">
            {dayNumber(t.starts_at)}
          </span>
          <span className="mt-0.5 text-[0.6rem] text-line-dim">{monthShort(t.starts_at)}</span>
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[0.64rem] font-bold",
                statusTone[t.status],
              )}
            >
              {live && <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-field" />}
              {statusLabels[t.status]}
            </span>
            <span className="inline-flex h-6 items-center rounded-full border border-line/15 bg-court-deep/30 px-2.5 text-[0.64rem] font-semibold text-line-dim">
              {t.match_type === "singles" ? "Singles" : "Doubles"} · {formatLabels[t.format]}
            </span>
          </div>
          <h2 className="mt-2 text-lg leading-snug font-bold tracking-[-0.02em] group-hover:text-accent sm:text-xl">
            {t.name}
          </h2>
          <p className="mt-1 text-sm text-line-dim">
            {formatDateShort(t.starts_at, TZ)} · {formatTime(t.starts_at, TZ)}
          </p>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Users className="size-3.5 text-success" aria-hidden />
            {t.entries_count} of {t.capacity} {noun}
          </span>
          <span className={cn("text-line-dim", full && "text-signal-amber")}>{fillHint}</span>
        </div>
        <div
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-court-raised"
          role="progressbar"
          aria-label={`${t.entries_count} of ${t.capacity} ${noun} entered`}
          aria-valuemin={0}
          aria-valuemax={t.capacity}
          aria-valuenow={t.entries_count}
        >
          <span
            className={cn("block h-full rounded-full", full ? "bg-signal-amber" : "bg-field")}
            style={{ width: `${fill}%` }}
          />
        </div>
      </div>

      {t.champion && (
        <div className="mt-3 flex min-w-0 items-center gap-2 rounded-xl border border-ball/25 bg-ball/8 px-3 py-2 text-xs">
          <Trophy className="size-3.5 shrink-0 text-accent" aria-hidden />
          <span className="shrink-0 font-bold tracking-[0.1em] text-accent uppercase">Champion</span>
          <span className="min-w-0 truncate font-semibold text-line">{t.champion.name}</span>
        </div>
      )}

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line/10 pt-3 text-xs text-line-dim">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{t.venue.name}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5 font-semibold transition-colors group-hover:text-accent">
          {openLabel[t.status]}
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      </div>
    </Link>
  );
}
