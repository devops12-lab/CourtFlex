import { Link } from "react-router";
import { ArrowRight, CalendarPlus, Plus, UserRound, UsersRound } from "lucide-react";
import { useMe, useOrganizerClubs } from "@courtflex/api";
import { ClubLogo } from "@courtflex/features";
import { ErrorState, Skeleton } from "@courtflex/ui";
import { PageBack } from "../../components/PageBack";

/** Clubs the organizer runs: only the ones their account owns or administers. */
export function OrganizerClubsPage() {
  const me = useMe();
  const myClubs = useOrganizerClubs();
  const canStart = !!me.data?.can_start_club;
  // Pending clubs stay here for their owner and admins: only hosting waits for approval.
  const running = (myClubs.data ?? []).filter((c) => c.can_manage);
  const members = running.reduce((total, c) => total + c.club.member_count, 0);
  const upcoming = running.reduce((total, c) => total + c.club.upcoming_session_count, 0);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col">
      <PageBack to="/organizer" className="mb-0">
        Organizer
      </PageBack>

      <section className="app-hero mt-3" aria-labelledby="organizer-clubs-h">
        <div className="relative z-10 p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
            <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-ball/25 bg-ball/8 px-2.5 text-[0.62rem] font-bold tracking-[0.12em] text-accent uppercase">
              <UsersRound className="size-3.5" aria-hidden />
              Clubs
            </span>
            {canStart && (
              <Link
                to="/organizer/clubs/new"
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-linear-to-b from-ball-bright to-ball px-5 text-sm font-semibold text-ball-ink shadow-[0_10px_28px_-14px_rgb(252_191_14/0.6)] transition hover:brightness-105 active:scale-[0.98] sm:w-auto"
              >
                <Plus className="size-4" aria-hidden />
                Start a club
              </Link>
            )}
          </div>

          <h1
            id="organizer-clubs-h"
            className="mt-4 text-3xl leading-[1.04] font-extrabold tracking-[-0.04em] sm:text-4xl"
          >
            Clubs you run
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-line/75">
            Only the clubs your account owns or administers show here. Open one to manage members, plans and
            sessions.
          </p>

          {myClubs.data && running.length > 0 && (
            <dl className="mt-6 grid gap-2 rounded-2xl border border-line/12 bg-court-deep/25 p-2 sm:grid-cols-3">
              <HeroStat icon={UsersRound} label="Clubs" value={running.length} />
              <HeroStat icon={UserRound} label="Members" value={members} />
              <HeroStat icon={CalendarPlus} label="Upcoming" value={upcoming} />
            </dl>
          )}
        </div>
      </section>

      {myClubs.isPending ? (
        <div className="mt-5 grid gap-3 sm:mt-6 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-40 rounded-2xl" />
          ))}
        </div>
      ) : myClubs.error ? (
        <div className="mt-5 sm:mt-6">
          <ErrorState message={myClubs.error.message} onRetry={() => myClubs.refetch()} />
        </div>
      ) : running.length === 0 ? (
        <div className="app-panel mt-5 flex flex-col items-start gap-3 p-5 sm:mt-6">
          <span className="grid size-11 place-items-center rounded-full border border-ball/25 bg-ball/10 text-accent">
            <UsersRound className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-lg font-bold tracking-[-0.02em] sm:text-xl">No clubs yet</h2>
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
        <ul className="mt-5 grid gap-3 sm:mt-6 sm:grid-cols-2 xl:grid-cols-3">
          {running.map(({ club }) => (
            <li key={club.id} className="min-w-0">
              <Link
                to={`/organizer/clubs/${club.type}/${club.slug}/manage`}
                className="app-card app-card-hover group flex h-full flex-col gap-4 p-4 sm:p-5"
              >
                <div className="flex items-center gap-3">
                  <ClubLogo name={club.name} url={club.logo_url} />
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-base font-bold tracking-[-0.02em] group-hover:text-accent">
                      {club.name}
                    </h2>
                    <p className="mt-0.5 truncate text-xs text-line-dim">{club.city}</p>
                    {club.status === "pending_review" && (
                      <span className="mt-1 inline-flex rounded-full border border-signal-amber/30 bg-signal-amber/10 px-1.5 py-0.5 text-[0.55rem] font-bold tracking-[0.08em] text-signal-amber uppercase">
                        Waiting for review
                      </span>
                    )}
                  </div>
                  <ArrowRight
                    className="size-4 shrink-0 text-line-dim transition-transform group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </div>

                <dl className="grid grid-cols-2 gap-2 border-t border-line/10 pt-3 text-xs">
                  <div>
                    <dt className="text-[0.6rem] font-bold tracking-[0.12em] text-line-dim uppercase">
                      Members
                    </dt>
                    <dd className="mt-0.5 text-base font-semibold font-condensed tabular-nums">
                      {club.member_count}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[0.6rem] font-bold tracking-[0.12em] text-line-dim uppercase">
                      Upcoming
                    </dt>
                    <dd className="mt-0.5 text-base font-semibold font-condensed tabular-nums">
                      {club.upcoming_session_count}
                    </dd>
                  </div>
                </dl>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function HeroStat({ icon: Icon, label, value }: { icon: typeof UsersRound; label: string; value: number }) {
  return (
    <div className="min-w-0 rounded-xl border border-line/10 bg-court-surface/35 px-3 py-2.5">
      <div className="flex items-center justify-between gap-3 sm:block">
        <dt className="flex min-h-6 items-start gap-1.5 text-[0.56rem] leading-[1.3] font-bold tracking-[0.12em] text-line-dim uppercase">
          <Icon className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />
          <span>{label}</span>
        </dt>
        <dd className="shrink-0 text-2xl leading-none font-extrabold font-condensed tabular-nums sm:mt-1.5">
          {value}
        </dd>
      </div>
    </div>
  );
}
