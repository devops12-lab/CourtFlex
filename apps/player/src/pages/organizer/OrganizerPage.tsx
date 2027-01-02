import { Link } from "react-router";
import {
  ArrowRight,
  Award,
  CalendarPlus,
  LayoutDashboard,
  Plus,
  ReceiptText,
  ShieldCheck,
  Trophy,
  UsersRound,
  Wallet,
} from "lucide-react";
import type { MyClub, PaymentReview } from "@courtflex/api";
import {
  formatMoney,
  formatTime,
  useHostedTournaments,
  useMe,
  useOrganizerClubs,
  usePaymentReviews,
  useSessions,
  pagePath,
} from "@courtflex/api";
import { cn, ErrorState, Skeleton } from "@courtflex/ui";
import { ClubLogo } from "@courtflex/features";

const TZ = "Asia/Manila";

/** The organizer's dashboard at /organizer: their clubs, sessions and tournaments only. */
export function OrganizerPage() {
  const me = useMe();
  const myClubs = useOrganizerClubs();
  const sessions = useSessions({ scope: "hosted" });
  const tournaments = useHostedTournaments();
  const reviews = usePaymentReviews();
  const canStart = !!me.data?.can_start_club;
  const running = (myClubs.data ?? []).filter((c) => c.can_manage);
  const firstName = me.data?.name?.split(/\s+/)[0] ?? "organizer";
  const sessionCount = sessions.isPending ? "–" : (sessions.data?.length ?? 0);
  const tournamentCount = tournaments.isPending ? "–" : (tournaments.data?.length ?? 0);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col">
      <section className="app-hero" aria-labelledby="organizer-h">
        <div className="relative z-10 p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-ball/25 bg-ball/8 px-2.5 text-2xs font-bold tracking-[0.12em] text-accent uppercase">
              <LayoutDashboard className="size-3.5" aria-hidden />
              Organizer
            </span>
          </div>

          <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <h1
                id="organizer-h"
                className="text-2xl leading-[1.06] font-extrabold tracking-[-0.035em] sm:text-4xl"
              >
                Welcome, {firstName}
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-line-dim">
                Your dashboard: the clubs, sessions and tournaments your account runs.
              </p>
            </div>
            <div
              className={cn(
                "grid shrink-0 gap-2 sm:flex",
                canStart ? "min-[22.5rem]:grid-cols-2" : "grid-cols-1",
              )}
            >
              <Link
                to="/organizer/sessions/new"
                className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-line/20 bg-court-raised/45 px-3.5 text-sm font-semibold text-line transition hover:border-line/35 hover:bg-court-raised/70 sm:px-5"
              >
                <CalendarPlus className="size-4 shrink-0" aria-hidden />
                <span className="truncate">Host session</span>
              </Link>
              {canStart && (
                <Link
                  to="/organizer/clubs/new"
                  className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full bg-ball px-3.5 text-sm font-semibold text-ball-ink shadow-[0_10px_24px_-12px_rgb(5_150_105/0.55)] transition hover:bg-ball-bright active:scale-[0.98] sm:px-5"
                >
                  <Plus className="size-4 shrink-0" aria-hidden />
                  <span className="truncate">Start club</span>
                </Link>
              )}
            </div>
          </div>

          <dl
            className="mt-5 grid gap-2 rounded-2xl border border-line/12 bg-court-deep/25 p-2 sm:grid-cols-3"
            aria-label="Your numbers"
          >
            <HeroStat
              icon={UsersRound}
              label="Clubs"
              value={myClubs.isPending ? "–" : running.length}
              note="You run"
            />
            <HeroStat icon={CalendarPlus} label="Sessions" value={sessionCount} note="Coming up" />
            <HeroStat icon={Award} label="Tournaments" value={tournamentCount} note="You run" />
          </dl>
        </div>
      </section>

      <div className="mt-5 grid items-start gap-4 sm:mt-6 xl:grid-cols-[minmax(0,1fr)_19rem] xl:gap-5">
        <div className="flex min-w-0 flex-col gap-4">
          <ReceiptsPanel reviews={reviews.data ?? []} pending={reviews.isPending} error={reviews.error} />
          <ClubsPanel
            clubs={running}
            pending={myClubs.isPending}
            error={myClubs.error}
            onRetry={() => myClubs.refetch()}
            canStart={canStart}
          />
          <MoreToRun sessions={sessionCount} tournaments={tournamentCount} />
        </div>

        <aside className="flex flex-col gap-4">
          <section className="app-panel p-4 sm:p-5" aria-labelledby="own-h">
            <div className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-field/25 bg-field/8 text-success">
                <ShieldCheck className="size-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <h2 id="own-h" className="text-base font-expanded">
                  Only your own
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-line-dim">
                  These lists show only the clubs, sessions and tournaments your account created or hosts.
                  Other organizers' events don't appear here, and the API refuses changes to them.
                </p>
              </div>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

/**
 * Who paid but still needs an OK: a GCash or Maya screenshot on one of this
 * organizer's sessions or tournaments. Hidden when nobody is waiting.
 */
function ReceiptsPanel({
  reviews,
  pending,
  error,
}: {
  reviews: PaymentReview[];
  pending: boolean;
  error: Error | null;
}) {
  if (pending || error || reviews.length === 0) return null;

  return (
    <section className="app-panel min-w-0 overflow-hidden" aria-labelledby="receipts-h">
      <header className="flex items-start justify-between gap-3 border-b border-line/10 px-4 py-4 sm:px-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-signal-amber/25 bg-signal-amber/8 text-signal-amber">
            <ReceiptText className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id="receipts-h" className="text-lg font-expanded">
              Receipts to confirm
            </h2>
            <p className="mt-0.5 text-xs text-line-dim">
              {reviews.length === 1
                ? "1 player paid by GCash or Maya and is waiting for your OK"
                : `${reviews.length} players paid by GCash or Maya and are waiting for your OK`}
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-signal-amber/30 bg-signal-amber/10 px-2.5 py-1 text-2xs font-bold tracking-[0.1em] text-signal-amber uppercase tabular-nums">
          {reviews.length} waiting
        </span>
      </header>

      <ul className="divide-y divide-line/8">
        {reviews.map((review) => (
          <li key={`${review.kind}-${review.event_id}-${review.reference ?? review.player_name}`}>
            <Link
              to={
                review.kind === "session"
                  ? `/organizer${pagePath("sessions", review.event_id)}/run`
                  : `/organizer/tournaments/${review.event_slug ?? review.event_id}`
              }
              className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-court-raised/35 sm:px-5"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full border border-line/15 bg-linear-to-br from-court-raised to-court-outer text-xs font-bold text-line">
                {initialsOf(review.player_name)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-sm font-bold">{review.player_name}</span>
                  <span className="shrink-0 rounded-full border border-line/15 bg-court-raised/40 px-1.5 py-0.5 text-2xs font-bold tracking-[0.08em] text-line-dim uppercase">
                    {review.kind === "session" ? "Open play" : "Tournament"}
                  </span>
                </span>
                <span className="block truncate text-xs text-line-dim">{review.event_title}</span>
                <span className="mt-0.5 block truncate text-xs text-line-dim tabular-nums">
                  {formatMoney(review.amount)} · {methodLabel(review.method)}
                  {review.reference ? ` · ref ${review.reference}` : ""}
                  {review.event_starts_at ? ` · ${formatTime(review.event_starts_at, TZ)}` : ""}
                </span>
              </span>
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-accent">
                Confirm
                <ArrowRight
                  className="size-3.5 transition-transform group-hover:translate-x-0.5"
                  aria-hidden
                />
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <footer className="border-t border-line/10 px-4 py-3 sm:px-5">
        <p className="text-xs leading-relaxed text-line-dim">
          Open an event to see the screenshot and reference, then confirm the spot or entry. The player stays
          unconfirmed until you do.
        </p>
      </footer>
    </section>
  );
}

const methodLabel = (method: string) =>
  method === "gcash" ? "GCash" : method === "maya" ? "Maya" : method === "cash" ? "Cash" : "Payment";

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "P";

function HeroStat({
  icon: Icon,
  label,
  value,
  note,
}: {
  icon: typeof UsersRound;
  label: string;
  value: number | string;
  note: string;
}) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-line/10 bg-court-surface/45 px-3 py-2.5 sm:block">
      <dt className="flex items-center gap-1.5 text-2xs leading-tight font-bold tracking-[0.1em] text-line-dim uppercase">
        <Icon className="size-3.5 shrink-0 text-success" aria-hidden />
        <span className="truncate">{label}</span>
      </dt>
      <dd className="flex items-baseline gap-x-1.5 sm:mt-1.5">
        <span className="text-2xl leading-none font-extrabold font-condensed tabular-nums">{value}</span>
        <span className="hidden truncate text-2xs text-line-dim sm:inline">{note}</span>
      </dd>
    </div>
  );
}

function ClubsPanel({
  clubs,
  pending,
  error,
  onRetry,
  canStart,
}: {
  clubs: MyClub[];
  pending: boolean;
  error: Error | null;
  onRetry: () => void;
  canStart: boolean;
}) {
  return (
    <section className="app-panel min-w-0 overflow-hidden" aria-labelledby="clubs-h">
      <header className="flex items-start justify-between gap-3 border-b border-line/10 px-4 py-4 sm:px-5">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-ball/25 bg-ball/8 text-accent">
            <UsersRound className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id="clubs-h" className="text-lg font-expanded">
              Clubs you run
            </h2>
            <p className="mt-0.5 text-xs text-line-dim">
              {pending
                ? "Loading your clubs"
                : `${clubs.length} ${clubs.length === 1 ? "club" : "clubs"} you own or manage`}
            </p>
          </div>
        </div>
        <Link
          to="/organizer/clubs"
          className="tap inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-line-dim transition-colors hover:text-line"
        >
          All clubs
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      </header>

      <div className="p-4 sm:p-5">
        {pending ? (
          <div className="grid gap-2.5 sm:grid-cols-2">
            {[0, 1].map((i) => (
              <Skeleton key={i} className="h-16 rounded-xl" />
            ))}
          </div>
        ) : error ? (
          <ErrorState message={error.message} onRetry={onRetry} />
        ) : clubs.length === 0 ? (
          <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-line/15 bg-court-deep/20 p-5">
            <span className="grid size-10 place-items-center rounded-full border border-line/15 bg-court-raised/35 text-line-dim">
              <UsersRound className="size-4.5" aria-hidden />
            </span>
            <div>
              <h3 className="text-base font-bold tracking-[-0.02em]">No clubs yet</h3>
              <p className="mt-1 max-w-prose text-sm leading-relaxed text-line-dim">
                {canStart
                  ? "Start a club to post sessions, collect dues and bring your group together."
                  : "Once you're an owner or admin of a club, it shows up here with its members and plans."}
              </p>
            </div>
            {canStart && (
              <Link
                to="/organizer/clubs/new"
                className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line/20 px-4 text-sm font-semibold text-line transition hover:border-line/35"
              >
                <Plus className="size-4" aria-hidden />
                Start a club
              </Link>
            )}
          </div>
        ) : (
          <ul className={cn("grid gap-2.5", clubs.length > 1 && "sm:grid-cols-2")}>
            {clubs.map(({ club }) => (
              <li key={club.id} className="min-w-0">
                <Link
                  to={`/organizer/clubs/${club.type}/${club.slug}/manage`}
                  className="app-card app-card-hover flex h-full items-center gap-3 p-3.5"
                >
                  <ClubLogo name={club.name} url={club.logo_url} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="block truncate text-sm font-bold">{club.name}</span>
                      {club.status === "pending_review" && (
                        <span className="shrink-0 rounded-full border border-signal-amber/30 bg-signal-amber/10 px-1.5 py-0.5 text-2xs font-bold tracking-[0.08em] text-signal-amber uppercase">
                          Review
                        </span>
                      )}
                    </span>
                    <span className="block truncate text-xs text-line-dim">
                      {club.city}
                      {club.member_count > 0 ? ` · ${club.member_count} members` : ""}
                    </span>
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-line-dim" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function MoreToRun({ sessions, tournaments }: { sessions: number | string; tournaments: number | string }) {
  return (
    <section className="app-panel overflow-hidden" aria-labelledby="more-h">
      <header className="flex items-center gap-3 border-b border-line/10 px-4 py-4">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-field/25 bg-field/8 text-success">
          <Trophy className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="more-h" className="text-base font-expanded">
            More to run
          </h2>
          <p className="mt-0.5 text-xs text-line-dim">Sessions, tournaments and money</p>
        </div>
      </header>
      <div className="grid gap-2 p-3 sm:grid-cols-3">
        <Link
          to="/organizer/sessions"
          className="group flex items-center gap-3 rounded-xl border border-line/10 bg-court-deep/20 p-3 transition hover:border-line/25 hover:bg-court-raised/35"
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line/12 bg-court-raised/40 text-success">
            <CalendarPlus className="size-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Sessions</span>
            <span className="block text-xs text-line-dim">{sessions} coming up · live queue</span>
          </span>
          <ArrowRight
            className="size-4 shrink-0 text-line-dim transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>
        <Link
          to="/organizer/tournaments"
          className="group flex items-center gap-3 rounded-xl border border-line/10 bg-court-deep/20 p-3 transition hover:border-line/25 hover:bg-court-raised/35"
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line/12 bg-court-raised/40 text-accent">
            <Award className="size-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Tournaments</span>
            <span className="block text-xs text-line-dim">{tournaments} you run · draws and scoring</span>
          </span>
          <ArrowRight
            className="size-4 shrink-0 text-line-dim transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>
        {/* The phone tab bar leaves Payments out, so the dashboard carries it. */}
        <Link
          to="/organizer/payments"
          className="group flex items-center gap-3 rounded-xl border border-line/10 bg-court-deep/20 p-3 transition hover:border-line/25 hover:bg-court-raised/35"
        >
          <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-line/12 bg-court-raised/40 text-success">
            <Wallet className="size-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">Payments</span>
            <span className="block text-xs text-line-dim">GCash and Maya accounts</span>
          </span>
          <ArrowRight
            className="size-4 shrink-0 text-line-dim transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>
      </div>
    </section>
  );
}
