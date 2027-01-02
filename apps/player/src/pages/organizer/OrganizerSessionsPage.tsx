import { useMemo, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, CalendarPlus, MapPin, Radio, Search, Trophy, Users, X } from "lucide-react";
import type { OpenPlaySession, SessionStatus } from "@courtflex/api";
import { formatMoney, formatTime, useMe, useSessions, pagePath } from "@courtflex/api";
import { OpenPlayGuide, sessionTypeLabels } from "@courtflex/features";
import { cn, ErrorState, Input, PaginationBar, Skeleton, usePagination } from "@courtflex/ui";
import { PageBack } from "../../components/PageBack";

const TZ = "Asia/Manila";

const statusLabels: Record<SessionStatus, string> = {
  pending_approval: "Waiting for the venue",
  published: "Open",
  live: "Live now",
  completed: "Finished",
  cancelled: "Cancelled",
  rejected: "Turned down",
};

const statusTone: Record<SessionStatus, string> = {
  pending_approval: "border-signal-amber/30 bg-signal-amber/10 text-signal-amber",
  published: "border-ball/30 bg-ball/10 text-accent",
  live: "border-field/30 bg-field/10 text-success",
  completed: "border-line/15 bg-court-raised/35 text-line-dim",
  cancelled: "border-signal-red/30 bg-signal-red/10 text-signal-red",
  rejected: "border-signal-red/30 bg-signal-red/10 text-signal-red",
};

const openLabel: Record<SessionStatus, string> = {
  pending_approval: "View session",
  published: "Open console",
  live: "Open console",
  completed: "View session",
  cancelled: "View session",
  rejected: "View session",
};

const dayLong = (iso: string) =>
  new Intl.DateTimeFormat("en-PH", { weekday: "short", timeZone: TZ }).format(new Date(iso));
const dayNumber = (iso: string) =>
  new Intl.DateTimeFormat("en-PH", { day: "2-digit", timeZone: TZ }).format(new Date(iso));
const monthShort = (iso: string) =>
  new Intl.DateTimeFormat("en-PH", { month: "short", timeZone: TZ }).format(new Date(iso));

type Filter = "all" | "published" | "live" | "closed";

/** Open play the organizer runs: only their own sessions, latest first. */
export function OrganizerSessionsPage() {
  const me = useMe();
  const sessions = useSessions({ scope: "hosted" });
  const canOrganize = !!me.data?.can_organize;
  const rows = sessions.data ?? [];
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");

  const searchedRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((s) => {
      const haystack = [
        s.title,
        s.venue.name,
        s.organizer.name,
        s.skill_level,
        s.session_type,
        ...s.courts.map((c) => c.name),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [rows, search]);

  const open = searchedRows.filter((s) => s.status === "published").length;
  const live = searchedRows.filter((s) => s.status === "live").length;
  const waiting = searchedRows.filter((s) => s.status === "pending_approval").length;
  const closed = searchedRows.filter(
    (s) => s.status === "completed" || s.status === "cancelled" || s.status === "rejected",
  ).length;
  const visible =
    filter === "all"
      ? searchedRows
      : filter === "closed"
        ? searchedRows.filter(
            (s) => s.status === "completed" || s.status === "cancelled" || s.status === "rejected",
          )
        : searchedRows.filter((s) => s.status === filter);
  const pagination = usePagination(visible, 10);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col">
      <PageBack to="/organizer" className="mb-0">
        Organizer
      </PageBack>

      <section className="app-hero mt-3" aria-labelledby="organizer-sessions-h">
        <div className="relative z-10 p-5 sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-ball/25 bg-ball/8 px-2.5 text-2xs font-bold tracking-[0.12em] text-accent uppercase">
                <Trophy className="size-3.5" aria-hidden />
                Open play
              </span>
              <h1
                id="organizer-sessions-h"
                className="mt-3 text-2xl leading-[1.06] font-extrabold tracking-[-0.035em] sm:text-4xl"
              >
                Open play you run
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-line-dim">
                Only the sessions your account hosts or organizes show here. Open one to check players in and
                run the live queue.
              </p>
            </div>
            {canOrganize && (
              <Link
                to="/organizer/sessions/new"
                data-guide="New session"
                className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 rounded-full bg-ball px-5 text-sm font-semibold text-ball-ink shadow-[0_10px_24px_-12px_rgb(5_150_105/0.55)] transition hover:bg-ball-bright active:scale-[0.98] sm:w-auto"
              >
                <CalendarPlus className="size-4" aria-hidden />
                Host a session
              </Link>
            )}
          </div>

          {canOrganize && rows.length > 0 && (
            <dl className="mt-5 grid gap-2 rounded-2xl border border-line/12 bg-court-deep/25 p-2 sm:grid-cols-3">
              <HeroStat icon={CalendarPlus} label="Upcoming" value={open} />
              <HeroStat icon={Radio} label="Live now" value={live} live={live > 0} />
              <HeroStat icon={Users} label="Waiting" value={waiting} />
            </dl>
          )}
        </div>
      </section>

      {canOrganize && <OpenPlayGuide page="list" role="organizer" />}

      {!canOrganize ? (
        <p className="app-panel mt-5 p-5 text-sm text-line-dim sm:mt-6">
          This list is for organizers. Open any session from Open play in the player app to join it.
        </p>
      ) : sessions.isPending ? (
        <div className="mt-5 grid gap-3 sm:mt-6 xl:grid-cols-2">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-60 rounded-2xl" />
          ))}
        </div>
      ) : sessions.error ? (
        <div className="mt-5 sm:mt-6">
          <ErrorState message={sessions.error.message} onRetry={() => sessions.refetch()} />
        </div>
      ) : rows.length === 0 ? (
        <div className="app-panel mt-5 flex flex-col items-start gap-3 p-5 sm:mt-6">
          <span className="grid size-11 place-items-center rounded-full border border-ball/25 bg-ball/10 text-accent">
            <Trophy className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-lg font-bold tracking-[-0.02em] sm:text-xl">No sessions yet</h2>
            <p className="mt-1 max-w-prose text-sm leading-relaxed text-line-dim">
              Host open play at a venue that takes community sessions. Players register, you check them in.
            </p>
          </div>
          <Link
            to="/organizer/sessions/new"
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line/20 px-4 text-sm font-semibold text-line transition hover:border-line/35"
          >
            <CalendarPlus className="size-4" aria-hidden />
            Host a session
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-5 flex flex-col gap-3 sm:mt-6 sm:flex-row sm:items-center sm:justify-between">
            <SessionFilters
              filter={filter}
              onChange={setFilter}
              counts={{
                all: searchedRows.length,
                published: open,
                live,
                closed,
              }}
            />
            <div data-guide="search" className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-line-dim"
                aria-hidden="true"
              />
              <Input
                type="search"
                aria-label="Search hosted sessions"
                placeholder="Live search sessions or venues..."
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
          </div>
          {visible.length === 0 ? (
            <div className="mt-4">
              {search.trim().length > 0 ? (
                <div className="app-panel flex flex-col items-start gap-2 p-5 text-sm text-line-dim">
                  <p className="font-semibold text-line">No sessions matched "{search.trim()}"</p>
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
              )}
            </div>
          ) : (
            <>
              <ul data-guide="session list" className="mt-4 grid gap-3 sm:mt-5 xl:grid-cols-2">
                {(pagination.pageItems ?? []).map((s) => (
                  <li key={s.id} className="min-w-0">
                    <SessionCard session={s} />
                  </li>
                ))}
              </ul>
              <PaginationBar
                page={pagination.page}
                totalItems={pagination.totalItems}
                pageSize={pagination.pageSize}
                onPageChange={pagination.setPage}
                itemLabel="sessions"
              />
            </>
          )}
        </>
      )}
    </div>
  );
}

function SessionFilters({
  filter,
  onChange,
  counts,
}: {
  filter: Filter;
  onChange: (filter: Filter) => void;
  counts: Record<Filter, number>;
}) {
  const items: Array<{ value: Filter; label: string }> = [
    { value: "all", label: "All" },
    { value: "published", label: "Open" },
    { value: "live", label: "Live" },
    { value: "closed", label: "Closed" },
  ];

  return (
    <div
      className="flex w-full gap-1 rounded-2xl border border-line-faint/80 bg-court-surface/65 p-1.5 shadow-[0_12px_36px_-30px_rgb(0_0_0/0.9)] sm:w-fit sm:rounded-full"
      role="group"
      data-guide="session filters"
      aria-label="Filter sessions"
    >
      {items.map((item) => {
        const selected = filter === item.value;
        return (
          <button
            key={item.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(item.value)}
            className={cn(
              "inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-[background-color,color,box-shadow] duration-200 sm:h-10 sm:flex-none sm:px-3.5 sm:text-sm",
              selected
                ? "bg-line text-court-deep shadow-[0_4px_14px_-8px_rgb(0_0_0/0.8)]"
                : "text-line-dim hover:bg-court-raised/60 hover:text-line",
            )}
          >
            {item.label}
            <span
              className={cn(
                "text-[0.7rem] font-condensed",
                selected ? "text-court-deep/65" : "text-line-dim",
              )}
              aria-label={`, ${counts[item.value]}`}
            >
              {counts[item.value]}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function HeroStat({
  icon: Icon,
  label,
  value,
  live,
}: {
  icon: typeof CalendarPlus;
  label: string;
  value: number;
  live?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-line/10 bg-court-surface/45 px-3 py-2.5 sm:block">
      <dt className="flex items-center gap-1.5 text-2xs leading-tight font-bold tracking-[0.1em] text-line-dim uppercase">
        {live ? (
          <span aria-hidden className="size-1.5 shrink-0 animate-pulse rounded-full bg-field" />
        ) : (
          <Icon className="size-3.5 shrink-0 text-success" aria-hidden />
        )}
        <span className="truncate">{label}</span>
      </dt>
      <dd
        className={cn(
          "text-2xl leading-none font-extrabold font-condensed tabular-nums sm:mt-1.5",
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
    published: {
      title: "Nothing open right now",
      body: "Published sessions waiting for players will show up here.",
    },
    live: {
      title: "No session on court",
      body: "Started sessions stay here while the queue is running.",
    },
    closed: {
      title: "Nothing closed yet",
      body: "Cancelled and finished sessions are kept here for reference.",
    },
    all: { title: "No sessions here yet", body: "Host one to get started." },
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

function SessionCard({ session }: { session: OpenPlaySession }) {
  const fill = session.capacity > 0 ? Math.min((session.registered_count / session.capacity) * 100, 100) : 0;
  const full = session.capacity > 0 && session.registered_count >= session.capacity;
  const live = session.status === "live";

  return (
    <Link
      to={`/organizer${pagePath("sessions", session.id)}/run`}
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
          <span className="text-2xs font-bold tracking-[0.14em] text-accent uppercase">
            {dayLong(session.starts_at)}
          </span>
          <span className="text-2xl leading-none font-extrabold font-condensed">
            {dayNumber(session.starts_at)}
          </span>
          <span className="mt-0.5 text-2xs text-line-dim">{monthShort(session.starts_at)}</span>
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={cn(
                "inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-2xs font-bold",
                statusTone[session.status],
              )}
            >
              {live && <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-field" />}
              {statusLabels[session.status]}
            </span>
            <span className="inline-flex h-6 items-center rounded-full border border-line/15 bg-court-deep/30 px-2.5 text-2xs font-semibold text-line-dim">
              {sessionTypeLabels[session.session_type]}
            </span>
            {session.members_only && (
              <span className="inline-flex h-6 items-center rounded-full border border-line/15 bg-court-deep/30 px-2.5 text-2xs font-semibold text-line-dim">
                Members only
              </span>
            )}
          </div>
          <h2 className="mt-2 text-lg leading-snug font-bold tracking-[-0.02em] group-hover:text-accent sm:text-xl">
            {session.title}
          </h2>
          <p className="mt-1 text-sm text-line-dim">
            {formatTime(session.starts_at, TZ)} — {formatTime(session.ends_at, TZ)} · {session.venue.name}
          </p>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <Users className="size-3.5 text-success" aria-hidden />
            {session.registered_count} of {session.capacity} players
          </span>
          <span className={cn("text-line-dim", full && "text-signal-amber")}>
            {full
              ? "Full"
              : session.waitlist_count > 0
                ? `${session.waitlist_count} waitlisted`
                : session.status === "cancelled"
                  ? "Cancelled"
                  : `${Math.max(session.capacity - session.registered_count, 0)} spots left`}
          </span>
        </div>
        <div
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-court-raised"
          role="progressbar"
          aria-label={`${session.registered_count} of ${session.capacity} players registered`}
          aria-valuemin={0}
          aria-valuemax={session.capacity}
          aria-valuenow={session.registered_count}
        >
          <span
            className={cn("block h-full rounded-full", full ? "bg-signal-amber" : "bg-field")}
            style={{ width: `${fill}%` }}
          />
        </div>
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line/10 pt-3 text-xs text-line-dim">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">
            {session.venue.name} · {session.courts.length} {session.courts.length === 1 ? "court" : "courts"}
          </span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-2 font-semibold transition-colors group-hover:text-accent">
          <span className="font-condensed text-line">
            {Number(session.fee) > 0 ? formatMoney(session.fee) : "Free"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            {openLabel[session.status]}
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
        </span>
      </div>
    </Link>
  );
}
