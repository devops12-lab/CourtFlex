import { useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router";
import type { LucideIcon } from "lucide-react";
import {
  ArrowUpRight,
  CalendarDays,
  CircleCheck,
  Clock3,
  Info,
  MapPin,
  ShieldCheck,
  Sparkles,
  Timer,
  Trophy,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import type { SessionDetail, SessionStatus } from "@courtflex/api";
import {
  formatDateShort,
  formatTime,
  formatTimeRange,
  useDashboard,
  useMe,
  useSession,
  useSessionAction,
  useSessionLeaderboard,
} from "@courtflex/api";
import { Button, cn, ErrorState, Skeleton, useOnline, useToast } from "@courtflex/ui";
import {
  CancelSessionButton,
  ClubLogo,
  DeleteSessionButton,
  PlayerAvatar,
  PlayoffBracketPanel,
  breadcrumbSchema,
  participantStatusLabels,
  pesos,
  sessionTypeLabels,
  shortDay,
  skillLabels,
  sportsEventSchema,
  useSeo,
} from "@courtflex/features";
import { PageBack } from "../components/PageBack";
import { FeePaymentSheet } from "../components/FeePaymentSheet";

const TZ = "Asia/Manila";

type RosterEntry = SessionDetail["roster"][number];

/** Say how to pay using only the channels the host has turned on. */
function payPhrase(channels: SessionDetail["payment_channels"]): string {
  const online = Array.from(
    new Set(
      (channels ?? [])
        .filter((channel) => channel.type !== "cash")
        .map((channel) => (channel.type === "gcash" ? "GCash" : "Maya")),
    ),
  );

  if (online.length === 0) {
    return "in cash at the venue";
  }

  const list = online.length === 1 ? online[0] : `${online.slice(0, -1).join(", ")} or ${online.at(-1)}`;

  return `by ${list} or cash`;
}

export function SessionPage() {
  const { sessionId } = useParams();
  const session = useSession(sessionId);
  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageBack to="/sessions">Open play</PageBack>
      {session.isPending && <SessionSkeleton />}
      {session.error && <ErrorState message={session.error.message} onRetry={() => session.refetch()} />}
      {session.data && <View session={session.data} />}
    </div>
  );
}

function View({ session: s }: { session: SessionDetail }) {
  const me = useMe();
  useSeo({
    title: `${s.title} — Open Play`,
    description:
      s.description?.trim() ||
      `Join ${s.title} pickleball open play at ${s.venue.name}${s.venue.city ? ` in ${s.venue.city}` : ""}. Hosted by ${s.organizer.name} on CourtFlex.`,
    canonicalPath: `/sessions/${s.id}`,
    jsonLd: [
      sportsEventSchema({
        name: s.title,
        description: s.description,
        path: `/sessions/${s.id}`,
        startDate: s.starts_at,
        endDate: s.ends_at,
        locationName: s.venue.name,
        city: s.venue.city,
        organizerName: s.organizer.name,
      }),
      breadcrumbSchema([
        { name: "Home", path: "/" },
        { name: "Open Play", path: "/sessions" },
        { name: s.title, path: `/sessions/${s.id}` },
      ]),
    ],
  });

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      <SessionHero session={s} />

      {(s.my_scorer_assignments?.length ?? 0) > 0 && (
        <ScorerAssignmentBanner assignments={s.my_scorer_assignments!} />
      )}

      {s.status === "live" && s.my_registration && !s.can_manage && (
        <LiveStatusBanner session={s} viewerId={me.data?.id} />
      )}

      <div
        className={cn(
          "grid items-start gap-5 lg:gap-6",
          !s.can_manage && "lg:grid-cols-[minmax(0,1fr)_21rem]",
        )}
      >
        {!s.can_manage && (
          <RegistrationBox
            session={s}
            signedIn={!!me.data}
            className="lg:sticky lg:top-24 lg:col-start-2 lg:row-start-1 lg:self-start"
          />
        )}

        <div className={cn("flex min-w-0 flex-col gap-5", !s.can_manage && "lg:col-start-1 lg:row-start-1")}>
          {s.can_manage && <ManageCard session={s} />}
          {s.my_registration && (s.status === "live" || s.status === "completed") && (
            <PlayerOpenPlayLeaderboard session={s} viewerId={me.data?.id} />
          )}
          {(s.status === "live" || s.status === "completed") && (
            <PlayoffBracketPanel session={s} canManage={false} />
          )}
          <AboutCard session={s} />
          <DetailsCard session={s} />
          <RosterCard session={s} viewerId={me.data?.id} />
        </div>
      </div>
    </div>
  );
}

function ScorerAssignmentBanner({
  assignments,
}: {
  assignments: NonNullable<SessionDetail["my_scorer_assignments"]>;
}) {
  return (
    <section
      aria-label="Your umpire and scorer assignments"
      className="app-panel border-ball/40 bg-ball/8 p-4 sm:p-5"
    >
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-4 shrink-0 text-accent" aria-hidden />
          <p className="text-xs font-bold tracking-[0.12em] text-accent uppercase">
            Assigned as Umpire / Live Scorer
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          {assignments.map((item) => {
            const isLive = item.game_match_id !== null;
            return (
              <div
                key={`${item.court_id}-${item.open_play_match_id ?? "court"}`}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/12 bg-court-deep/40 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-line">{item.court_name}</p>
                  <p className="mt-0.5 text-xs text-line-dim">
                    {isLive
                      ? "Match is live. Tap to open Live Scorer and record scores."
                      : "Waiting for the host to start the match on this court."}
                  </p>
                </div>
                <Link
                  to={item.live_url}
                  className={cn(
                    "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-bold transition",
                    isLive
                      ? "bg-ball text-ball-ink hover:bg-ball-bright"
                      : "border border-ball/40 bg-ball/12 text-accent hover:bg-ball/20",
                  )}
                >
                  {isLive ? "Open Live Scorer" : "Open Court Scorer"}
                  <ArrowUpRight className="size-4" aria-hidden />
                </Link>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function PlayerOpenPlayLeaderboard({
  session: s,
  viewerId,
}: {
  session: SessionDetail;
  viewerId?: string;
}) {
  const board = useSessionLeaderboard(s.id, { per_page: 50 }, true);
  const entries = board.data?.entries ?? [];
  const mine = entries.find(
    (e) =>
      (s.my_registration && e.participant_id === s.my_registration.id) ||
      (viewerId && e.player.id === viewerId),
  );

  return (
    <section aria-label="Session stats and leaderboard" className="flex flex-col gap-4">
      {mine && (
        <div className="app-panel border-ball/30 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="app-eyebrow">
                <Trophy className="size-3.5" aria-hidden />
                Your Open Play Stats
              </p>
              <h2 className="mt-1 text-lg font-extrabold tracking-[-0.02em]">
                Rank #{mine.rank ?? "—"} · {mine.player.name}
              </h2>
            </div>
            {mine.status_label && (
              <span className="rounded-full border border-field/30 bg-field/10 px-3 py-1 text-xs font-bold text-success">
                {mine.status_label}
              </span>
            )}
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-xl border border-line/10 bg-court-deep/35 px-3 py-2.5">
              <dt className="text-[0.65rem] font-bold tracking-wider text-line-dim uppercase">Points</dt>
              <dd className="mt-0.5 text-xl font-extrabold font-condensed tabular-nums text-accent">
                {mine.points ?? 0}
              </dd>
            </div>
            <div className="rounded-xl border border-line/10 bg-court-deep/35 px-3 py-2.5">
              <dt className="text-[0.65rem] font-bold tracking-wider text-line-dim uppercase">W–L</dt>
              <dd className="mt-0.5 text-xl font-extrabold font-condensed tabular-nums">
                {mine.wins}–{mine.losses}
              </dd>
            </div>
            <div className="rounded-xl border border-line/10 bg-court-deep/35 px-3 py-2.5">
              <dt className="text-[0.65rem] font-bold tracking-wider text-line-dim uppercase">Win %</dt>
              <dd className="mt-0.5 text-xl font-extrabold font-condensed tabular-nums">
                {mine.win_pct}%
              </dd>
            </div>
            <div className="rounded-xl border border-line/10 bg-court-deep/35 px-3 py-2.5">
              <dt className="text-[0.65rem] font-bold tracking-wider text-line-dim uppercase">Games</dt>
              <dd className="mt-0.5 text-xl font-extrabold font-condensed tabular-nums">{mine.games}</dd>
            </div>
            <div className="rounded-xl border border-line/10 bg-court-deep/35 px-3 py-2.5">
              <dt className="text-[0.65rem] font-bold tracking-wider text-line-dim uppercase">Pt Diff</dt>
              <dd
                className={cn(
                  "mt-0.5 text-xl font-extrabold font-condensed tabular-nums",
                  (mine.point_diff ?? 0) > 0
                    ? "text-success"
                    : (mine.point_diff ?? 0) < 0
                      ? "text-signal-red"
                      : "",
                )}
              >
                {(mine.point_diff ?? 0) > 0 ? `+${mine.point_diff}` : (mine.point_diff ?? 0)}
              </dd>
            </div>
          </dl>
        </div>
      )}

      <div className="app-panel overflow-hidden">
        <header className="flex items-center justify-between gap-3 border-b border-line/10 px-5 py-4">
          <div className="flex items-center gap-2">
            <Trophy className="size-4 text-accent" aria-hidden />
            <h2 className="text-base font-bold tracking-[-0.02em]">Session Leaderboard</h2>
          </div>
          <span className="text-xs font-semibold text-line-dim tabular-nums">
            {entries.length} {entries.length === 1 ? "player" : "players"}
          </span>
        </header>
        {board.isPending ? (
          <div className="p-5">
            <Skeleton className="h-32 rounded-xl" />
          </div>
        ) : entries.length === 0 ? (
          <p className="px-5 py-6 text-center text-sm text-line-dim">
            Standings will appear once matches are recorded.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">Open Play session leaderboard</caption>
              <thead>
                <tr className="border-b border-line/10 text-left text-[0.66rem] font-bold tracking-[0.12em] text-line-dim uppercase">
                  <th scope="col" className="py-2.5 pl-5 pr-2">Rank</th>
                  <th scope="col" className="py-2.5 pr-3">Player</th>
                  <th scope="col" className="py-2.5 px-2 text-right">Pts</th>
                  <th scope="col" className="py-2.5 px-2 text-right">W–L</th>
                  <th scope="col" className="hidden py-2.5 px-2 text-right sm:table-cell">Win %</th>
                  <th scope="col" className="py-2.5 pl-2 pr-5 text-right">Diff</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/8">
                {entries.map((row, idx) => {
                  const isMe = mine?.participant_id === row.participant_id;
                  const rank = row.rank ?? idx + 1;
                  return (
                    <tr key={row.participant_id} className={cn(isMe && "bg-ball/10")}>
                      <td className="py-2.5 pl-5 pr-2 font-condensed font-bold tabular-nums">
                        #{rank}
                      </td>
                      <td className="py-2.5 pr-3">
                        <span className={cn("font-semibold", isMe && "text-accent")}>
                          {row.player.name}
                        </span>
                        {isMe && (
                          <span className="ml-2 rounded-full bg-ball/20 px-2 py-0.5 text-[0.6rem] font-bold text-accent uppercase">
                            You
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right font-condensed font-bold tabular-nums">
                        {row.points ?? 0}
                      </td>
                      <td className="py-2.5 px-2 text-right font-condensed tabular-nums">
                        {row.wins}–{row.losses}
                      </td>
                      <td className="hidden py-2.5 px-2 text-right font-condensed text-line-dim tabular-nums sm:table-cell">
                        {row.win_pct}%
                      </td>
                      <td className="py-2.5 pl-2 pr-5 text-right font-condensed tabular-nums text-line-dim">
                        {(row.point_diff ?? 0) > 0 ? `+${row.point_diff}` : (row.point_diff ?? 0)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}

function LiveStatusBanner({ session: s, viewerId }: { session: SessionDetail; viewerId?: string }) {
  const dash = useDashboard(s.id, true);
  if (!dash.data || !s.my_registration) return null;
  const d = dash.data;
  const myId = s.my_registration.id;

  // Check if on court (player entries carry the user id, not the participant id)
  const onCourt =
    viewerId !== undefined
      ? d.courts.find(
          (c) =>
            c.current_match &&
            [...c.current_match.team_a, ...c.current_match.team_b].some(
              (p) => p.id === viewerId,
            ),
        )
      : undefined;
  if (onCourt) {
    return (
      <div className="app-panel flex items-center gap-4 border-field/35 p-5 shadow-[0_24px_70px_-42px_rgb(13_148_136/0.55)] sm:p-6">
        <span className="grid size-10 shrink-0 place-items-center rounded-full border border-field/30 bg-field/10">
          <span className="size-2.5 animate-pulse rounded-full bg-field" aria-hidden />
        </span>
        <div>
          <p className="text-lg font-bold tracking-[-0.02em]">
            You're on <span className="text-success">{onCourt.court_name}</span>
          </p>
          <p className="mt-0.5 text-sm text-line-dim">Your match is in progress. Good luck!</p>
        </div>
      </div>
    );
  }

  // Check if in up_next
  const upNext =
    viewerId !== undefined
      ? d.up_next.find((m) =>
          [...m.team_a, ...m.team_b].some((p) => p.id === viewerId),
        )
      : undefined;
  if (upNext) {
    return (
      <div className="app-panel flex items-center gap-4 border-ball/35 p-5 shadow-[0_24px_70px_-42px_rgb(5_150_105/0.35)] sm:p-6">
        <span className="grid size-10 shrink-0 place-items-center rounded-full border border-ball/30 bg-ball/10">
          <span className="size-2.5 animate-pulse rounded-full bg-ball" aria-hidden />
        </span>
        <div>
          <p className="text-lg font-bold tracking-[-0.02em] text-accent">Up next — get ready!</p>
          <p className="mt-0.5 text-sm text-line-dim">Head to the courts, your match is about to start.</p>
        </div>
      </div>
    );
  }

  // Check queue position
  const inQueue = d.queue.participants.find((p) => p.participant_id === myId);
  if (inQueue && inQueue.position > 0) {
    return (
      <div className="app-panel flex items-center gap-4 p-5 sm:p-6">
        <span className="grid size-12 shrink-0 place-items-center rounded-full border border-ball/25 bg-ball/10">
          <span className="text-xl font-extrabold font-condensed text-accent">
            {inQueue.position}
          </span>
        </span>
        <div>
          <p className="text-[0.62rem] font-bold tracking-[0.14em] text-line-dim uppercase">
            Your position in the queue
          </p>
          <p className="mt-1 text-sm font-semibold">
            {inQueue.games_played} {inQueue.games_played === 1 ? "game" : "games"} played
          </p>
        </div>
      </div>
    );
  }

  return null;
}

function SessionHero({ session: s }: { session: SessionDetail }) {
  const left = Math.max(s.capacity - s.registered_count, 0);

  return (
    <header className="app-hero">
      <div className="relative z-10 flex flex-col gap-6 p-5 sm:p-7 lg:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={s.status} />
            <span className="app-kicker">
              <Trophy className="size-3.5" aria-hidden />
              {sessionTypeLabels[s.session_type]}
            </span>
            {s.members_only && <span className="app-kicker border-ball/30 text-accent">Members only</span>}
          </div>

          {s.organizer.type === "personal" ? (
            <span className="inline-flex min-h-10 max-w-full items-center gap-2.5 rounded-full border border-line/15 bg-court-deep/25 py-1 pr-3 pl-1.5 text-sm font-semibold text-line-dim">
              <ClubLogo name={s.organizer.name} url={s.organizer.logo_url} size="sm" />
              <span className="truncate">{s.organizer.name}</span>
            </span>
          ) : (
            <Link
              to={`/clubs/${s.organizer.type}/${s.organizer.slug}`}
              className="group inline-flex min-h-10 max-w-full items-center gap-2.5 rounded-full border border-line/15 bg-court-deep/25 py-1 pr-3 pl-1.5 text-sm font-semibold text-line-dim transition-colors hover:border-line/30 hover:text-line"
            >
              <ClubLogo name={s.organizer.name} url={s.organizer.logo_url} size="sm" />
              <span className="truncate">{s.organizer.name}</span>
              <ArrowUpRight
                className="size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                aria-hidden
              />
            </Link>
          )}
        </div>

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_auto] xl:items-end">
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-sm text-line-dim">
              <MapPin className="size-4 shrink-0 text-accent" aria-hidden />
              <span className="font-medium text-line">{s.venue.name}</span>
              <span aria-hidden>·</span>
              <span>{s.venue.city}</span>
            </p>

            <h1 className="mt-3 max-w-3xl text-3xl leading-[1.03] font-expanded font-extrabold tracking-[-0.03em] sm:text-4xl">
              {s.title}
            </h1>

            <div className="mt-4 flex flex-wrap gap-2">
              <Tag icon={Sparkles}>{skillLabels[s.skill_level]}</Tag>
              <Tag icon={Users}>
                {s.courts.length} {s.courts.length === 1 ? "court" : "courts"}
              </Tag>
              <Tag icon={Timer}>{durationLabel(s.starts_at, s.ends_at)}</Tag>
            </div>
          </div>

          <DateTicket session={s} />
        </div>

        {s.status_reason && (s.status === "cancelled" || s.status === "rejected") && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-signal-red/30 bg-signal-red/8 px-4 py-3 text-sm text-line">
            <Info className="mt-0.5 size-4 shrink-0 text-signal-red" aria-hidden />
            <p>{s.status_reason}</p>
          </div>
        )}

        <div className="grid gap-2.5 border-t border-line/10 pt-4 sm:grid-cols-3">
          <HeroMetric
            icon={Users}
            label="Players"
            value={`${s.registered_count}/${s.capacity}`}
            detail={
              left === 0
                ? s.waitlist_count > 0
                  ? `${s.waitlist_count} on the waitlist`
                  : "Session full"
                : `${left} spots open`
            }
          />
          <HeroMetric
            icon={Wallet}
            label="Entry"
            value={pesos(s.fee)}
            detail={
              Number(s.member_fee) < Number(s.fee)
                ? `Members ${pesos(s.member_fee)}`
                : `Pay ${payPhrase(s.payment_channels)}`
            }
          />
          <HeroMetric
            icon={Clock3}
            label="Starts"
            value={startHint(s)}
            detail={formatTime(s.starts_at, TZ)}
          />
        </div>
      </div>
      <CourtArt />
    </header>
  );
}

function DateTicket({ session: s }: { session: SessionDetail }) {
  const parts = dateParts(s.starts_at);

  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-ball/20 bg-court-deep/40 p-3 shadow-[0_18px_45px_-30px_rgb(0_0_0/0.9)] sm:min-w-[17rem]">
      <div className="grid h-16 w-14 shrink-0 place-items-center rounded-xl border border-ball/25 bg-ball/10">
        <span className="text-[0.58rem] font-bold tracking-[0.16em] text-accent uppercase">
          {parts.weekday}
        </span>
        <span className="text-2xl leading-none font-extrabold font-condensed">{parts.day}</span>
        <span className="text-[0.58rem] font-bold tracking-[0.12em] text-line-dim uppercase">
          {parts.month}
        </span>
      </div>
      <div className="min-w-0">
        <p className="text-[0.62rem] font-bold tracking-[0.14em] text-line-dim uppercase">Session time</p>
        <p className="mt-1 text-lg leading-tight font-bold font-condensed">
          {formatTimeRange(s.starts_at, s.ends_at, TZ)}
        </p>
        <p className="mt-1 text-xs text-line-dim">{durationLabel(s.starts_at, s.ends_at)}</p>
      </div>
    </div>
  );
}

function HeroMetric({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-2xl border border-line/10 bg-court-deep/25 px-3.5 py-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-full border border-line/15 bg-court-raised/45 text-line-dim">
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-[0.6rem] font-bold tracking-[0.14em] text-line-dim uppercase">{label}</p>
        <p className="mt-0.5 truncate text-base font-bold font-condensed">{value}</p>
        <p className="truncate text-[0.68rem] text-line-dim">{detail}</p>
      </div>
    </div>
  );
}

function Tag({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line/12 bg-court-deep/25 px-3 text-xs font-semibold text-line-dim">
      <Icon className="size-3.5 text-accent" aria-hidden />
      {children}
    </span>
  );
}

function AboutCard({ session: s }: { session: SessionDetail }) {
  return (
    <section aria-labelledby="about-session-h" className="app-panel p-5 sm:p-6">
      <SectionIntro eyebrow="The session" title="About this game" id="about-session-h" />

      <p className="mt-4 max-w-prose leading-relaxed text-line-dim">
        {s.description || "The host hasn't added a description yet. Join the session and meet the group."}
      </p>

      <div className="mt-5 grid gap-2.5 sm:grid-cols-3">
        <InfoTile icon={Sparkles} label="Level" value={skillLabels[s.skill_level]} />
        <InfoTile icon={Trophy} label="Format" value={sessionTypeLabels[s.session_type]} />
        <InfoTile
          icon={MapPin}
          label="Courts"
          value={s.courts.map((court) => court.name).join(", ") || "Assigned by the host"}
        />
      </div>

      {s.members_only && (
        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-ball/25 bg-ball/8 p-3.5 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
          <p>
            This session is for <span className="font-semibold text-line">{s.organizer.name}</span> members.
            Join the club first, then come back to register.
          </p>
        </div>
      )}
    </section>
  );
}

function DetailsCard({ session: s }: { session: SessionDetail }) {
  const memberFee = Number(s.member_fee) < Number(s.fee);
  const cancellation =
    s.cancellation_hours > 0
      ? `Free until ${s.cancellation_hours} hours before start`
      : "No free cancellation";

  return (
    <section aria-labelledby="session-details-h" className="app-panel p-5 sm:p-6">
      <SectionIntro eyebrow="Game plan" title="When, where, and what to know" id="session-details-h" />

      <dl className="mt-5 grid gap-2.5 sm:grid-cols-2">
        <DetailTile icon={CalendarDays} label="Date" value={formatDateShort(s.starts_at, TZ)} />
        <DetailTile icon={Clock3} label="Time" value={formatTimeRange(s.starts_at, s.ends_at, TZ)} />
        <DetailTile
          icon={MapPin}
          label="Where"
          value={`${s.venue.name} · ${s.courts.map((court) => court.name).join(", ") || "Courts assigned by host"}`}
        />
        <DetailTile
          icon={Wallet}
          label="Entry"
          value={memberFee ? `${pesos(s.fee)}, members ${pesos(s.member_fee)}` : pesos(s.fee)}
        />
        <DetailTile
          icon={Timer}
          label="Registration closes"
          value={`${shortDay(s.registration_deadline, TZ)}, ${formatTime(s.registration_deadline, TZ)}`}
        />
        <DetailTile icon={ShieldCheck} label="Cancellation" value={cancellation} />
        <DetailTile icon={UserRound} label="Host" value={s.host.name} />
        <DetailTile
          icon={Users}
          label="Who can join"
          value={s.members_only ? `${s.organizer.name} members` : "Open to everyone"}
        />
      </dl>
    </section>
  );
}

function DetailTile({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex gap-3 rounded-2xl border border-line/10 bg-court-deep/25 p-3.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-full border border-line/15 bg-court-raised/45 text-accent">
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <dt className="text-[0.62rem] font-bold tracking-[0.13em] text-line-dim uppercase">{label}</dt>
        <dd className="mt-1 text-sm leading-relaxed font-medium">{value}</dd>
      </div>
    </div>
  );
}

function InfoTile({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-line/10 bg-court-deep/25 p-3.5">
      <span className="inline-flex items-center gap-1.5 text-[0.62rem] font-bold tracking-[0.12em] text-line-dim uppercase">
        <Icon className="size-3.5 text-accent" aria-hidden />
        {label}
      </span>
      <p className="mt-1.5 text-sm font-semibold">{value}</p>
    </div>
  );
}

function ManageCard({ session: s }: { session: SessionDetail }) {
  const me = useMe();
  const navigate = useNavigate();
  // This page is public; organizer accounts run their sessions from the organizer area.
  const base = me.data?.is_organizer ? `/organizer/sessions/${s.id}` : `/sessions/${s.id}`;
  return (
    <section aria-labelledby="manage-session-h" className="app-panel border-ball/25 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="app-eyebrow">
            <Sparkles className="size-3.5" aria-hidden />
            Host tools
          </p>
          <h2 id="manage-session-h" className="mt-2 text-xl font-bold tracking-[-0.02em]">
            You're running this session
          </h2>
          <p className="mt-1 max-w-prose text-sm text-line-dim">
            Check players in, open the queue, or adjust the details before the first serve.
          </p>
        </div>
        <span className="grid size-10 place-items-center rounded-full border border-ball/30 bg-ball/10 text-accent">
          <Trophy className="size-5" aria-hidden />
        </span>
      </div>

      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Link
          to={`${base}/run`}
          className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-ball px-5 text-sm font-bold text-ball-ink shadow-[0_12px_30px_-16px_rgb(5_150_105/0.7)] transition hover:brightness-105"
        >
          {s.status === "live" ? "Open courts and queue" : "Check-in and players"}
          <ArrowUpRight className="size-4" aria-hidden />
        </Link>
        {(s.status === "published" || s.status === "pending_approval" || s.status === "cancelled") && (
          <>
            {(s.status === "published" || s.status === "pending_approval") && (
              <>
                <Link
                  to={`${base}/edit`}
                  className="inline-flex h-11 items-center justify-center rounded-full border border-line/20 px-5 text-sm font-semibold transition-colors hover:border-line/35 hover:bg-court-raised/50"
                >
                  Edit session
                </Link>
                <CancelSessionButton session={s} />
              </>
            )}
            <DeleteSessionButton
              session={s}
              onDeleted={() => navigate(me.data?.is_organizer ? "/organizer/sessions" : "/sessions")}
            />
          </>
        )}
      </div>
    </section>
  );
}

function RosterCard({ session: s, viewerId }: { session: SessionDetail; viewerId?: string }) {
  const openSpots = Math.max(s.capacity - s.registered_count, 0);
  const fill = s.capacity > 0 ? Math.min(100, Math.round((s.registered_count / s.capacity) * 100)) : 0;
  const roster = s.roster;

  return (
    <section aria-labelledby="roster-h" className="app-panel overflow-hidden">
      <div className="p-5 sm:p-6">
        <SectionIntro
          eyebrow="The group"
          title="Who's coming"
          id="roster-h"
          action={
            <span
              className={cn(
                "inline-flex h-8 items-center rounded-full border px-3 text-xs font-semibold",
                openSpots === 0
                  ? "border-signal-amber/35 bg-signal-amber/10 text-signal-amber"
                  : "border-field/30 bg-field/8 text-success",
              )}
            >
              {openSpots === 0 ? "Full house" : `${openSpots} spots open`}
            </span>
          }
        />

        <div className="mt-4">
          <div className="flex items-center justify-between gap-3 text-xs text-line-dim">
            <span>
              <span className="font-semibold text-line">{s.registered_count}</span> registered
            </span>
            <span>
              {s.waitlist_count > 0 ? `${s.waitlist_count} on the waitlist` : `${s.capacity} player capacity`}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Session capacity"
            aria-valuemin={0}
            aria-valuemax={s.capacity}
            aria-valuenow={Math.min(s.registered_count, s.capacity)}
            className="mt-2 h-2 overflow-hidden rounded-full bg-court-deep/70"
          >
            <div
              className={cn(
                "h-full rounded-full transition-[width] duration-500",
                openSpots === 0
                  ? "bg-linear-to-r from-signal-amber to-ball"
                  : "bg-linear-to-r from-field to-ball",
              )}
              style={{ width: `${fill}%` }}
            />
          </div>
        </div>
      </div>

      {roster.length === 0 ? (
        <div className="border-t border-line/10 px-5 py-8 text-center sm:px-6">
          <span className="mx-auto grid size-11 place-items-center rounded-full border border-line/15 bg-court-raised/45 text-accent">
            <Users className="size-5" aria-hidden />
          </span>
          <p className="mt-3 font-semibold">No one yet. Be the first.</p>
          <p className="mt-1 text-sm text-line-dim">Your name will show up here once you register.</p>
        </div>
      ) : (
        <ul className="grid gap-2 border-t border-line/10 bg-court-deep/15 p-3 sm:grid-cols-2 sm:p-4">
          {roster.map((r) => (
            <RosterRow key={r.player.id} row={r} isViewer={r.player.id === viewerId} />
          ))}
        </ul>
      )}
    </section>
  );
}

function RosterRow({ row: r, isViewer }: { row: RosterEntry; isViewer: boolean }) {
  const waitlisted = r.status === "waitlisted";
  const checkedIn = r.status === "checked_in";

  return (
    <li className="flex min-w-0 items-center gap-3 rounded-2xl border border-line/8 bg-court-surface/55 px-3 py-2.5">
      <PlayerAvatar
        name={r.player.name}
        src={r.player.avatar_url}
        style={r.player.avatar_style}
        frame={r.player.avatar_frame}
        size="sm"
      />
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 items-center gap-1.5 text-sm font-semibold">
          <span className="truncate">{r.player.name}</span>
          {isViewer && (
            <span className="shrink-0 rounded-full bg-ball/15 px-1.5 py-0.5 text-[0.58rem] font-bold tracking-[0.08em] text-accent uppercase">
              You
            </span>
          )}
        </p>
        <p className="mt-0.5 text-xs text-line-dim">{rosterStatus(r)}</p>
      </div>
      <span
        className={cn(
          "shrink-0 rounded-full px-2 py-1 text-[0.6rem] font-bold tracking-[0.08em] uppercase",
          waitlisted
            ? "bg-signal-amber/12 text-signal-amber"
            : checkedIn
              ? "bg-field/10 text-success"
              : "bg-court-deep/40 text-line-dim",
        )}
      >
        {waitlisted ? "Waitlist" : checkedIn ? "Here" : "Coming"}
      </span>
    </li>
  );
}

/** Register, join the waitlist, or cancel, with the rules shown before you commit. */
function RegistrationBox({
  session: s,
  signedIn,
  className,
}: {
  session: SessionDetail;
  signedIn: boolean;
  className?: string;
}) {
  const action = useSessionAction(s.id);
  const toast = useToast();
  const online = useOnline();
  const [payOpen, setPayOpen] = useState(false);
  const fee = Number(s.fee) > 0 ? s.fee : "0.00";
  const mine = s.my_registration;
  const registration = mine && mine.status !== "cancelled" ? mine : null;
  const open =
    (s.status === "published" || s.status === "live") && new Date() < new Date(s.registration_deadline);
  const full = s.registered_count >= s.capacity;
  const canCancelFree = registration !== null && new Date() < new Date(registration.cancel_until);
  const left = Math.max(s.capacity - s.registered_count, 0);
  const joined = registration !== null;
  const waitlisted = registration?.status === "waitlisted";
  const fill = s.capacity > 0 ? Math.min(100, Math.round((s.registered_count / s.capacity) * 100)) : 0;

  const run = (a: "join" | "waitlist" | "leave", ok: string) =>
    action.mutate({ action: a }, { onSuccess: () => toast({ tone: "success", message: ok }) });

  let body: ReactNode;
  if (registration) {
    const checkedIn = registration.status === "checked_in";
    const played = registration.status === "completed";

    body = (
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "mt-0.5 grid size-9 shrink-0 place-items-center rounded-full border",
              waitlisted
                ? "border-signal-amber/30 bg-signal-amber/10 text-signal-amber"
                : "border-field/30 bg-field/10 text-success",
            )}
          >
            {waitlisted ? (
              <Timer className="size-4.5" aria-hidden />
            ) : (
              <CircleCheck className="size-4.5" aria-hidden />
            )}
          </span>
          <div>
            <p className="text-lg leading-tight font-bold">
              {waitlisted
                ? `You're number ${registration.waitlist_position} on the waitlist`
                : played
                  ? "You played in this session"
                  : checkedIn
                    ? "You're checked in"
                    : "You're in"}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-line-dim">
              {waitlisted
                ? "If a spot opens, you move in automatically and it shows here."
                : played
                  ? "This session is finished. Your spot is part of the record."
                  : registration.fee_status === "free"
                    ? "No fee for you. Just show up ready to play."
                    : registration.fee_status === "paid"
                      ? `Fee paid: ${pesos(registration.fee_due)}. You're all set.`
                      : registration.fee_status === "pending"
                        ? `Payment sent: ${pesos(registration.fee_due)}. The host is checking your receipt.`
                        : `Pay ${pesos(registration.fee_due)} to the host at check-in.`}
            </p>
          </div>
        </div>

        {(registration.status === "registered" || waitlisted) && (
          <>
            {waitlisted || canCancelFree ? (
              <div className="flex flex-col gap-2.5">
                <p className="text-xs leading-relaxed text-line-dim">
                  {waitlisted
                    ? "You can leave the waitlist any time."
                    : `Free to cancel until ${formatDateShort(registration.cancel_until, TZ)}, ${formatTime(registration.cancel_until, TZ)}.`}
                </p>
                <Button
                  variant="danger"
                  className="w-full"
                  loading={action.isPending}
                  disabled={!online}
                  onClick={() =>
                    run("leave", waitlisted ? "You left the waitlist." : "Registration cancelled.")
                  }
                >
                  {waitlisted ? "Leave waitlist" : "Cancel registration"}
                </Button>
              </div>
            ) : (
              <p className="rounded-2xl border border-line/10 bg-court-deep/25 p-3 text-xs leading-relaxed text-line-dim">
                Cancellations have closed. Message the host, {s.host.name}, if you can't come.
              </p>
            )}
          </>
        )}
      </div>
    );
  } else if (!signedIn && open) {
    const next = encodeURIComponent(`/sessions/${s.id}`);
    body = (
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-xl leading-tight font-bold">
            {full ? "This session is full" : `${left} ${left === 1 ? "spot" : "spots"} left`}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-line-dim">
            {Number(s.fee) === 0 ? "Free to play. " : `${pesos(s.fee)} per player, ${payPhrase(s.payment_channels)}. `}
            Sign in to {full ? "join the waitlist" : "reserve your spot"}.
          </p>
        </div>
        <Link
          to={`/login?next=${next}`}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-ball px-5 text-sm font-bold text-ball-ink transition-[background-color,box-shadow,transform] duration-200 hover:bg-ball-bright hover:shadow-[0_12px_32px_-14px_rgb(5_150_105/0.7)] active:scale-[0.98]"
        >
          Sign in to {full ? "join the waitlist" : "register"}
          <ArrowUpRight className="size-4" aria-hidden />
        </Link>
        <Link
          to={`/register?next=${next}`}
          className="inline-flex h-11 w-full items-center justify-center rounded-full border border-line/20 px-5 text-sm font-semibold text-line-dim transition-colors hover:border-line/35 hover:bg-court-raised/50 hover:text-line"
        >
          New here? Create a free account
        </Link>
      </div>
    );
  } else if (!open) {
    body = (
      <div className="flex items-start gap-3">
        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full border border-line/15 bg-court-raised/45 text-line-dim">
          <Info className="size-4.5" aria-hidden />
        </span>
        <p className="text-sm leading-relaxed text-line-dim">
          {s.status === "completed"
            ? "This session has ended."
            : s.status === "cancelled"
              ? "This session was cancelled."
              : s.status === "pending_approval"
                ? "This session is waiting for the venue's approval. Registration opens once it's approved."
                : "Registration has closed."}
        </p>
      </div>
    );
  } else {
    body = (
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-xl leading-tight font-bold">
            {full ? "This session is full" : `${left} ${left === 1 ? "spot" : "spots"} left`}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-line-dim">
            {Number(s.fee) === 0
              ? "Free to play."
              : Number(s.member_fee) < Number(s.fee)
                ? `${pesos(s.fee)}, or ${pesos(s.member_fee)} for ${s.organizer.name} members. Pay ${payPhrase(s.payment_channels)}.`
                : `${pesos(s.fee)} per player, ${payPhrase(s.payment_channels)}.`}{" "}
            {s.cancellation_hours > 0
              ? `Free to cancel until ${s.cancellation_hours} hours before the start.`
              : "Check the host's cancellation policy."}
          </p>
        </div>

        {full ? (
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            loading={action.isPending}
            disabled={!online}
            onClick={() => run("waitlist", "You're on the waitlist.")}
          >
            Join waitlist
          </Button>
        ) : (
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            loading={action.isPending}
            disabled={!online}
            onClick={() =>
              Number(fee) > 0 ? setPayOpen(true) : run("join", `You're in. See you at ${s.venue.name}.`)
            }
          >
            Register{Number(fee) > 0 ? ` · ${pesos(fee)}` : ""}
          </Button>
        )}

        {s.waitlist_count > 0 && (
          <p className="text-center text-xs text-line-dim">
            {s.waitlist_count} {s.waitlist_count === 1 ? "player is" : "players are"} already waiting.
          </p>
        )}
      </div>
    );
  }

  return (
    <>
      <FeePaymentSheet
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title="Pay your session fee"
        description={`${s.title} · ${s.venue.name}`}
        channels={s.payment_channels}
        amount={fee}
        pending={action.isPending}
        error={action.error}
        submitLabel="Register and send payment"
        onSubmit={(values) =>
          action.mutate(
            { action: "join", ...values },
            {
              onSuccess: () => {
                setPayOpen(false);
                toast({
                  tone: "success",
                  message:
                    values.payment_method === "cash"
                      ? `You're in. Pay ${pesos(fee)} at the venue.`
                      : "Payment sent. Your spot is held until the host confirms it.",
                });
              },
            },
          )
        }
      />
      <aside
        aria-label="Your registration"
        className={cn(
          "app-panel overflow-hidden",
          waitlisted
            ? "border-signal-amber/35 shadow-[0_24px_70px_-42px_rgb(255_148_64/0.35)]"
            : joined
              ? "border-field/35 shadow-[0_24px_70px_-42px_rgb(13_148_136/0.55)]"
              : undefined,
          className,
        )}
      >
        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="app-eyebrow">
                {waitlisted
                  ? "Waitlist spot"
                  : joined
                    ? "Your spot"
                    : full
                      ? "Waitlist"
                      : "Reserve your spot"}
              </p>
              <p className="mt-2 text-3xl leading-none font-extrabold font-condensed">{pesos(s.fee)}</p>
              <p className="mt-1 text-sm text-line-dim">
                {Number(s.fee) === 0
                  ? "Free to play"
                  : Number(s.member_fee) < Number(s.fee)
                    ? `Members ${pesos(s.member_fee)}`
                    : `per player, ${payPhrase(s.payment_channels)}`}
              </p>
            </div>
            <div className="text-right">
              <p
                className={cn(
                  "text-2xl leading-none font-extrabold font-condensed",
                  left === 0 ? "text-signal-amber" : "text-success",
                )}
              >
                {left === 0 ? "Full" : left}
              </p>
              <p className="mt-1 text-[0.64rem] font-bold tracking-[0.12em] text-line-dim uppercase">
                {left === 0 ? `${s.waitlist_count} waiting` : "spots open"}
              </p>
            </div>
          </div>

          <div
            role="progressbar"
            aria-label="Session capacity"
            aria-valuemin={0}
            aria-valuemax={s.capacity}
            aria-valuenow={Math.min(s.registered_count, s.capacity)}
            className="mt-4 h-1.5 overflow-hidden rounded-full bg-court-deep/70"
          >
            <div
              className={cn(
                "h-full rounded-full",
                left === 0 ? "bg-signal-amber" : "bg-linear-to-r from-field to-ball",
              )}
              style={{ width: `${fill}%` }}
            />
          </div>

          <div className="mt-5">{body}</div>

          {action.error && (
            <p role="alert" className="mt-3 text-sm text-signal-red">
              {action.error.message}
            </p>
          )}
        </div>

        <div className="border-t border-line/10 bg-court-deep/20 p-5">
          <div className="flex items-center gap-3">
            <ClubLogo name={s.organizer.name} url={s.organizer.logo_url} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-[0.6rem] font-bold tracking-[0.12em] text-line-dim uppercase">Hosted by</p>
              <p className="mt-0.5 truncate text-sm font-semibold">{s.host.name}</p>
            </div>
            {s.organizer.type !== "personal" && (
              <Link
                to={`/clubs/${s.organizer.type}/${s.organizer.slug}`}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full border border-line/15 px-2.5 text-xs font-semibold text-line-dim transition-colors hover:border-line/30 hover:text-line"
              >
                Club
                <ArrowUpRight className="size-3" aria-hidden />
              </Link>
            )}
          </div>

          <div className="mt-4 flex items-start gap-2 border-t border-line/8 pt-3 text-xs leading-relaxed text-line-dim">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />
            <p>
              {s.cancellation_hours > 0
                ? `Free cancellation until ${s.cancellation_hours} hours before the start.`
                : "Check the host's cancellation policy before registering."}
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}

function StatusPill({ status }: { status: SessionStatus }) {
  const live = status === "live";

  return (
    <span
      className={cn(
        "inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs font-bold",
        live && "border-ball/60 bg-ball text-ball-ink",
        status === "published" && "border-line/20 bg-court-raised/55 text-line",
        status === "pending_approval" &&
          "border-dashed border-signal-amber/60 bg-signal-amber/10 text-signal-amber",
        status === "completed" && "border-line/15 text-line-dim",
        (status === "cancelled" || status === "rejected") &&
          "border-signal-red/45 bg-signal-red/8 text-signal-red",
      )}
    >
      {(live || status === "published") && (
        <span
          className={cn("size-1.5 rounded-full", live ? "animate-pulse bg-ball-ink" : "bg-field")}
          aria-hidden
        />
      )}
      {statusLabel(status)}
    </span>
  );
}

function SectionIntro({
  eyebrow,
  title,
  id,
  action,
}: {
  eyebrow: string;
  title: string;
  id?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="app-eyebrow">{eyebrow}</p>
        <h2 id={id} className="mt-2 text-xl font-bold tracking-[-0.025em] sm:text-2xl">
          {title}
        </h2>
      </div>
      {action}
    </div>
  );
}

function CourtArt() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 420 260"
      className="pointer-events-none absolute -right-14 -bottom-24 hidden h-72 w-[26rem] text-line/10 sm:block"
    >
      <g fill="none" stroke="currentColor" strokeWidth="1.5">
        <rect x="30" y="40" width="360" height="180" rx="4" />
        <path d="M150 40v180M270 40v180M30 130h120M270 130h120" />
        <path d="M210 40v180" strokeDasharray="6 7" />
      </g>
      <circle cx="332" cy="88" r="8" fill="var(--color-ball)" opacity="0.7" />
    </svg>
  );
}

function SessionSkeleton() {
  return (
    <div className="flex flex-col gap-5">
      <Skeleton className="h-72 rounded-[28px]" />
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <Skeleton className="h-80 rounded-[20px] lg:col-start-2 lg:row-start-1" />
        <div className="flex flex-col gap-5 lg:col-start-1 lg:row-start-1">
          <Skeleton className="h-40 rounded-[20px]" />
          <Skeleton className="h-64 rounded-[20px]" />
        </div>
      </div>
    </div>
  );
}

function statusLabel(status: SessionStatus): string {
  switch (status) {
    case "live":
      return "Live now";
    case "published":
      return "Upcoming";
    case "pending_approval":
      return "Awaiting approval";
    case "completed":
      return "Finished";
    case "cancelled":
      return "Cancelled";
    case "rejected":
      return "Turned down";
  }
}

function rosterStatus(r: RosterEntry): string {
  if (r.status === "waitlisted") return `Waitlist #${r.waitlist_position ?? "—"}`;
  if (r.status === "checked_in") return "Checked in and ready";
  if (r.status === "registered") return "Ready to play";
  return participantStatusLabels[r.status];
}

function dateParts(iso: string) {
  const date = new Date(iso);
  return {
    weekday: new Intl.DateTimeFormat("en-PH", { weekday: "short", timeZone: TZ }).format(date),
    day: new Intl.DateTimeFormat("en-PH", { day: "numeric", timeZone: TZ }).format(date),
    month: new Intl.DateTimeFormat("en-PH", { month: "short", timeZone: TZ }).format(date),
  };
}

function startHint(s: SessionDetail): string {
  if (s.status === "live") return "Now";
  const start = new Date(s.starts_at);
  const key = (date: Date) =>
    new Intl.DateTimeFormat("en-CA", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      timeZone: TZ,
    }).format(date);
  const startKey = key(start);
  if (startKey === key(new Date())) return "Today";
  if (startKey === key(new Date(Date.now() + 86_400_000))) return "Tomorrow";
  return shortDay(s.starts_at, TZ);
}

function durationLabel(startsAt: string, endsAt: string): string {
  const minutes = Math.max(
    0,
    Math.round((new Date(endsAt).getTime() - new Date(startsAt).getTime()) / 60_000),
  );
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`;
}
