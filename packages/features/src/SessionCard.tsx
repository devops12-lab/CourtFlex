import { Link } from "react-router";
import type { MatchmakingFormat, OpenPlaySession } from "@courtflex/api";
import { formatTimeRange } from "@courtflex/api";
import { cn, EmptyState, ErrorState, Skeleton } from "@courtflex/ui";
import { AvatarStack } from "./avatar/AvatarStack";
import { ClubLogo } from "./ClubMark";
import { distanceAway } from "./events/EventFilterPanel";
import {
  matchFormatLabels,
  participantStatusLabels,
  pesos,
  playModeLabels,
  sessionStatusLabels,
  sessionTypeLabels,
  shortDay,
  skillLabels,
  teamModeLabels,
} from "./labels";

/** One pip per spot: filled is taken, outlined is open. Big sessions fall back to a bar. */
export function CapacityPips({
  taken,
  capacity,
  waitlist = 0,
}: {
  taken: number;
  capacity: number;
  waitlist?: number;
}) {
  const left = Math.max(capacity - taken, 0);
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
      {capacity <= 12 ? (
        <span className="flex flex-wrap gap-[3px]" aria-hidden>
          {Array.from({ length: capacity }, (_, i) => (
            <span
              key={i}
              className={cn("size-2 rounded-full", i < taken ? "bg-line" : "border border-line-dim/60")}
            />
          ))}
        </span>
      ) : (
        <span className="h-1.5 w-20 shrink-0 overflow-hidden rounded-full bg-court-raised" aria-hidden>
          <span
            className="block h-full bg-line"
            style={{ width: `${Math.min(taken / capacity, 1) * 100}%` }}
          />
        </span>
      )}
      <span className="text-sm font-condensed">
        <span className="font-semibold">
          {taken}/{capacity}
        </span>{" "}
        <span className="text-line-dim">
          {left === 0 ? (waitlist ? `full, ${waitlist} waiting` : "full") : `${left} open`}
        </span>
      </span>
    </div>
  );
}

function StatusTag({ session }: { session: OpenPlaySession }) {
  const s = session.status;
  if (session.lifecycle_stage === "draft") {
    return (
      <span className="inline-flex h-6 shrink-0 items-center rounded-sm border border-dashed border-line/50 px-2 text-xs font-semibold">
        Draft
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-sm px-2 text-xs font-semibold",
        s === "live" && "bg-ball text-ball-ink",
        s === "published" && "border border-line/50",
        s === "pending_approval" && "border border-dashed border-signal-amber text-signal-amber",
        (s === "cancelled" || s === "rejected") && "border border-signal-red/60 text-signal-red",
        s === "completed" && "border border-line-faint text-line-dim",
      )}
    >
      {s === "live" && <span className="size-1.5 animate-pulse rounded-full bg-ball-ink" aria-hidden />}
      {s === "pending_approval" ? "Pending" : s === "rejected" ? "Turned down" : sessionStatusLabels[s]}
    </span>
  );
}

/** A session as a ticket: who runs it, when, where, how full, and what it costs. */
export function SessionCard({ session: s, to }: { session: OpenPlaySession; to: string }) {
  const mine = s.my_registration;
  return (
    <Link to={to} className="group app-card app-card-hover flex min-w-0 flex-col overflow-hidden">
      {s.cover_url && (
        <img src={s.cover_url} alt="" loading="lazy" className="aspect-[3/1] w-full object-cover" />
      )}
      <div className="flex items-center gap-2 px-4 pt-4 sm:px-5">
        <ClubLogo name={s.organizer.name} url={s.organizer.logo_url} size="sm" />
        <span className="min-w-0 flex-1 truncate text-sm text-line-dim">{s.organizer.name}</span>
        <StatusTag session={s} />
      </div>
      <div className="px-4 pt-3 pb-4 sm:px-5">
        <h3 className="text-lg leading-snug font-bold tracking-[-0.02em] group-hover:text-accent">
          {s.title}
        </h3>
        <p className="mt-1 text-xl font-semibold font-condensed">
          {formatTimeRange(s.starts_at, s.ends_at, "Asia/Manila").replace(/ (?=[AP]M)/g, "\u00a0")}
          <span className="ml-2 inline-block text-base font-normal whitespace-nowrap text-line-dim">
            {shortDay(s.starts_at)}
          </span>
        </p>
        <p className="mt-1 text-sm text-line-dim">
          {s.venue.name}, {s.courts.map((c) => c.name).join(" and ")}
          {s.distance_km != null && ` · ${distanceAway(s.distance_km)}`}
        </p>
        <ul className="mt-3 flex flex-wrap gap-1.5 text-xs">
          <li className="rounded-full bg-court-raised/80 px-2.5 py-1">{skillLabels[s.skill_level]}</li>
          <li className="rounded-full bg-court-raised/80 px-2.5 py-1">{sessionTypeLabels[s.session_type]}</li>
          {s.play_mode && (
            <li className="rounded-full bg-court-raised/80 px-2.5 py-1">{playModeLabels[s.play_mode]}</li>
          )}
          {s.team_mode === "fixed_partners" && (
            <li className="rounded-full border border-ball/30 px-2.5 py-1 text-accent">
              {teamModeLabels[s.team_mode]}
            </li>
          )}
          {s.members_only && (
            <li className="rounded-full border border-ball/30 px-2.5 py-1 text-accent">Members only</li>
          )}
          {s.access && s.access !== "public" && (
            <li className="rounded-full border border-ball/30 px-2.5 py-1 text-accent">
              {s.access === "private" ? "Invited players only" : "Link only"}
            </li>
          )}
          {s.groups?.map((group) => (
            <li key={group.id} className="rounded-full border border-line/15 px-2.5 py-1">
              {group.name}
            </li>
          ))}
        </ul>
        {s.match_format && s.match_format in matchFormatLabels && (
          <p className="mt-2 text-xs text-line-dim">
            {matchFormatLabels[s.match_format as MatchmakingFormat]}
          </p>
        )}
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t court-line bg-court-deep/20 px-4 py-3 sm:px-5">
        <span className="flex min-w-0 items-center gap-2">
          <AvatarStack players={(s.faces ?? []).slice(0, 3)} />
          <CapacityPips taken={s.registered_count} capacity={s.capacity} waitlist={s.waitlist_count} />
        </span>
        <span className="text-right">
          <span className="block font-semibold font-condensed">{pesos(s.fee)}</span>
          {Number(s.member_fee) < Number(s.fee) && (
            <span className="block text-xs text-line-dim">members {pesos(s.member_fee)}</span>
          )}
        </span>
      </div>
      {mine && (
        <div
          className={cn(
            "px-4 py-2.5 text-sm font-semibold sm:px-5",
            mine.status === "waitlisted" || mine.status === "requested"
              ? "bg-signal-amber/15 text-signal-amber"
              : "bg-court-outer text-line",
          )}
        >
          {mine.status === "waitlisted"
            ? `You're number ${mine.waitlist_position} on the waitlist`
            : mine.status === "requested"
              ? "Waiting for the host's approval"
              : mine.status === "declined"
                ? "The host didn't approve your request"
                : `You're ${participantStatusLabels[mine.status].toLowerCase()}`}
        </div>
      )}
    </Link>
  );
}

export function SessionGrid({
  sessions,
  loading,
  error,
  onRetry,
  linkTo,
  empty,
}: {
  sessions: OpenPlaySession[] | undefined;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
  linkTo: (s: OpenPlaySession) => string;
  empty: { title: string; body?: string; action?: React.ReactNode };
}) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-60" />
        ))}
      </div>
    );
  }
  if (error) return <ErrorState message={error.message} onRetry={onRetry} />;
  if (!sessions?.length) return <EmptyState title={empty.title} body={empty.body} action={empty.action} />;
  return (
    <div data-guide="session list" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {sessions.map((s) => (
        <SessionCard key={s.id} session={s} to={linkTo(s)} />
      ))}
    </div>
  );
}
