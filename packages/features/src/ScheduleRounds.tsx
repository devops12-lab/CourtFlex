import { useState, type ReactNode } from "react";
import type {
  DashboardSchedule,
  PreviewMatch,
  ScheduledMatch,
  SchedulePerson,
  ScheduleRound,
  SessionDetail,
} from "@courtflex/api";
import { useSchedule } from "@courtflex/api";
import { Button, cn } from "@courtflex/ui";

const FIRST_ROUNDS = 3;

const names = (people: SchedulePerson[]) => people.map((p) => p.name).join(" & ");

const stateLabels: Record<ScheduledMatch["state"], string> = {
  planned: "Planned",
  blocked: "Can't be played",
  live: "On now",
  done: "Finished",
  skipped: "Skipped",
};

/** Rounds one under another, the current ones first. */
export function ScheduleRounds<M extends PreviewMatch>({
  rounds,
  from = 1,
  viewerId,
  actions,
}: {
  rounds: Array<ScheduleRound<M>>;
  /** The first round to show before "Show all". */
  from?: number;
  /** Marks this player's own matches. */
  viewerId?: string;
  actions?: (match: M) => ReactNode;
}) {
  const [showAll, setShowAll] = useState(false);
  const start = Math.min(
    Math.max(
      0,
      rounds.findIndex((r) => r.number >= from),
    ),
    Math.max(0, rounds.length - FIRST_ROUNDS),
  );
  const shown = showAll ? rounds : rounds.slice(start, start + FIRST_ROUNDS);

  return (
    <div className="flex flex-col gap-4">
      <ol className="flex flex-col gap-4">
        {shown.map((round) => (
          <li key={round.number} className="flex flex-col gap-2">
            <h4 className="text-sm font-bold">Round {round.number}</h4>
            <ul className="grid gap-2 md:grid-cols-2">
              {round.matches.map((match, index) => (
                <MatchRow key={index} match={match} viewerId={viewerId} actions={actions?.(match)} />
              ))}
            </ul>
            {round.resting.length > 0 && (
              <p className="text-xs text-line-dim">Sitting out: {round.resting.join(", ")}</p>
            )}
          </li>
        ))}
      </ol>
      {rounds.length > FIRST_ROUNDS && (
        <Button size="sm" className="self-start" onClick={() => setShowAll(!showAll)}>
          {showAll ? "Show fewer rounds" : `Show all ${rounds.length} rounds`}
        </Button>
      )}
    </div>
  );
}

function MatchRow({
  match,
  viewerId,
  actions,
}: {
  match: PreviewMatch & Partial<ScheduledMatch>;
  viewerId?: string;
  actions?: ReactNode;
}) {
  const mine = !!viewerId && [...match.team_a, ...match.team_b].some((p) => p.id === viewerId);
  const { state } = match;

  return (
    <li
      className={cn(
        "flex min-w-0 flex-col gap-1.5 rounded-xl border p-3 text-sm",
        mine ? "border-ball/50 bg-ball/8" : "border-line/12",
        state === "skipped" && "text-line-dim",
      )}
    >
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs text-line-dim">
        <span>
          {match.court_name ?? "Any free court"}
          {mine && " · Your match"}
        </span>
        {state && (
          <span
            className={cn(
              "font-semibold",
              state === "live" && "text-accent",
              state === "blocked" && "text-signal-amber",
            )}
          >
            {stateLabels[state]}
            {match.score ? ` ${match.score}` : ""}
          </span>
        )}
      </p>
      <p className="break-words">
        <span className={cn("font-semibold", match.winner_side === 0 && "text-accent")}>
          {names(match.team_a)}
        </span>
        <span className="text-xs text-line-dim"> vs </span>
        <span className={cn("font-semibold", match.winner_side === 1 && "text-accent")}>
          {names(match.team_b)}
        </span>
      </p>
      {(match.waiting_for?.length ?? 0) > 0 && (
        <p className="text-xs text-signal-amber">
          {match.waiting_for!.join(", ")} {match.waiting_for!.length === 1 ? "isn't" : "aren't"}{" "}
          {state === "blocked" ? "in this line anymore." : "here yet."}
        </p>
      )}
      {actions}
    </li>
  );
}

/** The first round that still has something to play. */
export const currentRound = (rounds: Array<ScheduleRound<ScheduledMatch>>) =>
  rounds.find((r) => r.matches.some((m) => m.state === "planned" || m.state === "live"))?.number ??
  rounds.at(-1)?.number;

/** How far each schedule is, on the live board. */
export function ScheduleProgress({ schedules, manage }: { schedules: DashboardSchedule[]; manage: boolean }) {
  return (
    <section aria-label="Schedule" className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
      {schedules.map((s) => (
        <article key={s.group_id ?? "all"} className="app-card flex flex-col gap-1 p-3.5">
          <h3 className="text-sm font-bold">{s.group_name ? `${s.group_name} schedule` : "Schedule"}</h3>
          <p className="text-xs text-line-dim">
            {s.round === null ? "All rounds played" : `Round ${s.round} of ${s.last_round}`} · {s.done} of{" "}
            {s.total} matches finished
          </p>
          {manage && s.blocked > 0 && (
            <p className="text-xs font-semibold text-signal-amber">
              {s.blocked} {s.blocked === 1 ? "match has" : "matches have"} someone who left. Rebuild the rest
              in the Schedule tab.
            </p>
          )}
          {manage && s.unscheduled > 0 && (
            <p className="text-xs font-semibold text-signal-amber">
              {s.unscheduled} checked-in {s.unscheduled === 1 ? "player isn't" : "players aren't"} on the
              schedule. Rebuild it to add them.
            </p>
          )}
        </article>
      ))}
    </section>
  );
}

/** The schedule as players see it, with their own matches marked. */
export function PlayerSchedule({ session, viewerId }: { session: SessionDetail; viewerId?: string }) {
  const schedule = useSchedule(session.id, session.status === "live");
  if (!schedule.data?.length) return null;

  // A player in a group sees their group's rounds first.
  const mine = session.skill_groups?.my_group_id;
  const lines = [...schedule.data].sort((a, b) => Number(b.group_id === mine) - Number(a.group_id === mine));

  return (
    <section aria-labelledby="player-schedule" className="app-panel flex flex-col gap-5 p-5 sm:p-6">
      <div>
        <h2 id="player-schedule" className="text-lg font-bold">
          Schedule
        </h2>
        <p className="text-sm text-line-dim">Courts and order can change as matches finish.</p>
      </div>
      {lines.map((line) => (
        <div key={line.group_id ?? "all"} className="flex flex-col gap-3">
          {line.group_name && <h3 className="font-bold">{line.group_name}</h3>}
          <ScheduleRounds rounds={line.rounds} from={currentRound(line.rounds)} viewerId={viewerId} />
        </div>
      ))}
    </section>
  );
}
