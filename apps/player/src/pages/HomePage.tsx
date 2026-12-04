import { Link } from "react-router";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarCheck,
  CalendarDays,
  Clock3,
  MapPin,
  MapPinned,
  Swords,
  Trophy,
  Users,
} from "lucide-react";
import { AdCarousel } from "../components/AdCarousel";
import { MatchCard } from "./matches/MatchesPages";
import {
  formatTimeRange,
  useCourtSearch,
  useMyClubs,
  useMyMatches,
  usePlayerHome,
  usePlayerStats,
  useSessions,
  type MyClub,
  type PlayerHome,
  type PlayerStats,
  type VenueResult,
} from "@courtflex/api";
import { cn, PageHeader, SectionHeader, Skeleton } from "@courtflex/ui";
import { ClubCover, ClubLogo, SessionCard, pesos } from "@courtflex/features";

const TZ = "Asia/Manila";

const actionLink =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-linear-to-b from-ball-bright to-ball px-3.5 text-sm font-semibold whitespace-nowrap text-ball-ink shadow-[0_10px_28px_-14px_rgb(252_191_14/0.6)] transition hover:brightness-105 active:scale-[0.98] sm:px-5";

const quietLink =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-line/25 bg-court-raised/45 px-3.5 text-sm font-semibold whitespace-nowrap transition hover:border-line/40 hover:bg-court-raised sm:px-5";

const sectionLink =
  "inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-line/20 px-4 text-sm font-semibold text-line-dim transition hover:border-line/35 hover:text-line sm:h-9";

const dayLong = new Intl.DateTimeFormat("en-PH", {
  weekday: "long",
  month: "short",
  day: "numeric",
  timeZone: TZ,
});
const weekdayLong = new Intl.DateTimeFormat("en-PH", { weekday: "long", timeZone: TZ });
const weekdayShort = new Intl.DateTimeFormat("en-PH", { weekday: "short", timeZone: TZ });
const monthShort = new Intl.DateTimeFormat("en-PH", { month: "short", timeZone: TZ });
const dayNumber = new Intl.DateTimeFormat("en-PH", { day: "2-digit", timeZone: TZ });
const timeOnly = new Intl.DateTimeFormat("en-PH", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: TZ,
});

function greeting() {
  const h = Number(
    new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: TZ }).format(new Date()),
  );
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function dateKey(d: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: TZ,
  }).formatToParts(d);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function relativeDay(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 86_400_000);
  const key = dateKey(d);
  if (key === dateKey(now)) return "today";
  if (key === dateKey(tomorrow)) return "tomorrow";
  return `on ${weekdayLong.format(d)}`;
}

function shortPlace(near: PlayerHome["near"]) {
  if (!near) return null;
  return `${near.city.replace(/^City of /, "")}, ${near.province}`;
}

function nextGameCopy(next: PlayerHome["next_game"]) {
  if (!next) return "Nothing on the calendar yet. Find a court or jump into a pickup game.";
  return `Your next game is ${relativeDay(next.starts_at)} at ${timeOnly.format(new Date(next.starts_at))}.`;
}

/** The player's home: the next game first, then what's on nearby. */
export function HomePage() {
  const home = usePlayerHome();
  const near = home.data?.near;
  const sessions = useSessions({ scope: "upcoming" });
  const courts = useCourtSearch({ q: near?.city ?? "" });
  const clubs = useMyClubs();
  const stats = usePlayerStats("me");

  const localSessions = (sessions.data ?? []).filter(
    (s) => !near || s.venue.city === near.city || near.city.startsWith(s.venue.city),
  );
  const nearby = (localSessions.length > 0 ? localSessions : (sessions.data ?? [])).slice(0, 3);
  const isLocal = localSessions.length > 0;
  const place = shortPlace(near ?? null);

  if (home.isPending) {
    return (
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-4 w-52 rounded-full" />
          <Skeleton className="h-12 w-full max-w-xl" />
          <Skeleton className="h-4 w-72 rounded-full" />
        </div>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(18rem,0.85fr)]">
          <Skeleton className="h-[21rem] rounded-[28px]" />
          <Skeleton className="h-[21rem] rounded-[28px]" />
        </div>
        <Skeleton className="h-24 rounded-2xl" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-72 rounded-md" />
          ))}
        </div>
      </div>
    );
  }
  if (home.error) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <p className="text-lg font-semibold">We couldn't load your home.</p>
        <p className="mt-1 text-line-dim">{home.error.message}</p>
        <button type="button" onClick={() => home.refetch()} className={actionLink + " mt-5"}>
          Try again
        </button>
      </div>
    );
  }

  const next = home.data.next_game;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 sm:gap-10">
      <PageHeader
        eyebrow={
          <span className="flex flex-wrap items-center gap-2">
            <span>{dayLong.format(new Date())}</span>
            <span className="size-1 rounded-full bg-line-dim/50" aria-hidden />
            <span className="inline-flex items-center gap-1 tracking-normal normal-case">
              <MapPin className="size-3.5 text-success" aria-hidden />
              {place ?? "Your home court"}
            </span>
          </span>
        }
        title={
          <span className="block text-[clamp(2.3rem,5.5vw,3.45rem)] leading-[1.01] tracking-[-0.055em]">
            {greeting()}, <span className="text-accent">{home.data.greeting_name}</span>.
          </span>
        }
        description={nextGameCopy(next)}
        className="lg:flex-col lg:items-start xl:flex-row xl:items-end"
        actions={
          <>
            <Link to="/courts" className={quietLink}>
              <MapPinned className="size-4" aria-hidden />
              Find a court
            </Link>
            <Link to="/sessions" className={actionLink}>
              <Trophy className="size-4" aria-hidden />
              Join open play
            </Link>
          </>
        }
      />

      <AdCarousel />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(18rem,0.85fr)]">
        <section aria-labelledby="next-h" className="flex min-w-0 flex-col">
          <SectionHeader
            id="next-h"
            className="flex-nowrap"
            title={next ? "Your next game" : "Your court is waiting"}
            description={next ? "The next thing on your schedule." : "Book a court or find a game to join."}
            action={
              <Link to="/bookings" className={sectionLink}>
                My bookings
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            }
          />
          {next ? <NextGame next={next} /> : <NoNextGame />}
        </section>

        <Momentum stats={stats.data} loading={stats.isPending} />
      </div>

      <QuickActions />

      <section aria-labelledby="op-h">
        <SectionHeader
          id="op-h"
          className="flex-nowrap"
          title={isLocal && place ? `Open play in ${place.split(",")[0]}` : "Open play coming up"}
          description="Pickup games with a spot still open. Tap one to see the details."
          action={
            <Link
              to="/sessions"
              aria-label="All open play sessions"
              className={sectionLink + " max-sm:w-11 max-sm:px-0"}
            >
              <span className="hidden sm:inline">All sessions</span>
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          }
        />
        {sessions.isPending ? (
          <Skeleton className="h-64 rounded-md" />
        ) : nearby.length === 0 ? (
          <div className="app-card p-6 text-line-dim">
            No sessions near you right now. Check all sessions or start a club.
          </div>
        ) : (
          <div className="home-rail -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 xl:grid-cols-3">
            {nearby.map((s) => (
              <div key={s.id} className="w-[84vw] max-w-[22rem] shrink-0 snap-start sm:w-auto sm:max-w-none">
                <SessionCard session={s} to={`/sessions/${s.id}`} />
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr] lg:gap-10">
        {/* min-w-0 lets the phone-width track shrink: the venue and club rails
            scroll inside their own card instead of widening the page. */}
        <section aria-labelledby="courts-h" className="min-w-0">
          <SectionHeader
            id="courts-h"
            className="flex-nowrap"
            title={place ? `Courts around ${place.split(",")[0]}` : "Courts to try"}
            description="Reserve a lane by the hour."
            action={
              <Link
                to="/courts"
                aria-label="Explore all courts"
                className={sectionLink + " max-sm:w-11 max-sm:px-0"}
              >
                <span className="hidden sm:inline">Explore all</span>
                <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            }
          />
          {courts.isPending ? (
            <Skeleton className="h-64 rounded-md" />
          ) : (courts.data?.length ?? 0) === 0 ? (
            <div className="app-card p-6 text-line-dim">
              No venues on CourtFlex in your city yet. Search nearby cities.
            </div>
          ) : (
            <div
              className={cn(
                "home-rail -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:overflow-visible sm:px-0",
                (courts.data?.length ?? 0) > 1 && "sm:grid-cols-2",
              )}
            >
              {courts.data?.slice(0, 2).map((v) => (
                <div
                  key={v.id}
                  className="w-[84vw] max-w-[24rem] shrink-0 snap-start sm:w-auto sm:max-w-none"
                >
                  <VenueSpotlight venue={v} />
                </div>
              ))}
            </div>
          )}
        </section>

        <aside className="flex min-w-0 flex-col gap-8">
          <YourClubs clubs={clubs.data} loading={clubs.isPending} />
          <YourMatches />
        </aside>
      </div>
    </div>
  );
}

function CourtLines({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 360 300"
      aria-hidden
      className={cn("pointer-events-none absolute", className)}
      fill="none"
    >
      <g stroke="var(--color-line)" strokeOpacity="0.13" strokeWidth="1">
        <path d="M30 20h240v260H30z" />
        <path d="M30 150h240M150 20v260" />
        <path d="M30 80h40v140H30zM230 80h40v140h-40z" />
        <circle cx="150" cy="150" r="42" />
      </g>
      <circle cx="282" cy="64" r="7" fill="var(--color-ball)" fillOpacity="0.45" />
    </svg>
  );
}

function NextGame({ next }: { next: NonNullable<PlayerHome["next_game"]> }) {
  const date = new Date(next.starts_at);
  const to = next.kind === "booking" ? `/bookings/${next.booking_id}` : `/sessions/${next.session_id}`;
  const status =
    next.kind === "booking"
      ? next.payment_status === "paid"
        ? "Paid"
        : "Pay at venue"
      : next.status === "waitlisted"
        ? `Waitlist #${next.waitlist_position ?? "—"}`
        : next.status === "checked_in"
          ? "Checked in"
          : "You're in";
  const detail =
    next.kind === "booking" ? (
      <>
        <p className="text-[0.62rem] font-bold tracking-[0.16em] text-line-dim uppercase">Booking code</p>
        <p className="mt-1 text-sm font-semibold font-condensed tracking-[0.1em]">{next.booking_code}</p>
      </>
    ) : (
      <>
        <p className="text-[0.62rem] font-bold tracking-[0.16em] text-line-dim uppercase">Your spot</p>
        <p className="mt-1 text-sm font-semibold">
          {next.status === "waitlisted"
            ? `Number ${next.waitlist_position ?? "—"} on the waitlist`
            : next.status === "checked_in"
              ? "Checked in and ready to play"
              : "Registered. See you on court."}
        </p>
      </>
    );

  return (
    <Link
      to={to}
      className="home-stage group relative flex min-h-[21rem] flex-1 flex-col overflow-hidden rounded-[28px] border border-line/15 p-5 sm:p-7"
    >
      <CourtLines className="-right-16 -bottom-20 h-[22rem] w-[26rem] opacity-80" />
      <div className="relative z-10 flex flex-1 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="app-eyebrow">
            {next.kind === "booking" ? (
              <CalendarDays className="size-3.5" aria-hidden />
            ) : (
              <Trophy className="size-3.5" aria-hidden />
            )}
            {next.kind === "booking" ? "Court booking" : "Open play"}
          </span>
          <span
            className={cn(
              "inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold",
              next.kind === "open_play" && next.status === "waitlisted"
                ? "border-signal-amber/30 bg-signal-amber/10 text-signal-amber"
                : next.kind === "booking" && next.payment_status !== "paid"
                  ? "border-signal-amber/30 bg-signal-amber/10 text-signal-amber"
                  : "border-field/30 bg-field/10 text-success",
            )}
          >
            <span className="size-1.5 rounded-full bg-current" aria-hidden />
            {status}
          </span>
        </div>

        <div className="mt-7 flex items-start gap-4">
          <div className="grid w-[3.75rem] shrink-0 place-items-center rounded-2xl border border-line/15 bg-court-deep/40 py-2.5 backdrop-blur-sm">
            <span className="text-[0.6rem] font-bold tracking-[0.16em] text-accent uppercase">
              {weekdayShort.format(date)}
            </span>
            <span className="text-2xl leading-none font-extrabold font-condensed text-line">
              {dayNumber.format(date)}
            </span>
            <span className="mt-1 text-[0.58rem] font-semibold tracking-[0.12em] text-line-dim uppercase">
              {monthShort.format(date)}
            </span>
          </div>
          <div className="min-w-0 pt-1">
            <h3 className="text-2xl leading-[1.1] font-extrabold tracking-[-0.035em] sm:text-3xl">
              {next.title}
            </h3>
            <p className="mt-1.5 flex items-center gap-1.5 text-sm text-line-dim">
              <MapPin className="size-3.5 shrink-0 text-success" aria-hidden />
              {next.venue_name}
            </p>
          </div>
        </div>

        <div className="mt-7">
          <p className="text-[0.62rem] font-bold tracking-[0.16em] text-line-dim uppercase">Court time</p>
          <p className="mt-1 text-[2.1rem] leading-none font-extrabold font-condensed tracking-[-0.035em] text-line sm:text-[2.65rem]">
            {formatTimeRange(next.starts_at, next.ends_at, TZ)}
          </p>
        </div>

        <div className="mt-auto flex flex-wrap items-end justify-between gap-4 border-t border-line/12 pt-5">
          <div className="min-w-0">{detail}</div>
          <span className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-line px-5 text-sm font-semibold text-court-deep transition group-hover:bg-ball group-hover:text-ball-ink">
            {next.kind === "booking" ? "View booking" : "View session"}
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}

function NoNextGame() {
  return (
    <div className="home-stage relative flex min-h-[21rem] flex-1 flex-col justify-between overflow-hidden rounded-[28px] border border-line/15 p-6 sm:p-7">
      <CourtLines className="-right-16 -bottom-20 h-[22rem] w-[26rem] opacity-70" />
      <div className="relative z-10">
        <span className="app-eyebrow">
          <Clock3 className="size-3.5" aria-hidden />
          The court is open
        </span>
        <h3 className="mt-4 max-w-md text-3xl leading-[1.05] font-extrabold tracking-[-0.04em]">
          Your next game starts here.
        </h3>
        <p className="mt-2 max-w-md text-line-dim">
          Reserve a court for your crew, or join an open play session and let the queue find you a game.
        </p>
      </div>
      <div className="relative z-10 mt-6 flex flex-wrap gap-2">
        <Link to="/courts" className={actionLink}>
          <MapPinned className="size-4" aria-hidden />
          Find a court
        </Link>
        <Link to="/sessions" className={quietLink}>
          Browse open play
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}

function Momentum({ stats, loading }: { stats: PlayerStats | undefined; loading: boolean }) {
  if (loading) {
    return (
      <div className="home-momentum flex min-h-[21rem] flex-col rounded-[28px] border border-line/12 p-5 sm:p-6">
        <Skeleton className="h-4 w-24 rounded-full" />
        <Skeleton className="mt-3 h-7 w-36" />
        <Skeleton className="mt-8 h-14 w-40" />
        <Skeleton className="mt-8 h-20 w-full" />
      </div>
    );
  }

  if (!stats) {
    return (
      <section
        aria-labelledby="momentum-h"
        className="home-momentum flex min-h-[21rem] flex-col rounded-[28px] border border-line/12 p-5 sm:p-6"
      >
        <div>
          <p className="app-eyebrow">Your game</p>
          <h2 id="momentum-h" className="mt-1 text-xl font-expanded">
            Momentum
          </h2>
        </div>
        <div className="my-auto py-6">
          <p className="text-line-dim">
            Your ratings and form will show up here after your first rated match.
          </p>
          <Link to="/matches/new" className={actionLink + " mt-4"}>
            <Swords className="size-4" aria-hidden />
            Log a match
          </Link>
        </div>
      </section>
    );
  }

  const focus = stats.ratings.doubles.games >= stats.ratings.singles.games ? "doubles" : "singles";
  const rating = stats.ratings[focus];
  const history = stats.history[focus].slice(-6).map((p) => p.rating);
  const trend = history.length > 1 ? history[history.length - 1]! - history[history.length - 2]! : null;
  const ranks = stats.ranks.filter((r) => r.type === focus);
  const rank =
    ranks.find((r) => r.area.scope === "city") ??
    ranks.find((r) => r.area.scope === "province") ??
    ranks.find((r) => r.area.scope === "barangay") ??
    ranks[0];

  return (
    <section
      aria-labelledby="momentum-h"
      className="home-momentum flex min-h-[21rem] flex-col rounded-[28px] border border-line/12 p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="app-eyebrow">Your game</p>
          <h2 id="momentum-h" className="mt-1 text-xl font-expanded">
            Momentum
          </h2>
        </div>
        <Link
          to="/players/me"
          className="inline-flex h-11 items-center gap-1.5 rounded-full border border-line/15 bg-court-deep/25 px-3.5 text-xs font-semibold text-line-dim transition hover:border-line/30 hover:text-line sm:h-9"
        >
          Stats
          <ArrowUpRight className="size-3.5" aria-hidden />
        </Link>
      </div>

      <div className="mt-7 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-[0.08em] text-line-dim uppercase">{focus} rating</p>
          <div className="mt-1 flex flex-wrap items-end gap-2.5">
            <p className="text-[3rem] leading-none font-extrabold font-condensed tracking-[-0.045em] text-line tabular-nums">
              {rating.rating}
            </p>
            {trend !== null && (
              <span
                className={cn(
                  "mb-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.68rem] font-bold",
                  trend >= 0
                    ? "border-field/25 bg-field/10 text-success"
                    : "border-signal-red/25 bg-signal-red/10 text-signal-red",
                )}
              >
                {trend >= 0 ? "+" : ""}
                {trend}
                <span className="font-medium text-line-dim">last match</span>
              </span>
            )}
          </div>
          <p className="mt-2 text-xs text-line-dim">
            {rating.games === 0
              ? "No rated games yet"
              : `${rating.games} rated ${rating.games === 1 ? "game" : "games"} · ${rating.wins}W ${rating.losses}L`}
            {rating.provisional && rating.games > 0 ? ` · ${rating.matches_to_rank} more to be ranked` : ""}
          </p>
        </div>
        <Sparkline values={history} className="mt-2 shrink-0" />
      </div>

      <div className="mt-auto grid grid-cols-3 divide-x divide-line/10 border-t border-line/10 pt-4">
        <div className="min-w-0 pr-3">
          <p className="text-[0.62rem] font-bold tracking-[0.12em] text-line-dim uppercase">Record</p>
          <p className="mt-1 text-xl font-extrabold font-condensed tabular-nums">
            {rating.wins}–{rating.losses}
          </p>
        </div>
        <div className="min-w-0 px-3">
          <p className="text-[0.62rem] font-bold tracking-[0.12em] text-line-dim uppercase">Form</p>
          {stats.form.length > 0 ? (
            <ol className="mt-1.5 flex gap-1" aria-label={`Recent form: ${stats.form.join(", ")}`}>
              {stats.form.map((f, i) => (
                <li
                  key={i}
                  aria-label={f === "W" ? "Win" : "Loss"}
                  className={cn(
                    "grid size-4 place-items-center rounded-[4px] text-[0.52rem] font-bold",
                    f === "W" ? "bg-field/20 text-success" : "bg-court-raised text-line-dim",
                  )}
                >
                  {f}
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-1 text-sm text-line-dim">—</p>
          )}
        </div>
        <div className="min-w-0 pl-3">
          <p className="text-[0.62rem] font-bold tracking-[0.12em] text-line-dim uppercase">
            {rank?.area.scope === "city" ? "City rank" : "Rank"}
          </p>
          {rank ? (
            <Link
              to={`/rankings?type=${focus}&scope=${rank.area.scope}&area=${rank.area.id}`}
              className="mt-1 flex items-baseline gap-1 text-xl font-extrabold font-condensed tabular-nums transition hover:text-accent"
            >
              #{rank.rank}
              <span className="text-[0.68rem] font-medium text-line-dim">of {rank.of}</span>
            </Link>
          ) : (
            <p className="mt-1 text-xl font-extrabold font-condensed text-line-dim">—</p>
          )}
        </div>
      </div>
    </section>
  );
}

function Sparkline({ values, className }: { values: number[]; className?: string }) {
  if (values.length < 2) {
    return (
      <div
        className={cn(
          "grid h-12 w-24 place-items-center rounded-xl border border-dashed border-line/15 text-[0.6rem] text-line-dim",
          className,
        )}
      >
        No trend
      </div>
    );
  }
  const W = 120;
  const H = 44;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(max - min, 1);
  const points = values.map((v, i) => {
    const x = (i / (values.length - 1)) * W;
    const y = H - 4 - ((v - min) / range) * (H - 8);
    return [x, y] as const;
  });
  const line = points.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const area = `${line} L${W},${H} L0,${H} Z`;
  const [lastX, lastY] = points[points.length - 1]!;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} aria-hidden className={cn("h-12 w-24 overflow-visible", className)}>
      <path d={area} fill="var(--color-field)" fillOpacity="0.09" />
      <path
        d={line}
        fill="none"
        stroke="var(--color-field)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={lastX} cy={lastY} r="3" fill="var(--color-field)" />
    </svg>
  );
}

const quickActions: Array<{ to: string; icon: LucideIcon; label: string; note: string }> = [
  { to: "/courts", icon: MapPinned, label: "Book a court", note: "Nearby venues" },
  { to: "/sessions", icon: Trophy, label: "Open play", note: "Join a session" },
  { to: "/matches/new", icon: Swords, label: "Log a match", note: "Keep live score" },
  { to: "/bookings", icon: CalendarCheck, label: "Bookings", note: "Codes and times" },
];

function QuickActions() {
  return (
    <nav
      aria-label="Quick actions"
      className="home-command grid grid-cols-4 overflow-hidden rounded-2xl border border-line/12"
    >
      {quickActions.map(({ to, icon: Icon, label, note }, i) => (
        <Link
          key={to}
          to={to}
          className={cn(
            "group flex min-w-0 flex-col items-center gap-2 px-1 py-4 text-center transition hover:bg-court-raised/25 sm:flex-row sm:gap-3 sm:px-4 sm:text-left xl:px-5",
            i > 0 && "border-l border-line/10",
          )}
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-line/12 bg-court-deep/35 text-line-dim transition group-hover:border-ball/30 group-hover:bg-ball/10 group-hover:text-accent">
            <Icon className="size-[1.05rem]" aria-hidden />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[0.68rem] leading-tight font-semibold sm:text-xs xl:text-sm">
              {label}
            </span>
            <span className="mt-0.5 hidden truncate text-xs text-line-dim xl:block">{note}</span>
          </span>
          <ArrowUpRight
            className="ml-auto hidden size-4 shrink-0 text-line-dim transition group-hover:text-accent xl:block"
            aria-hidden
          />
        </Link>
      ))}
    </nav>
  );
}

function VenueSpotlight({ venue }: { venue: VenueResult }) {
  return (
    <Link
      to={`/venues/${venue.slug}`}
      className="group app-card app-card-hover flex h-full flex-col overflow-hidden"
    >
      <div className="relative h-28 shrink-0">
        <ClubCover name={venue.name} url={venue.cover_url} className="h-full" />
        <div
          aria-hidden
          className="absolute inset-0 bg-linear-to-t from-court-deep/85 via-court-deep/10 to-transparent"
        />
        <span
          className={cn(
            "absolute top-3 left-3 inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[0.66rem] font-semibold backdrop-blur-sm",
            venue.open_now
              ? "border-field/30 bg-court-deep/60 text-success"
              : "border-line/15 bg-court-deep/60 text-line-dim",
          )}
        >
          <span className="size-1.5 rounded-full bg-current" aria-hidden />
          {venue.open_now ? "Open now" : "Closed"}
        </span>
        <div className="absolute inset-x-4 bottom-3 flex items-end gap-2.5">
          <ClubLogo name={venue.name} url={venue.logo_url} size="sm" className="bg-court-deep" />
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold tracking-[-0.01em] group-hover:text-accent">
              {venue.name}
            </h3>
            <p className="truncate text-xs text-line-dim">
              {venue.city} · {venue.courts.length} {venue.courts.length === 1 ? "court" : "courts"}
            </p>
          </div>
        </div>
      </div>
      <div className="flex items-end justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <p className="text-[0.6rem] font-bold tracking-[0.12em] text-line-dim uppercase">From</p>
          <p className="text-lg font-extrabold font-condensed">{pesos(venue.price_from)}</p>
        </div>
        <p className="truncate text-right text-xs text-line-dim">
          {venue.free_slots_today > 0
            ? `${venue.free_slots_today} ${venue.free_slots_today === 1 ? "slot" : "slots"} left today`
            : "No slots left today"}
        </p>
        <ArrowUpRight
          className="size-4 shrink-0 text-line-dim transition group-hover:text-accent"
          aria-hidden
        />
      </div>
    </Link>
  );
}

function YourClubs({ clubs, loading }: { clubs: MyClub[] | undefined; loading: boolean }) {
  return (
    <section aria-labelledby="clubs-h" className="min-w-0">
      <SectionHeader
        id="clubs-h"
        className="flex-nowrap"
        title="Your clubs"
        action={
          <Link to="/clubs" className={sectionLink}>
            Browse
          </Link>
        }
      />
      {loading ? (
        <Skeleton className="h-28 rounded-md" />
      ) : clubs && clubs.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {clubs.map(({ club }) => (
            <li key={`${club.type}-${club.id}`}>
              <Link
                to={`/clubs/${club.type}/${club.slug}`}
                className="group flex items-center gap-3 rounded-2xl border border-line/10 bg-court-surface/55 py-2.5 pr-3.5 pl-2.5 transition hover:border-line/25 hover:bg-court-raised/35"
              >
                <ClubLogo name={club.name} url={club.logo_url} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{club.name}</span>
                  <span className="block text-xs text-line-dim capitalize">{club.type}</span>
                </span>
                <ArrowUpRight
                  className="size-4 shrink-0 text-line-dim transition group-hover:text-accent"
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <Link to="/clubs" className="group app-card app-card-hover flex items-center gap-3 p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-full border border-field/20 bg-field/10 text-success">
            <Users className="size-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Find your club</span>
            <span className="block text-sm text-line-dim">Member rates and regular sessions.</span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-line-dim" aria-hidden />
        </Link>
      )}
    </section>
  );
}

function YourMatches() {
  const q = useMyMatches();
  const active = (q.data ?? [])
    .filter((m) => m.status === "in_progress" || m.status === "scheduled")
    .slice(0, 1);
  if (q.isPending || active.length === 0) return null;
  return (
    <section aria-labelledby="matches-h">
      <SectionHeader
        id="matches-h"
        className="flex-nowrap"
        title="Your match"
        action={
          <Link to="/matches" className={sectionLink}>
            All matches
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        }
      />
      <ul>
        {active.map((m) => (
          <li key={m.id}>
            <MatchCard m={m} />
          </li>
        ))}
      </ul>
    </section>
  );
}
