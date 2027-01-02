import type { ReactNode } from "react";
import { Link } from "react-router";
import { ArrowRight, CalendarDays, MapPin } from "lucide-react";
import type { OpenPlaySession, TournamentSummary, VenueResult } from "@courtflex/api";
import {
  formatDateShort,
  formatPlace,
  formatTime,
  useCourtSearch,
  useSessions,
  useTournaments,
  pagePath,
} from "@courtflex/api";
import { ClubCover, pesos, SessionGrid } from "@courtflex/features";
import { EmptyState, ErrorState, Skeleton } from "@courtflex/ui";
import { liveNow, openForEntries, upcomingSessions } from "./landing-data";

const TZ = "Asia/Manila";
const SHOWN = 3;

/** What's being played right now. Takes no room at all when nothing is. */
export function LiveNow() {
  const sessions = useSessions({ scope: "upcoming" });
  const tournaments = useTournaments();
  const live = liveNow(sessions.data, tournaments.data);
  if (live.length === 0) return null;
  return (
    <section aria-labelledby="live-h" className="mx-auto max-w-6xl px-5 py-4 sm:px-8">
      <div className="app-panel p-5 sm:p-6">
        <h2 id="live-h" className="flex items-center gap-2 text-lg font-bold tracking-[-0.02em]">
          <span className="size-2 rounded-full bg-signal-red" aria-hidden />
          Playing right now
        </h2>
        <ul className="mt-4 grid gap-2.5 md:grid-cols-2 lg:grid-cols-3">
          {live.slice(0, SHOWN).map((event) => (
            <li key={event.to}>
              <Link
                to={event.to}
                className="group flex min-h-16 items-center gap-3 rounded-2xl border border-line/12 bg-court-deep/30 px-4 py-3 transition-colors hover:border-ball/40"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold group-hover:text-accent">{event.title}</span>
                  <span className="block truncate text-xs text-line-dim">
                    {event.kind} · {event.place}
                  </span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-line-dim" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function CourtsPreview() {
  const courts = useCourtSearch({});
  return (
    <Preview
      id="courts"
      title="Courts you can book"
      body="Real venues, with their own rates and what's still free today."
      all={{ to: "/courts", label: "See all courts" }}
    >
      {courts.isPending ? (
        <Loading />
      ) : courts.error ? (
        <ErrorState message={courts.error.message} onRetry={() => courts.refetch()} />
      ) : courts.data.length === 0 ? (
        <EmptyState
          title="No venues listed yet"
          body="Venues appear here once they're approved."
          action={<TextLink to="/join/owner">List your venue</TextLink>}
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courts.data.slice(0, SHOWN).map((venue) => (
            <li key={venue.id}>
              <VenueTile venue={venue} />
            </li>
          ))}
        </ul>
      )}
    </Preview>
  );
}

export function OpenPlayPreview() {
  const sessions = useSessions({ scope: "upcoming" });
  return (
    <Preview
      id="open-play"
      title="Open play coming up"
      body="No group needed. Sign up, check in when you arrive, and the queue finds your next game."
      all={{ to: "/sessions", label: "See all open play" }}
    >
      <SessionGrid
        sessions={sessions.data && upcomingSessions(sessions.data).slice(0, SHOWN)}
        loading={sessions.isPending}
        error={sessions.error}
        onRetry={() => sessions.refetch()}
        linkTo={(s: OpenPlaySession) => pagePath("sessions", s.id)}
        empty={{
          title: "No upcoming sessions yet",
          body: "Book a court for your own game, or check back when hosts post the next one.",
          action: <TextLink to="/courts">Find a court</TextLink>,
        }}
      />
    </Preview>
  );
}

export function TournamentsPreview() {
  const tournaments = useTournaments();
  const open = openForEntries(tournaments.data);
  return (
    <Preview
      id="tournaments"
      title="Tournaments taking entries"
      body="Run by venues and clubs. Results count toward your ranking."
      all={{ to: "/tournaments", label: "See all tournaments" }}
    >
      {tournaments.isPending ? (
        <Loading />
      ) : tournaments.error ? (
        <ErrorState message={tournaments.error.message} onRetry={() => tournaments.refetch()} />
      ) : open.length === 0 ? (
        <EmptyState
          title="No tournament is taking entries right now"
          body="You can still follow the draws and results of recent ones."
          action={<TextLink to="/tournaments">See recent tournaments</TextLink>}
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {open.slice(0, SHOWN).map((t) => (
            <li key={t.id}>
              <TournamentTile t={t} />
            </li>
          ))}
        </ul>
      )}
    </Preview>
  );
}

function Preview({
  id,
  title,
  body,
  all,
  children,
}: {
  id: string;
  title: string;
  body: string;
  all: { to: string; label: string };
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h2 id={`${id}-h`} className="text-3xl leading-tight font-expanded tracking-[-0.03em] sm:text-4xl">
            {title}
          </h2>
          <p className="mt-2 max-w-xl text-line-dim">{body}</p>
        </div>
        <TextLink to={all.to}>{all.label}</TextLink>
      </div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

function TextLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line/20 px-4 text-sm font-semibold transition-colors hover:border-line/40 hover:bg-court-raised/50"
    >
      {children}
      <ArrowRight className="size-3.5" aria-hidden />
    </Link>
  );
}

function Loading() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-60 rounded-2xl" />
      ))}
    </div>
  );
}

function VenueTile({ venue: v }: { venue: VenueResult }) {
  return (
    <Link
      to={`/venues/${v.slug}`}
      className="group app-card app-card-hover flex h-full flex-col overflow-hidden"
    >
      <div className="pointer-events-none h-36 overflow-hidden bg-court-outer">
        <ClubCover name={v.name} url={v.cover_url} className="h-full" />
      </div>
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <h3 className="text-lg leading-snug font-bold tracking-[-0.02em] group-hover:text-accent">
          {v.name}
        </h3>
        <p className="mt-1 flex gap-1.5 text-sm text-line-dim">
          <MapPin className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          <span className="line-clamp-2">{formatPlace(v.address, v.city, v.province)}</span>
        </p>
        <div className="mt-auto flex items-end justify-between gap-3 pt-4 text-sm">
          <span>
            From <span className="text-lg font-extrabold font-condensed">{pesos(v.price_from)}</span>/hr
          </span>
          <span className={v.next_free_at ? "text-right text-success" : "text-right text-line-dim"}>
            {!v.bookable
              ? "Call to book"
              : v.next_free_at
                ? `Free today from ${formatTime(v.next_free_at, TZ)}`
                : "Full for today"}
          </span>
        </div>
      </div>
    </Link>
  );
}

function TournamentTile({ t }: { t: TournamentSummary }) {
  const left = t.capacity - t.entries_count;
  const unit = t.match_type === "doubles" ? "team" : "player";
  return (
    <Link to={`/tournaments/${t.slug}`} className="group app-card app-card-hover flex h-full flex-col p-5">
      <h3 className="text-lg leading-snug font-bold tracking-[-0.02em] group-hover:text-accent">{t.name}</h3>
      <p className="mt-1 text-sm text-line-dim">by {t.host.name}</p>
      <ul className="mt-4 flex flex-col gap-1.5 text-sm">
        <li className="flex items-center gap-2">
          <CalendarDays className="size-4 shrink-0 text-accent" aria-hidden />
          {formatDateShort(t.starts_at, TZ)}
        </li>
        <li className="flex gap-2">
          <MapPin className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          <span className="min-w-0">{formatPlace(t.venue.name, t.venue.city)}</span>
        </li>
      </ul>
      <p className="mt-auto pt-4 text-sm font-semibold">
        {left > 0 ? `Room for ${left} more ${left === 1 ? unit : `${unit}s`}` : "Full"}
      </p>
    </Link>
  );
}
