import { useEffect, useState, type ReactNode } from "react";
import { Timer } from "lucide-react";
import type { MatchDetail, MatchFormat, PersonRef, Side } from "@courtflex/api";
import { Button, cn } from "@courtflex/ui";

/** "to 11, win by 2, cap 15": the rules a match is played by. */
export const gameRules = (format: Pick<MatchFormat, "target" | "win_by" | "cap">) =>
  `to ${format.target}, win by ${format.win_by}${format.cap ? `, cap ${format.cap}` : ""}`;

function useSeconds(from: string | null, running: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(id);
  }, [running]);
  return from ? Math.max(0, Math.floor((now - new Date(from).getTime()) / 1_000)) : 0;
}

/** Time played, and "Time's up" once a match with a limit reaches it. */
export function MatchClock({
  startedAt,
  limitMinutes,
  className,
}: {
  startedAt: string | null;
  limitMinutes?: number;
  className?: string;
}) {
  const seconds = useSeconds(startedAt, startedAt !== null);
  if (!startedAt) return null;

  const isUp = !!limitMinutes && seconds >= limitMinutes * 60;
  return (
    <p
      className={cn(
        "flex items-center gap-1.5 text-sm",
        isUp ? "text-signal-amber" : "text-line-dim",
        className,
      )}
    >
      <Timer className="size-4 shrink-0" aria-hidden />
      <span className="font-semibold tabular-nums" role="timer">
        {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
      </span>
      {limitMinutes ? <span>{isUp ? "Time's up" : `of ${limitMinutes} min`}</span> : null}
    </p>
  );
}

const names = (team: PersonRef[]) => team.map((p) => p.name.split(" ")[0]).join(" & ");

/** Lets the scorer finish a match that time ended, or that can't be played out. */
export function EndMatchEarly({
  m,
  pending,
  disabled,
  onPick,
}: {
  m: MatchDetail;
  pending: boolean;
  disabled: boolean;
  onPick: (winner: Side) => void;
}) {
  const limit = m.format.time_limit_minutes;
  const seconds = useSeconds(m.started_at, !!limit && !!m.started_at);
  const isUp = !!limit && !!m.started_at && seconds >= limit * 60;

  // Games won come first, then the points of the game being played.
  const points = m.state.games[m.state.current]?.points ?? [0, 0];
  const lead = m.state.games_won[0] - m.state.games_won[1] || points[0] - points[1];
  const leader: Side | null = lead === 0 ? null : lead > 0 ? 0 : 1;

  let note: ReactNode = "Pick the winner by hand when time runs out or the score can't finish.";
  if (isUp) {
    note =
      leader === null
        ? "The score is level. Play one more point, then finish the match."
        : `${names(m.teams[leader])} lead ${m.score}. Finish the match, or play the rally out first.`;
  }

  return (
    <div
      role={isUp ? "status" : undefined}
      className={cn(
        "flex flex-col items-center gap-3 rounded-2xl border p-5 text-center",
        isUp ? "border-signal-amber/60 bg-signal-amber/10" : "border-line-faint",
      )}
    >
      <p className="text-base font-semibold">{isUp ? "Time's up" : "End this match early?"}</p>
      <p className="text-sm text-line-dim">{note}</p>
      <div className="flex flex-wrap justify-center gap-2">
        {([0, 1] as const).map((side) => (
          <Button
            key={side}
            variant={isUp && leader === side ? "primary" : "secondary"}
            loading={pending}
            disabled={disabled}
            onClick={() => onPick(side)}
          >
            {names(m.teams[side])} won
          </Button>
        ))}
      </div>
    </div>
  );
}
