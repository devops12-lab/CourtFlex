import { useState } from "react";
import { Check, Clock, Megaphone, Play, Radio, Share2, Tag, Users, X } from "lucide-react";
import type { DashboardCourt, DashboardGroup, ScoringMode } from "@courtflex/api";
import {
  matchResultProblems,
  umpireOverlapMessage,
  useAssignCourtScorer,
  useEligibleScorers,
  useMatchAction,
  useSessionUmpires,
  pagePath,
  pageAddress,
} from "@courtflex/api";
import { Button, cn, Input, Sheet, useOnline, useToast, ConfirmSheet } from "@courtflex/ui";
import { courtHold, courtHoldLabel, CourtStatusSheet } from "./CourtStatusSheet";
import { gameRules } from "./live/MatchClock";
import { AdvanceTeamSheet } from "./ResultReviews";
import { UmpireHistory, UmpireOverlapNotice, UmpirePicker } from "./UmpirePicker";
import { announceCall } from "./useCallChime";
import { AvatarStack } from "./avatar/AvatarStack";

const minutesSince = (iso: string, now: number) =>
  Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));

const courtStatusLabel: Record<DashboardCourt["status"], string> = {
  available: "Open",
  reserved: "Reserved",
  assigned: "Assigned",
  in_play: "In Play",
  transitioning: "Switching",
  ...courtHoldLabel,
};

export function LiveCourtGrid({
  courts,
  manage,
  sessionId,
  groups,
  waitingFor,
  playersPerMatch,
  openMatch,
  onPickPlayers,
  now,
}: {
  courts: DashboardCourt[];
  manage: boolean;
  sessionId: string;
  groups: DashboardGroup[];
  /** Players who can go on this court next. */
  waitingFor: (court: DashboardCourt) => number;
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
          groupName={groups.find((g) => g.id === c.group_id)?.name}
          waitingCount={waitingFor(c)}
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
  groupName,
  waitingCount,
  playersPerMatch,
  openMatch,
  onPickPlayers,
  now,
}: {
  court: DashboardCourt;
  manage: boolean;
  sessionId: string;
  groupName?: string;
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
  const online = useOnline();
  const [scorerSheetOpen, setScorerSheetOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [manualScoreA, setManualScoreA] = useState("");
  const [manualScoreB, setManualScoreB] = useState("");

  const inPlay = court.status === "in_play" && match;
  const hold = courtHold(court);
  const canAssign = hold === null && waitingCount >= playersPerMatch;
  const scoringMode: ScoringMode = match?.scoring_mode ?? court.scoring_mode ?? "live_scorer";
  // A match started offline has no live scorer to open yet, so its score is typed here.
  const entersScoreHere = scoringMode === "manual" || (!online && !gameMatchId);
  const scorerTag = match?.scorer_tag ?? court.scorer_tag ?? null;
  const assignedScorer = match?.scorer ?? court.scorer ?? null;
  const teamALabel = match?.team_a.map((p) => p.name.split(" ")[0]).join(" & ") || "Side A";
  const teamBLabel = match?.team_b.map((p) => p.name.split(" ")[0]).join(" & ") || "Side B";

  const parsedA = manualScoreA.trim() === "" ? null : Number(manualScoreA);
  const parsedB = manualScoreB.trim() === "" ? null : Number(manualScoreB);
  const manualScoresValid =
    parsedA !== null &&
    parsedB !== null &&
    Number.isInteger(parsedA) &&
    Number.isInteger(parsedB) &&
    parsedA >= 0 &&
    parsedB >= 0 &&
    parsedA <= 99 &&
    parsedB <= 99 &&
    parsedA !== parsedB;
  const manualScoresTied =
    parsedA !== null &&
    parsedB !== null &&
    Number.isInteger(parsedA) &&
    Number.isInteger(parsedB) &&
    parsedA === parsedB;

  // The result counted, but something after it needs the host's attention.
  const warnAbout = (response: Record<string, unknown>) => {
    const problems = matchResultProblems(response);
    if (problems.length > 0) toast({ tone: "error", message: problems.join(" ") });
    return problems.length > 0;
  };

  const submitManualScores = () => {
    if (!match || !manualScoresValid || parsedA === null || parsedB === null) return;
    matchAction.mutate(
      {
        matchId: match.id,
        action: "complete",
        team_a_score: parsedA,
        team_b_score: parsedB,
        score: `${parsedA}-${parsedB}`,
        winner_side: parsedA > parsedB ? 0 : 1,
      },
      {
        onSuccess: (r) => {
          setManualScoreA("");
          setManualScoreB("");
          if (warnAbout(r)) return;
          toast({
            tone: "success",
            message: `Result ${parsedA}–${parsedB} recorded on ${court.court_name}.`,
          });
        },
        onError: (e) => toast({ tone: "error", message: e.message }),
      },
    );
  };

  const recordSubmittedResult = () => {
    if (!match) return;
    matchAction.mutate(
      {
        matchId: match.id,
        action: "complete",
        score: match.score ?? undefined,
        winner_side: match.winner_side ?? undefined,
      },
      {
        onSuccess: (r) => {
          if (warnAbout(r)) return;
          toast({
            tone: "success",
            message: `Result ${match.score ?? ""} recorded. The standings are updated.`,
          });
        },
        onError: (e) => toast({ tone: "error", message: e.message }),
      },
    );
  };

  const act = (action: string, onSettled?: () => void) =>
    match &&
    matchAction.mutate(
      { matchId: match.id, action },
      { onError: (e) => toast({ tone: "error", message: e.message }), onSettled },
    );

  // The bracket needs a winner from every playoff match.
  const isPlayoff = match?.stage === "playoff";
  const cancelMatch = () => (isPlayoff ? setAdvancing(true) : setCancelling(true));
  const cancelLabel = isPlayoff ? "A team can't play" : "Cancel match";

  const startCourtMatch = () => {
    if (!match) return;
    matchAction.mutate(
      { matchId: match.id, action: "start" },
      {
        onSuccess: () => {
          toast({
            tone: "success",
            message:
              scoringMode === "live_scorer" && assignedScorer
                ? `${court.court_name} is now live. ${assignedScorer.name} has been notified to score.`
                : `${court.court_name} is now live.`,
          });
        },
        onError: (e) => toast({ tone: "error", message: e.message }),
      },
    );
  };

  const shareLiveScorer = async () => {
    if (!gameMatchId) return;
    const url = `${window.location.origin}${pagePath("matches", gameMatchId)}?session=${pageAddress("sessions", sessionId)}`;
    if (navigator.share) {
      await navigator
        .share({
          title: `${court.court_name} — Live Scorer`,
          text: assignedScorer
            ? `Live scoring link for ${assignedScorer.name} on ${court.court_name}`
            : `Live scoring link for ${court.court_name}`,
          url,
        })
        .catch(() => undefined);
      return;
    }
    await navigator.clipboard?.writeText(url);
    toast({ tone: "success", message: "Live scorer link copied to clipboard." });
  };

  const minutes = match?.started_at ? minutesSince(match.started_at, now) : 0;
  const limit = match?.rules?.time_limit_minutes;
  const timeIsUp = !!inPlay && !!match?.started_at && !!limit && minutes >= limit;
  const round = match?.round_name ?? (match?.round_number ? `Round ${match.round_number}` : null);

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
            {groupName && (
              <span className="block text-xs font-normal tracking-normal text-line-dim">
                {groupName}
                {match && match.group_id === null && " · This match isn't from one group"}
              </span>
            )}
          </h3>
        </div>
        <span
          className={cn(
            "inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-2xs font-bold whitespace-nowrap",
            timeIsUp
              ? "border-signal-amber/30 bg-signal-amber/8 text-signal-amber"
              : inPlay
                ? "border-field/30 bg-field/8 text-success"
                : match?.status === "called"
                  ? "border-signal-amber/30 bg-signal-amber/8 text-signal-amber"
                  : "border-line/15 bg-court-deep/25 text-line-dim",
          )}
        >
          {inPlay && <Clock className="size-3" aria-hidden />}
          {!match
            ? courtStatusLabel[court.status]
            : timeIsUp
              ? `Time's up · ${minutes} min`
              : limit && inPlay
                ? `${minutes} of ${limit} min`
                : `${minutes} min`}
        </span>
      </header>

      {/* ── Court scorer / referee strip ─────────────── */}
      <div className="mx-3 mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-line/10 bg-court-deep/35 px-3 py-1.5 sm:mx-4">
        <div className="flex min-w-0 items-center gap-2 text-xs">
          {scoringMode === "manual" ? (
            <>
              <Tag className="size-3.5 shrink-0 text-signal-amber" aria-hidden />
              <span className="truncate font-medium text-line-dim">
                Manual · <span className="font-semibold text-line">{scorerTag || "No referee tag"}</span>
              </span>
            </>
          ) : (
            <>
              <Radio className="size-3.5 shrink-0 text-accent" aria-hidden />
              <span className="truncate font-medium text-line-dim">
                Live Scorer ·{" "}
                <span className="font-semibold text-line">{assignedScorer?.name || "Host"}</span>
              </span>
            </>
          )}
        </div>
        {manage && (
          <span className="flex shrink-0 gap-1.5">
            <button
              type="button"
              onClick={() => setScorerSheetOpen(true)}
              className="min-h-8 rounded-full border border-line/15 bg-court-raised/50 px-3 py-0.5 text-2xs font-semibold text-accent transition-colors hover:border-ball/40 hover:bg-court-raised"
            >
              Assign
            </button>
            {/* The server moves waiting matches when a court stops, so this needs a connection. */}
            {online && (
              <button
                type="button"
                onClick={() => setStatusOpen(true)}
                aria-label={`Change the status of ${court.court_name}`}
                className="min-h-8 rounded-full border border-line/15 bg-court-raised/50 px-3 py-0.5 text-2xs font-semibold text-accent transition-colors hover:border-ball/40 hover:bg-court-raised"
              >
                Status
              </button>
            )}
          </span>
        )}
      </div>

      {(round || match?.rules) && (
        <p className="mx-4 mb-2 text-xs text-line-dim sm:mx-5">
          {[round, match?.rules && `Played ${gameRules(match.rules)}`].filter(Boolean).join(" · ")}
        </p>
      )}
      {match && hold && (
        <p className="mx-3 mb-2 rounded-xl border border-signal-amber/40 bg-signal-amber/8 px-3 py-2 text-xs sm:mx-4">
          <strong>{courtHoldLabel[hold]} after this match.</strong> {court.hold_reason}
        </p>
      )}

      {/* ── Court surface ────────────────────────────── */}
      {match ? (
        <div
          className={cn(
            "relative mx-3 overflow-hidden rounded-[12px] border bg-court-outer sm:mx-4",
            match.status === "called" ? "border-signal-amber/20" : "border-line/10",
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
                      className={cn("flex min-w-0 items-center gap-2", side === "b" && "flex-row-reverse")}
                    >
                      <AvatarStack players={[p]} />
                      <span className="truncate text-[0.94rem] leading-tight font-bold tracking-[-0.01em] sm:text-lg">
                        {p.name}
                      </span>
                    </span>
                  ))}
                </div>
              );
            })}
          </div>

          {/* Score bar */}
          {match.score && (
            <div className="border-t border-line/10 bg-court-deep/60 py-1.5 text-center sm:py-2">
              <span className="text-xl font-extrabold font-condensed tracking-tight tabular-nums sm:text-2xl">
                {match.score}
              </span>
            </div>
          )}

          {/* Called overlay badge */}
          {match.status === "called" && (
            <div className="absolute top-1.5 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-signal-amber px-2 py-0.5 text-2xs font-bold tracking-wide text-ball-ink uppercase">
              <Megaphone className="size-2.5" aria-hidden />
              Called
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            if (manage && canAssign) onPickPlayers?.(court.court_id);
          }}
          disabled={!manage || !canAssign}
          className={cn(
            "group mx-3 grid min-h-[5.5rem] place-items-center rounded-[12px] border border-dashed px-4 py-4 text-center transition-colors sm:mx-4 sm:min-h-[6.5rem]",
            manage && canAssign
              ? "cursor-pointer border-ball/30 bg-ball/[0.03] hover:border-ball/50 hover:bg-ball/[0.06]"
              : "cursor-default border-line-faint bg-court-deep/40",
          )}
        >
          <div>
            {hold ? (
              <>
                <p className="text-sm font-semibold">{courtHoldLabel[hold]}</p>
                <p className="mt-0.5 text-xs text-line-dim">
                  {court.hold_reason || "No matches here for now"}
                </p>
              </>
            ) : waitingCount >= playersPerMatch ? (
              <>
                <Users className="mx-auto mb-1.5 size-5 text-accent opacity-70" aria-hidden />
                <p className="text-sm font-semibold text-line-dim">Ready for the next match</p>
                {manage && <p className="mt-0.5 text-xs font-medium text-accent/70">Tap to assign players</p>}
              </>
            ) : (
              <>
                <p className="text-sm font-semibold text-line-dim">Waiting for players</p>
                <p className="mt-0.5 text-xs text-line-dim">
                  {waitingCount} in line, {playersPerMatch} needed
                </p>
              </>
            )}
          </div>
        </button>
      )}

      {/* ── Live scorer link & share bar ─────────────── */}
      {match && scoringMode === "live_scorer" && gameMatchId && (
        <div className="mx-3 mt-2 flex items-center gap-2 sm:mx-4">
          {openMatch && (
            <button
              type="button"
              onClick={() => openMatch(gameMatchId)}
              className="flex flex-1 items-center justify-between rounded-[10px] border border-line/10 bg-court-deep/40 px-3 py-2 text-sm transition-colors hover:border-line/20 hover:bg-court-raised/40"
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
          <button
            type="button"
            onClick={() => void shareLiveScorer()}
            aria-label={`Share ${court.court_name} live scorer link`}
            title="Share live scorer link"
            className="grid size-9 shrink-0 place-items-center rounded-[10px] border border-line/12 bg-court-deep/40 text-line-dim transition-colors hover:border-ball/40 hover:text-accent"
          >
            <Share2 className="size-3.5" aria-hidden />
          </button>
        </div>
      )}

      {/* ── Actions footer ───────────────────────────── */}
      {manage && (
        <footer className="mt-auto flex flex-col gap-2 px-3 pt-3 pb-3 sm:px-4 sm:pb-4">
          {match ? (
            matchAction.isPending ? (
              <Button variant="ghost" className="w-full" disabled>
                Updating...
              </Button>
            ) : match.status === "generated" ||
              match.status === "reserved" ||
              match.status === "court_assigned" ||
              match.status === "ready" ? (
              /* ── Assigned to court: host can Start directly or Call Players ── */
              <div className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <Button variant="primary" className="flex-1" onClick={startCourtMatch}>
                    <Play className="size-3.5" aria-hidden />
                    Start Match
                  </Button>
                  <Button variant="ghost" onClick={cancelMatch} aria-label={cancelLabel}>
                    <X className="size-3.5" aria-hidden />
                  </Button>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  className="w-full"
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
              </div>
            ) : match.status === "called" ? (
              /* ── Called, waiting to start ── */
              <div className="flex flex-col gap-2">
                <div className="flex gap-2">
                  <Button variant="primary" className="flex-1" onClick={startCourtMatch}>
                    <Play className="size-3.5" aria-hidden />
                    Start Match
                  </Button>
                  <Button variant="ghost" onClick={cancelMatch} aria-label={cancelLabel}>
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
            ) : match.status === "awaiting_confirmation" ? (
              /* ── Live Scorer submitted scores; waiting for Host to confirm & record ── */
              <div className="flex flex-col gap-2">
                <div className="rounded-xl border border-ball/40 bg-ball/10 px-3 py-2.5 text-center">
                  <p className="text-2xs font-bold tracking-[0.12em] text-accent uppercase">
                    Score Submitted · Pending Host Record
                  </p>
                  <p className="mt-1 text-xl font-extrabold font-condensed text-line tabular-nums">
                    {match.score ?? "—"}
                  </p>
                  <p className="mt-0.5 text-xs text-line-dim">
                    {match.winner_side === 0
                      ? `${teamALabel} won`
                      : match.winner_side === 1
                        ? `${teamBLabel} won`
                        : "Winner pending"}
                    {assignedScorer ? ` · Submitted by ${assignedScorer.name}` : ""}
                  </p>
                </div>
                <Button variant="primary" className="w-full" onClick={recordSubmittedResult}>
                  <Check className="size-4" aria-hidden />
                  Record Result
                </Button>
              </div>
            ) : match.status === "in_progress" ? (
              /* ── Match in progress (Live / Playing) ── */
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-center gap-2 rounded-xl border border-field/30 bg-field/10 px-3 py-2 text-xs font-bold text-success">
                  <span aria-hidden className="size-2 animate-pulse rounded-full bg-field" />
                  <span>
                    Live · Playing
                    {scoringMode === "live_scorer" && assignedScorer
                      ? ` · Scorer: ${assignedScorer.name}`
                      : ""}
                  </span>
                </div>

                {entersScoreHere ? (
                  <div className="flex flex-col gap-2 rounded-xl border border-line/12 bg-court-deep/35 p-2.5">
                    <p className="text-center text-2xs font-bold tracking-[0.1em] text-line-dim uppercase">
                      Enter Final Scores
                    </p>
                    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
                      <label className="flex flex-col gap-1">
                        <span className="truncate text-2xs font-semibold text-line-dim">{teamALabel}</span>
                        <Input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={99}
                          placeholder="0"
                          aria-label={`${teamALabel} score`}
                          value={manualScoreA}
                          onChange={(e) => setManualScoreA(e.target.value)}
                          className="h-9 text-center text-base font-bold font-condensed tabular-nums"
                        />
                      </label>
                      <span className="mt-4 text-sm font-bold text-line-dim" aria-hidden>
                        –
                      </span>
                      <label className="flex flex-col gap-1 text-right">
                        <span className="truncate text-2xs font-semibold text-line-dim">{teamBLabel}</span>
                        <Input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={99}
                          placeholder="0"
                          aria-label={`${teamBLabel} score`}
                          value={manualScoreB}
                          onChange={(e) => setManualScoreB(e.target.value)}
                          className="h-9 text-center text-base font-bold font-condensed tabular-nums"
                        />
                      </label>
                    </div>
                    {manualScoresTied && (
                      <p className="text-center text-2xs font-medium text-signal-amber">
                        Scores cannot be tied.
                      </p>
                    )}
                    <Button
                      variant="primary"
                      className="w-full"
                      disabled={!manualScoresValid}
                      onClick={submitManualScores}
                    >
                      <Check className="size-4" aria-hidden />
                      Record Result
                    </Button>
                  </div>
                ) : (
                  <p className="text-center text-[0.7rem] font-medium text-line-dim">
                    {assignedScorer
                      ? `Waiting for ${assignedScorer.name} to submit score. You'll confirm & record it here.`
                      : "Open Live Scorer to keep score, then record the final result here."}
                  </p>
                )}

                {isPlayoff && (
                  <Button size="sm" variant="ghost" className="w-full" onClick={cancelMatch}>
                    {cancelLabel}
                  </Button>
                )}

                <div className="flex gap-2">
                  {scoringMode === "live_scorer" && openMatch && gameMatchId && (
                    <Button
                      size="sm"
                      variant="primary"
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
                    disabled={!canAssign}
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
          ) : hold ? (
            <Button className="w-full" disabled={!online} onClick={() => setStatusOpen(true)}>
              Change status
            </Button>
          ) : (
            <Button
              variant="primary"
              className="w-full"
              disabled={!canAssign}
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

      {manage && match && cancelling && (
        <ConfirmSheet
          open
          onClose={() => setCancelling(false)}
          title="Cancel this match?"
          body={"Any score so far is not counted, and the players go back in the queue."}
          confirmLabel="Cancel match"
          keepLabel="Keep match"
          pending={matchAction.isPending}
          onConfirm={() => act("cancel", () => setCancelling(false))}
        />
      )}
      {manage && match && advancing && (
        <AdvanceTeamSheet sessionId={sessionId} match={match} onClose={() => setAdvancing(false)} />
      )}

      {manage && statusOpen && (
        <CourtStatusSheet sessionId={sessionId} court={court} onClose={() => setStatusOpen(false)} />
      )}
      {manage && (
        <AssignCourtScorerSheet
          open={scorerSheetOpen}
          onClose={() => setScorerSheetOpen(false)}
          sessionId={sessionId}
          court={court}
          initialMode={scoringMode}
          initialTag={scorerTag ?? ""}
          initialScorerId={assignedScorer?.id ?? null}
        />
      )}
    </article>
  );
}

function AssignCourtScorerSheet({
  open,
  onClose,
  sessionId,
  court,
  initialMode,
  initialTag,
  initialScorerId,
}: {
  open: boolean;
  onClose: () => void;
  sessionId: string;
  court: DashboardCourt;
  initialMode: ScoringMode;
  initialTag: string;
  initialScorerId: string | null;
}) {
  const [mode, setMode] = useState<ScoringMode>(initialMode);
  const [tag, setTag] = useState(initialTag);
  const [search, setSearch] = useState("");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(initialScorerId);

  const eligible = useEligibleScorers(sessionId, search, open && mode === "live_scorer");
  const history = useSessionUmpires(sessionId, open);
  const assign = useAssignCourtScorer(sessionId);
  const overlap = umpireOverlapMessage(assign.error);
  const toast = useToast();

  const save = () => {
    assign.mutate(
      {
        courtId: court.court_id,
        scoring_mode: mode,
        scorer_tag: mode === "manual" ? tag.trim() || null : null,
        scorer_user_id: mode === "live_scorer" ? selectedUserId : null,
        allow_overlap: overlap !== null,
      },
      {
        onSuccess: () => {
          toast({ tone: "success", message: `${court.court_name} scorer assignment updated.` });
          onClose();
        },
        onError: (e) => {
          if (umpireOverlapMessage(e) === null) toast({ tone: "error", message: e.message });
        },
      },
    );
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={`${court.court_name} · Referee / Scorer`}
      description="Applies to the current match and every upcoming match on this court, until the session ends."
      footer={
        <div className="flex w-full justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" loading={assign.isPending} onClick={save}>
            {overlap ? "Assign anyway" : "Save assignment"}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {/* Scoring mode toggle */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMode("live_scorer")}
            className={cn(
              "flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors",
              mode === "live_scorer"
                ? "border-ball/50 bg-ball/10 text-line"
                : "border-line/12 bg-court-deep/30 text-line-dim hover:border-line/25",
            )}
          >
            <span className="flex items-center gap-1.5 text-xs font-bold">
              <Radio className="size-3.5 text-accent" aria-hidden />
              Live Scorer
            </span>
            <span className="text-2xs leading-snug text-line-dim">
              They score on their own phone. You record the result here.
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMode("manual")}
            className={cn(
              "flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors",
              mode === "manual"
                ? "border-ball/50 bg-ball/10 text-line"
                : "border-line/12 bg-court-deep/30 text-line-dim hover:border-line/25",
            )}
          >
            <span className="flex items-center gap-1.5 text-xs font-bold">
              <Tag className="size-3.5 text-signal-amber" aria-hidden />
              Manual Scoring
            </span>
            <span className="text-2xs leading-snug text-line-dim">
              Add a referee/umpire tag for this court and record winners manually.
            </span>
          </button>
        </div>

        {mode === "manual" ? (
          <div className="flex flex-col gap-2">
            <label htmlFor={`tag-${court.court_id}`} className="text-xs font-semibold text-line">
              Referee / Umpire / Scorer Tag
            </label>
            <Input
              id={`tag-${court.court_id}`}
              value={tag}
              maxLength={80}
              onChange={(e) => setTag(e.target.value)}
              placeholder="e.g. Ref Juan, Court 1 Umpire"
            />
            <p className="text-[0.7rem] text-line-dim">
              Every match played on {court.court_name} will display this referee/scorer tag.
            </p>
          </div>
        ) : (
          <UmpirePicker
            inputId={`scorer-search-${court.court_id}`}
            search={search}
            onSearch={setSearch}
            candidates={eligible.data ?? []}
            pending={eligible.isPending}
            error={eligible.error?.message}
            selectedId={selectedUserId}
            onSelect={(id) => {
              assign.reset();
              setSelectedUserId(id);
            }}
            defaultLabel="Host (default)"
          />
        )}
        {overlap && <UmpireOverlapNotice message={overlap} />}
        <UmpireHistory entries={(history.data ?? []).filter((h) => h.court_id === court.court_id)} />
      </div>
    </Sheet>
  );
}
