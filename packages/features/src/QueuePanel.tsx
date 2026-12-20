import { ArrowUp, Coffee, ListOrdered, RotateCcw } from "lucide-react";
import type { DashboardQueue } from "@courtflex/api";
import { useParticipantControl } from "@courtflex/api";
import { Button, cn, EmptyState, useToast } from "@courtflex/ui";

const minutesSince = (iso: string, now: number) =>
  Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));

const BUSY_STATES = ["reserved", "called", "on_court", "playing"];

export function QueuePanel({
  queue,
  manage,
  sessionId,
  now,
  playersPerMatch = 4,
}: {
  queue: DashboardQueue;
  manage: boolean;
  sessionId: string;
  now: number;
  playersPerMatch?: number;
}) {
  const control = useParticipantControl(sessionId);
  const toast = useToast();

  const waiting = queue.participants.filter((p) => p.position > 0);
  const busy = queue.participants.filter(
    (p) => p.position <= 0 && p.state !== undefined && BUSY_STATES.includes(p.state),
  );
  const resting = queue.participants.filter(
    (p) => p.position <= 0 && !(p.state !== undefined && BUSY_STATES.includes(p.state)),
  );

  const act = (participantId: string, action: string, msg?: string) =>
    control.mutate(
      { participantId, action },
      {
        onSuccess: () => msg && toast({ tone: "success", message: msg }),
        onError: (e) => toast({ tone: "error", message: e.message }),
      },
    );

  const lastPlayed = (iso?: string | null, waitingSince?: string) => {
    if (iso) {
      return `last played ${minutesSince(iso, now)} min ago`;
    }
    return waitingSince ? "first game today" : "not played yet";
  };

  return (
    <section aria-labelledby="queue-h" className="app-card overflow-hidden">
      {/* Header */}
      <div className="flex items-start justify-between px-5 pt-5 pb-3 sm:px-6 sm:pt-6">
        <div>
          <p className="app-eyebrow">
            <ListOrdered className="size-3.5" aria-hidden />
            Queue
          </p>
          <h3 id="queue-h" className="mt-1 text-base font-bold tracking-[-0.02em]">
            Queue
          </h3>
        </div>
        <div className="text-right">
          <p className="text-xl leading-none font-extrabold font-condensed">{queue.total_waiting}</p>
          <p className="mt-0.5 text-[0.62rem] font-bold tracking-[0.12em] text-line-dim uppercase">
            {queue.avg_wait_minutes > 0 ? `~${Math.round(queue.avg_wait_minutes)} min avg` : "waiting"}
          </p>
        </div>
      </div>

      {/* Waiting list */}
      {waiting.length === 0 ? (
        <div className="px-5 pb-5 sm:px-6 sm:pb-6">
          <EmptyState
            title="No one is waiting"
            body={
              manage
                ? "Players join the line after checking in or finishing a game."
                : "Everyone is on a court."
            }
          />
        </div>
      ) : (
        <div className="px-3 pb-3 sm:px-4 sm:pb-4">
          {/* Next group highlight */}
          {waiting.length >= playersPerMatch && (
            <p className="mb-1 px-2 text-[0.62rem] font-bold tracking-[0.14em] text-accent uppercase">
              Next game
            </p>
          )}

          <ol className={cn(waiting.length > 8 && "max-h-[28rem] overflow-y-auto overscroll-contain scrollbar-thin")}>
            {waiting.map((w, i) => {
              const isNextGroup = i < playersPerMatch;
              const waitMin = w.waiting_minutes ?? minutesSince(w.waiting_since, now);

              return (
                <li
                  key={w.participant_id}
                  className={cn(
                    "flex items-center gap-3 rounded-[10px] px-2 py-2.5 transition-colors",
                    isNextGroup && "bg-court-surface/60",
                    i === playersPerMatch - 1 && "mb-2",
                  )}
                >
                  {/* Position */}
                  <span
                    className={cn(
                      "grid size-8 shrink-0 place-items-center rounded-full text-sm font-extrabold font-condensed",
                      isNextGroup
                        ? "border border-ball/25 bg-ball/10 text-accent"
                        : "border border-line-faint text-line-dim",
                    )}
                  >
                    {w.position}
                  </span>

                  {/* Player info */}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold leading-tight">{w.player.name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[0.68rem] text-line-dim">
                      <span className="font-semibold text-line-dim">{w.state_label ?? "Waiting"}</span>
                      <span aria-hidden>·</span>
                      <span>
                        {w.games_played} {w.games_played === 1 ? "game" : "games"}
                      </span>
                      <span aria-hidden>·</span>
                      <span>{waitMin > 0 ? `${waitMin} min wait` : "just joined"}</span>
                      <span aria-hidden>·</span>
                      <span>{lastPlayed(w.last_played_at, w.waiting_since)}</span>
                      <FairnessIndicator score={w.fairness_score} />
                    </p>
                  </div>

                  {/* Actions */}
                  {manage && (
                    <span className="flex shrink-0 gap-0.5">
                      {i > 0 && (
                        <button
                          type="button"
                          onClick={() => act(w.participant_id, "move-up")}
                          className="grid size-8 place-items-center rounded-full text-line-dim transition-colors hover:bg-court-raised hover:text-line"
                          aria-label={`Move ${w.player.name} up`}
                        >
                          <ArrowUp className="size-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          act(w.participant_id, "rest", `${w.player.name} is sitting out.`)
                        }
                        className="grid size-8 place-items-center rounded-full text-line-dim transition-colors hover:bg-court-raised hover:text-line"
                        aria-label={`Let ${w.player.name} sit out`}
                      >
                        <Coffee className="size-3.5" />
                      </button>
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {/* On court or called */}
      {busy.length > 0 && (
        <div className="border-t border-line-faint px-5 py-4 sm:px-6">
          <p className="mb-2.5 text-[0.62rem] font-bold tracking-[0.14em] text-line-dim uppercase">
            On court / called
          </p>
          <ul className="flex flex-col gap-1.5">
            {busy.map((b) => (
              <li
                key={b.participant_id}
                className="flex items-center justify-between gap-3 rounded-lg border border-line-faint bg-court-deep/25 px-3 py-2"
              >
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold">{b.player.name}</span>
                  <span className="block text-[0.65rem] text-line-dim">
                    {b.games_played} {b.games_played === 1 ? "game" : "games"} played
                    {b.match_status ? ` · ${b.match_status.replace(/_/g, " ")}` : ""}
                  </span>
                </span>
                <span className="shrink-0 rounded-full border border-ball/25 bg-ball/10 px-2 py-0.5 text-[0.6rem] font-bold tracking-[0.08em] text-accent uppercase">
                  {b.state_label ?? b.state}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Sitting out */}
      {resting.length > 0 && (
        <div className="border-t border-line-faint px-5 py-4 sm:px-6">
          <p className="mb-2.5 text-[0.62rem] font-bold tracking-[0.14em] text-line-dim uppercase">
            Sitting out
          </p>
          <ul className="flex flex-wrap gap-2">
            {resting.map((r) => (
              <li
                key={r.participant_id}
                className="flex items-center gap-2 rounded-full border border-line-faint bg-court-deep/25 py-1 pr-1.5 pl-3"
              >
                <span className="text-xs font-semibold">{r.player.name}</span>
                {manage && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      act(r.participant_id, "return", `${r.player.name} is back in line.`)
                    }
                  >
                    <RotateCcw className="size-3" aria-hidden />
                    Back
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function FairnessIndicator({ score }: { score: number }) {
  if (score <= 0) return null;

  return (
    <span
      className={cn(
        "inline-block size-1.5 shrink-0 rounded-full",
        score >= 0.7 ? "bg-field" : score >= 0.4 ? "bg-signal-amber" : "bg-line-dim/50",
      )}
      title={`Priority: ${Math.round(score * 100)}%`}
      aria-label={`Fairness priority ${Math.round(score * 100)} percent`}
    />
  );
}
