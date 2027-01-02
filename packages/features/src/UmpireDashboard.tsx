import { Link } from "react-router";
import { PrepareOffline } from "./offline/PrepareOffline";
import { ArrowUpRight, Bell, CalendarDays, ShieldCheck } from "lucide-react";
import {
  formatDateShort,
  formatTimeRange,
  useNotifications,
  useUmpireBoard,
  type UmpireAssignment,
  type UmpireMatch,
  pagePath,
  pageAddress,
} from "@courtflex/api";
import { cn, ErrorState, Skeleton } from "@courtflex/ui";

const stateText: Record<UmpireMatch["state"], string> = {
  waiting: "Waiting",
  ready: "Ready to start",
  live: "Live",
  submitted: "Waiting for the host",
  under_review: "Score being checked",
  final: "Final",
};

const endedText: Record<NonNullable<UmpireAssignment["end_reason"]>, string> = {
  removed: "The host ended your duty",
  replaced: "Another umpire took over",
  event_completed: "Finished",
  event_cancelled: "Cancelled",
};

/** What the main button on a court does right now. Null while there is nothing to score. */
export function umpireAction(assignment: UmpireAssignment): { label: string; to: string } | null {
  const match = assignment.current;
  if (!match || match.state === "submitted" || match.state === "under_review") return null;
  if (match.scoring_url) {
    return { label: match.state === "live" ? "Open scoreboard" : "Start scoring", to: match.scoring_url };
  }
  // The host starts open play matches; this page opens the scoreboard as soon as they do.
  return assignment.event_type === "open_play"
    ? {
        label: "Open court",
        to: `/open-play/${pageAddress("sessions", assignment.event_id)}${pagePath("courts", assignment.court_id)}/score`,
      }
    : null;
}

/** Notices about umpiring, out of everything in the inbox. */
export const isUmpireNotice = (type: string) => type === "scorer_assigned" || type.startsWith("umpire_");

/** The umpire's own page: each court with its current, next and finished matches. */
export function UmpireDashboard({ basePrefix = "" }: { basePrefix?: string }) {
  const board = useUmpireBoard();
  const inbox = useNotifications();
  const notices = (inbox.data?.items ?? []).filter((n) => isUmpireNotice(n.type)).slice(0, 8);
  const to = (path: string) => `${basePrefix}${path}`;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <header>
        <p className="app-eyebrow">Umpire</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">Your courts</h1>
        <p className="mt-1 text-sm text-line-dim">
          You keep a court until the event ends or the host changes it.
        </p>
      </header>

      {board.isPending ? (
        <Skeleton className="h-56" />
      ) : board.error ? (
        <ErrorState message={board.error.message} onRetry={() => void board.refetch()} />
      ) : (
        <>
          {board.data.active.length === 0 ? (
            <section className="app-panel flex flex-col items-center px-5 py-10 text-center">
              <ShieldCheck className="size-8 text-line-dim" aria-hidden />
              <h2 className="mt-3 font-bold">No court right now</h2>
              <p className="mt-1 max-w-sm text-sm text-line-dim">
                When a host assigns you to a court, it shows here and you get a notification.
              </p>
            </section>
          ) : (
            <>
              {/* One download per event the umpire works, so their courts keep working offline. */}
              {[...new Map(board.data.active.map((a) => [`${a.event_type}:${a.event_id}`, a])).values()].map(
                (a) => (
                  <PrepareOffline
                    key={`prepare-${a.event_type}-${a.event_id}`}
                    kind={a.event_type}
                    id={a.event_id}
                    title={a.event_name}
                    noun={a.event_type === "tournament" ? "tournament" : "session"}
                  />
                ),
              )}
              {board.data.active.map((a) => (
                <CourtCard key={a.id} assignment={a} to={to} />
              ))}
            </>
          )}

          {notices.length > 0 && (
            <section aria-labelledby="umpire-notices" className="app-panel p-4 sm:p-5">
              <h2 id="umpire-notices" className="flex items-center gap-2 text-sm font-bold">
                <Bell className="size-4 text-accent" aria-hidden />
                Recent notices
              </h2>
              <ul className="mt-2 divide-y divide-line/10">
                {notices.map((n) => (
                  <li key={n.id} className="py-2.5">
                    <p className={cn("text-sm", n.read_at === null && "font-semibold")}>
                      {n.title}
                      {n.read_at === null && <span className="sr-only"> (unread)</span>}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-line-dim">{n.body}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {board.data.past.length > 0 && (
            <section aria-labelledby="umpire-past" className="app-panel p-4 sm:p-5">
              <h2 id="umpire-past" className="text-sm font-bold">
                Past courts
              </h2>
              <ul className="mt-2 divide-y divide-line/10">
                {board.data.past.map((a) => (
                  <li key={a.id} className="py-2.5 text-sm">
                    <p className="font-semibold">
                      {a.event_name} <span className="font-normal text-line-dim">· {a.court_name}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-line-dim">
                      {a.ended_at && `${formatDateShort(a.ended_at, a.timezone)} · `}
                      {a.end_reason ? endedText[a.end_reason] : "Finished"} · {a.completed.length}{" "}
                      {a.completed.length === 1 ? "match" : "matches"} scored
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function CourtCard({ assignment: a, to }: { assignment: UmpireAssignment; to: (path: string) => string }) {
  const action = umpireAction(a);
  return (
    <section aria-label={`${a.court_name}, ${a.event_name}`} className="app-panel overflow-hidden">
      <header className="border-b border-line/10 px-4 py-4 sm:px-5">
        <h2 className="text-xl font-extrabold tracking-[-0.02em]">{a.court_name}</h2>
        <p className="mt-0.5 text-sm font-semibold [overflow-wrap:anywhere]">{a.event_name}</p>
        <p className="mt-1 flex items-start gap-1.5 text-xs text-line-dim">
          <CalendarDays className="mt-px size-3.5 shrink-0" aria-hidden />
          <span>
            {a.event_type === "tournament" ? "Tournament" : "Open play"}
            {a.starts_at &&
              ` · ${formatDateShort(a.starts_at, a.timezone)}${
                a.ends_at && a.event_type === "open_play"
                  ? `, ${formatTimeRange(a.starts_at, a.ends_at, a.timezone)}`
                  : ""
              }`}
            {a.venue_name && ` · ${a.venue_name}`}
          </span>
        </p>
      </header>

      <div className="flex flex-col gap-4 p-4 sm:p-5">
        {a.current ? (
          <div className="rounded-2xl border border-ball/30 bg-ball/6 p-4">
            <p className="text-xs font-bold tracking-[0.1em] text-accent uppercase">Current match</p>
            <MatchLine match={a.current} large />
          </div>
        ) : (
          <p className="rounded-2xl border border-line/12 bg-court-deep/30 p-4 text-sm text-line-dim">
            No match on this court yet. You&apos;ll get a notification when one is ready.
          </p>
        )}

        {action && (
          <Link
            to={to(action.to)}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-ball px-5 text-sm font-bold text-ball-ink transition hover:bg-ball-bright"
          >
            {action.label}
            <ArrowUpRight className="size-4" aria-hidden />
          </Link>
        )}

        <MatchList title="Up next" matches={a.upcoming} />
        <MatchList title="Finished" matches={a.completed} />
      </div>
    </section>
  );
}

function MatchList({ title, matches }: { title: string; matches: UmpireMatch[] }) {
  if (matches.length === 0) return null;
  return (
    <div>
      <h3 className="text-xs font-bold text-line-dim">{title}</h3>
      <ul className="mt-1 divide-y divide-line/10">
        {matches.map((m) => (
          <li key={m.id} className="py-2.5">
            <MatchLine match={m} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function MatchLine({ match: m, large = false }: { match: UmpireMatch; large?: boolean }) {
  return (
    <div className={large ? "mt-1.5" : undefined}>
      <p className={cn("font-semibold [overflow-wrap:anywhere]", large ? "text-base" : "text-sm")}>
        {m.teams[0]} <span className="font-normal text-line-dim">vs</span> {m.teams[1]}
      </p>
      <p className="mt-0.5 text-xs text-line-dim">
        {m.label}
        {m.stage && ` · ${m.stage}`} ·{" "}
        <span className={cn((m.state === "live" || m.state === "ready") && "font-semibold text-accent")}>
          {stateText[m.state]}
        </span>
        {m.score && <span className="font-semibold text-line"> · {m.score}</span>}
      </p>
    </div>
  );
}
