import { Clock, Megaphone, Play, Users, X } from "lucide-react";
import type { DashboardCourt } from "@courtflex/api";
import { useMatchAction } from "@courtflex/api";
import { Button, cn, useToast } from "@courtflex/ui";
import { announceCall } from "./useCallChime";

const minutesSince = (iso: string, now: number) =>
  Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));

const courtStatusLabel: Record<DashboardCourt["status"], string> = {
  available: "Open",
  reserved: "Reserved",
  assigned: "Assigned",
  in_play: "In Play",
  transitioning: "Switching",
  maintenance: "Maintenance",
};

export function LiveCourtGrid({
  courts,
  manage,
  sessionId,
  waitingCount,
  playersPerMatch,
  openMatch,
  onPickPlayers,
  now,
}: {
  courts: DashboardCourt[];
  manage: boolean;
  sessionId: string;
  waitingCount: number;
  playersPerMatch: number;
  openMatch?: (matchId: string) => void;
  onPickPlayers?: (courtId: string) => void;
  now: number;
}) {
  return (
    <section aria-label="Courts" className="grid gap-4 sm:grid-cols-2">
      {courts.map((c) => (
        <CourtCard
          key={c.court_id}
          court={c}
          manage={manage}
          sessionId={sessionId}
          waitingCount={waitingCount}
          playersPerMatch={playersPerMatch}
          openMatch={openMatch}
          onPickPlayers={onPickPlayers}
          now={now}
        />
      ))}
    </section>
  );
}

function CourtCard({
  court,
  manage,
  sessionId,
  waitingCount,
  playersPerMatch,
  openMatch,
  onPickPlayers,
  now,
}: {
  court: DashboardCourt;
  manage: boolean;
  sessionId: string;
  waitingCount: number;
  playersPerMatch: number;
  openMatch?: (matchId: string) => void;
  onPickPlayers?: (courtId: string) => void;
  now: number;
}) {
  const match = court.current_match;
  const gameMatchId = match?.game_match_id ?? null;
  const matchAction = useMatchAction(sessionId);
  const toast = useToast();
  const inPlay = court.status === "in_play" && match;

  const act = (action: string) =>
    match &&
    matchAction.mutate(
      { matchId: match.id, action },
      { onError: (e) => toast({ tone: "error", message: e.message }) },
    );

  const startWithScorer = () => {
    if (!match) return;
    matchAction.mutate(
      { matchId: match.id, action: "start" },
      {
        onSuccess: (r) => {
          const createdId = r?.game_match_id;
          const targetId =
            typeof createdId === "string" && createdId ? createdId : gameMatchId;
          if (openMatch && targetId) openMatch(targetId);
        },
        onError: (e) => toast({ tone: "error", message: e.message }),
      },
    );
  };

  const minutes = match?.started_at ? minutesSince(match.started_at, now) : 0;

  return (
    <article
      className={cn(
        "app-card flex flex-col overflow-hidden",
        inPlay && "border-field/25",
        match?.status === "called" && "border-signal-amber/25",
      )}
      aria-label={court.court_name}
    >
      {/* ── Header ───────────────────────────────────── */}
      <header className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              "size-2.5 shrink-0 rounded-full",
              inPlay
                ? "animate-pulse bg-field"
                : match?.status === "called"
                  ? "animate-pulse bg-signal-amber"
                  : court.status === "available"
                    ? "bg-line-dim/40"
                    : "bg-signal-amber",
            )}
            aria-hidden
          />
          <h3 className="text-base font-expanded font-bold tracking-[-0.02em]">
            {court.court_name}
          </h3>
        </div>
        <span
          className={cn(
            "inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[0.68rem] font-bold",
            inPlay
              ? "border-field/30 bg-field/8 text-success"
              : match?.status === "called"
                ? "border-signal-amber/30 bg-signal-amber/8 text-signal-amber"
                : "border-line/15 bg-court-deep/25 text-line-dim",
          )}
        >
          {inPlay && <Clock className="size-3" aria-hidden />}
          {match ? `${minutes} min` : courtStatusLabel[court.status]}
        </span>
      </header>

      {/* ── Court surface ────────────────────────────── */}
      {match ? (
        <div
          className={cn(
            "relative mx-3 overflow-hidden rounded-[12px] border bg-court-outer sm:mx-4",
            match.status === "called"
              ? "border-signal-amber/20"
              : "border-line/10",
          )}
        >
          {/* Net line */}
          <span
            aria-hidden
            className="absolute inset-y-0 left-1/2 w-0 -translate-x-px border-l-2 border-dashed border-line/50"
          />

          <div className="grid grid-cols-2">
            {(["a", "b"] as const).map((side) => {
              const team = side === "a" ? match.team_a : match.team_b;
              return (
                <div
                  key={side}
                  className={cn(
                    "flex min-h-[5.5rem] flex-col justify-center gap-1 px-3.5 py-3.5 sm:min-h-[6.5rem] sm:gap-1.5 sm:px-4 sm:py-4",
                    side === "b" && "text-right",
                  )}
                >
                  {team.map((p) => (
                    <span
                      key={p.id}
                      className="truncate text-[0.94rem] leading-tight font-bold tracking-[-0.01em] sm:text-lg"
                    >
                      {p.name}
                    </span>
                  ))}
                </div>
              );
            })}
          </div>

          {/* Score bar */}
          {match.score && (
            <div className="border-t border-line/10 bg-court-deep/60 py-1.5 text-center sm:py-2">
              <span className="text-xl font-extrabold font-condensed tabular-nums tracking-tight sm:text-2xl">
                {match.score}
              </span>
            </div>
          )}

          {/* Called overlay badge */}
          {match.status === "called" && (
            <div className="absolute top-2 right-2 flex items-center gap-1 rounded-full bg-signal-amber/90 px-2 py-0.5 text-[0.6rem] font-bold tracking-wide text-ball-ink uppercase">
              <Megaphone className="size-2.5" aria-hidden />
              Called
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            if (manage && waitingCount >= playersPerMatch) onPickPlayers?.(court.court_id);
          }}
          disabled={!manage || waitingCount < playersPerMatch}
          className={cn(
            "group mx-3 grid min-h-[5.5rem] place-items-center rounded-[12px] border border-dashed px-4 py-4 text-center transition-colors sm:mx-4 sm:min-h-[6.5rem]",
            manage && waitingCount >= playersPerMatch
              ? "cursor-pointer border-ball/30 bg-ball/[0.03] hover:border-ball/50 hover:bg-ball/[0.06]"
              : "cursor-default border-line-faint bg-court-deep/40",
          )}
        >
          <div>
            {waitingCount >= playersPerMatch ? (
              <>
                <Users className="mx-auto mb-1.5 size-5 text-accent opacity-70" aria-hidden />
                <p className="text-sm font-semibold text-line-dim">
                  Ready for the next match
                </p>
                {manage && (
                  <p className="mt-0.5 text-xs font-medium text-accent/70">
                    Tap to assign players
                  </p>
                )}
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-line-dim">
                  Waiting for players
                </p>
                <p className="mt-0.5 text-xs text-line-dim/70">
                  {waitingCount} in line, {playersPerMatch} needed
                </p>
              </>
            )}
          </div>
        </button>
      )}

      {/* ── Live scorer link ─────────────────────────── */}
      {match && openMatch && gameMatchId && (
        <button
          type="button"
          onClick={() => openMatch(gameMatchId)}
          className="mx-3 mt-2 flex items-center justify-between rounded-[10px] border border-line/10 bg-court-deep/40 px-3.5 py-2 text-sm transition-colors hover:border-line/20 hover:bg-court-raised/40 sm:mx-4"
        >
          <span className="flex items-center gap-2">
            {match.status === "in_progress" && (
              <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-signal-red" />
            )}
            <span className="text-xs font-semibold text-line-dim">
              {match.status === "in_progress" ? "Live scoring" : "Match details"}
            </span>
          </span>
          <span className="text-xs font-bold text-accent">Open</span>
        </button>
      )}

      {/* ── Actions footer ───────────────────────────── */}
      {manage && (
        <footer className="mt-auto flex flex-col gap-2 px-3 pt-3 pb-3 sm:px-4 sm:pb-4">
          {match ? (
            matchAction.isPending ? (
              <Button variant="ghost" className="w-full" disabled>
                Updating...
              </Button>
            ) : match.status === "generated" || match.status === "reserved" ? (
              /* ── Assigned, not yet called ── */
              <div className="flex gap-2">
                <Button
                  variant="primary"
                  className="flex-1"
                  onClick={() => {
                    announceCall(
                      court.court_name,
                      match.team_a.map((p) => p.name),
                      match.team_b.map((p) => p.name),
                    );
                    matchAction.mutate(
                      { matchId: match.id, action: "call" },
                      { onError: (e) => toast({ tone: "error", message: e.message }) },
                    );
                  }}
                >
                  <Megaphone className="size-3.5" aria-hidden />
                  Call Players
                </Button>
                <Button variant="ghost" onClick={() => act("cancel")}>
                  <X className="size-3.5" aria-hidden />
                </Button>
              </div>
            ) : match.status === "called" ? (
              /* ── Called, waiting to start ── */
              <div className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <Button
                    variant="primary"
                    className="flex-1"
                    onClick={startWithScorer}
                  >
                    <Play className="size-3.5" aria-hidden />
                    Start Match
                  </Button>
                  <Button variant="ghost" onClick={() => act("cancel")}>
                    <X className="size-3.5" aria-hidden />
                  </Button>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  className="w-full"
                  onClick={() =>
                    announceCall(
                      court.court_name,
                      match.team_a.map((p) => p.name),
                      match.team_b.map((p) => p.name),
                    )
                  }
                >
                  <Megaphone className="size-3.5" aria-hidden />
                  Call Again
                </Button>
              </div>
            ) : match.status === "in_progress" ? (
              /* ── Match in progress ── */
              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="primary"
                    onClick={() =>
                      matchAction.mutate(
                        { matchId: match.id, action: "complete", winner_side: 0 },
                        { onError: (e) => toast({ tone: "error", message: e.message }) },
                      )
                    }
                  >
                    {match.team_a[0]?.name.split(" ")[0] ?? "Left"} Won
                  </Button>
                  <Button
                    variant="primary"
                    onClick={() =>
                      matchAction.mutate(
                        { matchId: match.id, action: "complete", winner_side: 1 },
                        { onError: (e) => toast({ tone: "error", message: e.message }) },
                      )
                    }
                  >
                    {match.team_b[0]?.name.split(" ")[0] ?? "Right"} Won
                  </Button>
                </div>
                <div className="flex gap-2">
                  {openMatch && gameMatchId && (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="flex-1"
                      onClick={() => openMatch(gameMatchId)}
                    >
                      Open Scorer
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="flex-1"
                    disabled={waitingCount < playersPerMatch}
                    onClick={() => onPickPlayers?.(court.court_id)}
                  >
                    <Users className="size-3.5" aria-hidden />
                    Queue Next
                  </Button>
                </div>
              </div>
            ) : (
              <Button variant="ghost" className="w-full" onClick={() => act("complete")}>
                Clear Court
              </Button>
            )
          ) : (
            <Button
              variant="primary"
              className="w-full"
              disabled={waitingCount < playersPerMatch}
              onClick={() => onPickPlayers?.(court.court_id)}
            >
              <Users className="size-3.5" aria-hidden />
              Assign Players
            </Button>
          )}
        </footer>
      )}

      {/* Bottom spacing when no actions */}
      {!manage && <div className="h-3" />}
    </article>
  );
}
