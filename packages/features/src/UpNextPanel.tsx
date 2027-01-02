import { useState } from "react";
import { Clock, Megaphone, Play, Plus, Sparkles, X } from "lucide-react";
import type { UpNextMatch } from "@courtflex/api";
import { useMatchAction } from "@courtflex/api";
import { Button, cn, useToast, ConfirmSheet } from "@courtflex/ui";
import { AdvanceTeamSheet } from "./ResultReviews";
import {
  announceCall,
  cancelAnnouncement,
  playCallChime,
  rememberQueuedCall,
  speakCall,
} from "./useCallChime";
import { AvatarStack } from "./avatar/AvatarStack";

export function UpNextPanel({
  matches,
  manage,
  sessionId,
  courts,
  isPlayoffs = false,
  onAddMatch,
  onAutoMatch,
  autoMatching = false,
}: {
  matches: UpNextMatch[];
  manage: boolean;
  sessionId: string;
  courts?: Array<{ court_id: string; court_name: string; status?: string }>;
  isPlayoffs?: boolean;
  onAddMatch?: () => void;
  onAutoMatch?: () => void;
  autoMatching?: boolean;
}) {
  const courtName = (courtId: string | null) =>
    (courtId && courts?.find((c) => c.court_id === courtId)?.court_name) ?? "the court";
  // While every court plays, a call puts the match first in line for the next
  // free court instead of calling the players now.
  const hasFreeCourt = !courts || courts.some((c) => c.status === undefined || c.status === "available");
  const matchAction = useMatchAction(sessionId);
  const toast = useToast();
  // One mutation hook is shared by every card, so scope the spinner to the
  // match whose action is actually running.
  const pendingMatchId = matchAction.isPending ? matchAction.variables?.matchId : undefined;

  return (
    <section aria-labelledby="upnext-h" data-guide="up next" className="app-card overflow-hidden">
      {/* ── Header ───────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 pb-3 sm:px-6 sm:pt-5">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-full border border-signal-amber/25 bg-signal-amber/8">
            <Clock className="size-4 text-signal-amber" aria-hidden />
          </span>
          <div className="flex items-center gap-2">
            <h3 id="upnext-h" className="text-base font-bold tracking-[-0.02em] whitespace-nowrap">
              Up Next
            </h3>
            {isPlayoffs && (
              <span className="rounded-full border border-ball/30 bg-ball/10 px-2 py-0.5 text-2xs font-bold text-accent">
                Playoff Bracket
              </span>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-6 items-center rounded-full border border-line/15 bg-court-deep/25 px-2.5 text-xs font-semibold text-line-dim tabular-nums">
            {matches.length} {matches.length === 1 ? "match" : "matches"}
          </span>
          {manage && !isPlayoffs && hasFreeCourt && onAutoMatch && (
            <Button size="sm" variant="primary" loading={autoMatching} onClick={onAutoMatch}>
              <Sparkles className="size-3.5" aria-hidden />
              Auto-Match
            </Button>
          )}
          {manage && !isPlayoffs && onAddMatch && (
            <Button size="sm" variant="secondary" onClick={onAddMatch}>
              <Plus className="size-3.5" aria-hidden />
              Add match
            </Button>
          )}
        </div>
      </div>

      {matches.length > 0 && (
        <p className="px-4 pb-3 text-xs text-line-dim sm:px-6">
          {isPlayoffs
            ? "Queued strictly from the Playoff Bracket. The next ready bracket match moves to a court as soon as one is free."
            : "The first match moves to a court as soon as one is free."}
        </p>
      )}

      {/* ── Match list ───────────────────────────────── */}
      {matches.length === 0 ? (
        <p className="px-4 pt-0 pb-4 text-sm text-line-dim sm:px-6 sm:pb-5">
          {isPlayoffs
            ? "All ready playoff matches are currently on court. Next round matches will appear here as winners advance."
            : "No upcoming matches yet. Pick players to plan the next one."}
        </p>
      ) : (
        <div className="flex flex-col gap-2.5 px-3 pb-3 sm:gap-3 sm:px-4 sm:pb-4">
          {matches.map((m, i) => (
            <UpNextMatchCard
              key={m.id}
              sessionId={sessionId}
              match={m}
              index={i}
              manage={manage}
              courtName={courtName(m.court_id)}
              matchAction={matchAction}
              toast={toast}
              pendingMatchId={pendingMatchId}
              canCall={hasFreeCourt}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function UpNextMatchCard({
  sessionId,
  match: m,
  index: i,
  manage,
  courtName,
  matchAction,
  toast,
  pendingMatchId,
  canCall,
}: {
  sessionId: string;
  match: UpNextMatch;
  index: number;
  manage: boolean;
  courtName: string;
  matchAction: ReturnType<typeof useMatchAction>;
  toast: ReturnType<typeof useToast>;
  pendingMatchId?: string;
  canCall: boolean;
}) {
  const isCalled = m.status === "called";
  const isBusy = pendingMatchId === m.id;
  const [advancing, setAdvancing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  // The bracket needs a winner from every playoff match.
  const isPlayoff = m.stage === "playoff";
  const cancelLabel = isPlayoff ? "A team can't play" : "Cancel match";
  const cancelMatch = () => {
    if (isPlayoff) {
      setAdvancing(true);
      return;
    }
    setCancelling(true);
  };
  const confirmCancel = () =>
    matchAction.mutate(
      { matchId: m.id, action: "cancel" },
      {
        onSuccess: () => toast({ tone: "success", message: "Match cancelled." }),
        onError: (e) => toast({ tone: "error", message: e.message }),
        onSettled: () => setCancelling(false),
      },
    );

  return (
    <article
      className={cn(
        "flex flex-col gap-3 rounded-[14px] border p-3.5 sm:p-4",
        isCalled ? "border-signal-amber/30 bg-signal-amber/[0.04]" : "border-line/10 bg-court-deep/20",
      )}
    >
      {/* ── Top row: match #, court badge, status ── */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-line-dim">
            {m.round_name
              ? `${m.round_name}${m.match_number ? ` · #${m.match_number}` : ""}`
              : `Match ${i + 1}`}
          </span>
          {courtName !== "the court" && (
            <span className="inline-flex h-5 items-center rounded-md border border-line/10 bg-court-raised/40 px-1.5 text-2xs font-semibold text-line-dim">
              {courtName}
            </span>
          )}
        </div>
        <span
          className={cn(
            "inline-flex h-5 items-center gap-1 rounded-full px-2 text-2xs font-bold tracking-[0.06em] uppercase",
            isCalled ? "bg-signal-amber/15 text-signal-amber" : "bg-court-raised/50 text-line-dim",
          )}
        >
          {isCalled && <span className="size-1.5 animate-pulse rounded-full bg-signal-amber" aria-hidden />}
          {m.status === "generated" ? "Ready" : m.status === "called" ? "Called" : m.status}
        </span>
      </div>

      {/* ── Teams ── */}
      <div className="flex items-center gap-2 sm:gap-3">
        <div className="min-w-0 flex-1">
          {m.team_a.map((p) => (
            <p key={p.id} className="flex min-w-0 items-center gap-2 py-0.5 text-sm leading-snug font-bold">
              <AvatarStack players={[p]} />
              <span className="truncate">{p.name}</span>
            </p>
          ))}
        </div>
        <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-line/10 bg-court-deep/40 text-2xs font-bold tracking-[0.12em] text-line-dim uppercase">
          vs
        </span>
        <div className="min-w-0 flex-1 text-right">
          {m.team_b.map((p) => (
            <p
              key={p.id}
              className="flex min-w-0 flex-row-reverse items-center gap-2 py-0.5 text-sm leading-snug font-bold"
            >
              <AvatarStack players={[p]} />
              <span className="truncate">{p.name}</span>
            </p>
          ))}
        </div>
      </div>

      {/* ── Actions ── */}
      {manage && (
        <div className="flex flex-col gap-2">
          {m.status === "generated" && (
            <>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  className="flex-1"
                  loading={isBusy}
                  onClick={() => {
                    // Chime now; the spoken call waits for the court the server picks.
                    playCallChime();
                    matchAction.mutate(
                      { matchId: m.id, action: "call" },
                      {
                        onSuccess: (r) => {
                          const calledCourt =
                            typeof r?.court_name === "string" && r.court_name !== ""
                              ? r.court_name
                              : courtName;

                          // The call is always spoken. When every court was busy the
                          // server queued the match, so the announcement names the
                          // next available court and the players hear the real court
                          // name when it reaches one.
                          speakCall(
                            calledCourt,
                            m.team_a.map((p) => p.name),
                            m.team_b.map((p) => p.name),
                            "upcoming",
                          );

                          if (r?.queued === true) {
                            rememberQueuedCall(m.id);
                            toast({
                              tone: "info",
                              message: "Every court is busy. This match is next in line.",
                            });
                          }
                        },
                        onError: (e) => {
                          // The server refused the call, so take the voice back.
                          cancelAnnouncement();
                          toast({ tone: "error", message: e.message });
                        },
                      },
                    );
                  }}
                >
                  <Megaphone className="size-3.5" aria-hidden />
                  Call Players
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  loading={isBusy}
                  aria-label={cancelLabel}
                  title={cancelLabel}
                  onClick={cancelMatch}
                >
                  <X className="size-3.5" aria-hidden />
                </Button>
              </div>
              {!canCall && (
                <p className="text-xs text-line-dim">
                  Every court is busy. Call Players still calls them and puts this match next in line.
                </p>
              )}
            </>
          )}
          {isCalled && (
            <>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="primary"
                  className="flex-1"
                  loading={isBusy}
                  onClick={() =>
                    matchAction.mutate(
                      { matchId: m.id, action: "start" },
                      {
                        onSuccess: () => {
                          toast({ tone: "success", message: `${courtName} match is now live.` });
                        },
                        onError: (e) => toast({ tone: "error", message: e.message }),
                      },
                    )
                  }
                >
                  <Play className="size-3.5" aria-hidden />
                  Start Match
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  loading={isBusy}
                  aria-label={cancelLabel}
                  title={cancelLabel}
                  onClick={cancelMatch}
                >
                  <X className="size-3.5" aria-hidden />
                </Button>
              </div>
              <Button
                size="sm"
                variant="secondary"
                className="w-full"
                onClick={() =>
                  announceCall(
                    courtName,
                    m.team_a.map((p) => p.name),
                    m.team_b.map((p) => p.name),
                    "upcoming",
                  )
                }
              >
                <Megaphone className="size-3.5" aria-hidden />
                Call Again
              </Button>
            </>
          )}
        </div>
      )}
      {manage && cancelling && (
        <ConfirmSheet
          open
          onClose={() => setCancelling(false)}
          title="Cancel this match?"
          body={"The players go back in the queue."}
          confirmLabel="Cancel match"
          keepLabel="Keep match"
          pending={matchAction.isPending}
          onConfirm={() => confirmCancel()}
        />
      )}
      {manage && advancing && (
        <AdvanceTeamSheet sessionId={sessionId} match={m} onClose={() => setAdvancing(false)} />
      )}
    </article>
  );
}
