import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useParams } from "react-router";
import { ChevronLeft, History, RotateCcw, Share2, Trophy, WifiOff } from "lucide-react";
import type { MatchDetail, PersonRef, Side } from "@courtflex/api";
import {
  ApiError,
  canScoreOffline,
  newEventId,
  useMatch,
  useMatchEvents,
  useScorePoint,
  useStartMatch,
  useSubmitResult,
  useUndoPoint,
  useChangeScorer,
  useConfirmResult,
  useDisputeResult,
  useVerifyResult,
  useVoidMatch,
  pagePath,
  pageAddress,
} from "@courtflex/api";
import {
  Button,
  cn,
  ErrorState,
  Field,
  Select,
  Sheet,
  Skeleton,
  Textarea,
  useOnline,
  useToast,
} from "@courtflex/ui";
import {
  AvatarStack,
  ConfirmResultSheet,
  EndMatchEarly,
  gameRules,
  MatchClock,
  ReportResultButton,
  ScorerSyncStatus,
  usePageRecord,
} from "@courtflex/features";
import { useClubContext } from "../../app/club-context";
import { PortalPage } from "../../shared/PageChrome";

const names = (team: PersonRef[]) => team.map((p) => p.name.split(" ")[0]).join(" & ");
const fullNames = (team: PersonRef[]) => team.map((p) => p.name).join(" and ");

const statusText: Record<MatchDetail["status"], string> = {
  scheduled: "Not started",
  in_progress: "Live",
  awaiting_confirmation: "Waiting for players to confirm",
  completed: "Final",
  disputed: "Disputed",
  voided: "Void",
};

/** Team A is Emerald Green, Team B is Royal Blue, everywhere a match is shown. */
const sideTone = [
  { text: "text-accent", bg: "bg-ball/12", dot: "bg-ball" },
  { text: "text-info", bg: "bg-info/12", dot: "bg-info" },
] as const;

/**
 * A match on one of this venue's courts: the Live Scorer for whoever holds the
 * scoreboard, the live scoreboard for the rest of the venue's staff. The
 * server's score is the official one; this screen shows what the server says.
 */
export function MatchPage() {
  const { matchId: address, clubSlug, sessionId: routeSessionId } = useParams();
  const matchId = usePageRecord("matches", address);
  const { search } = useLocation();
  const sessionId = routeSessionId ?? new URLSearchParams(search).get("session");

  return (
    <PortalPage>
      <Link
        to={sessionId ? `/v/${clubSlug}/open-play/${sessionId}` : ".."}
        relative={sessionId ? undefined : "path"}
        className="tap inline-flex items-center gap-1 text-sm font-semibold text-line-dim hover:text-line"
      >
        <ChevronLeft className="size-4" aria-hidden />
        {sessionId ? "Open Play" : "Matches"}
      </Link>
      <div className="mt-4 sm:mt-5">
        <MatchPanel matchId={matchId} />
      </div>
    </PortalPage>
  );
}

/** The match screen without its page chrome, for use inside a tournament drawer. */
export function MatchPanel({
  matchId,
  embedded = false,
}: {
  matchId: string | undefined;
  embedded?: boolean;
}) {
  const q = useMatch(matchId);
  if (q.isPending) return <Skeleton className="h-[32rem] rounded-lg" />;
  if (q.error) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  return <Match m={q.data} embedded={embedded} />;
}

type Pending = { uuid: string; kind: "point"; winner: Side } | { uuid: string; kind: "undo" };

function Match({ m, embedded = false }: { m: MatchDetail; embedded?: boolean }) {
  const { club } = useClubContext();
  const online = useOnline();
  const toast = useToast();
  const score = useScorePoint(m.id);
  const undo = useUndoPoint(m.id);
  const start = useStartMatch(m.id);
  const submit = useSubmitResult(m.id);
  const [pending, setPending] = useState<Pending | null>(null);
  const [reconnecting, setReconnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  /** The result waiting for a last look before it is sent. */
  const [confirming, setConfirming] = useState<{ winner: Side; byHand: boolean } | null>(null);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A result saved offline ends scoring here; CourtFlex accepts it once it arrives.
  const scoring = m.can_score && m.status === "in_progress" && !m.pending_result;
  // Offline mode keeps every tap on this device and sends it later, so scoring never has to stop.
  const offlineScoring = canScoreOffline(m);
  const canAct = online || offlineScoring;
  const over = m.state.winner !== null;
  const isOpenPlay = m.session !== null;
  const [manualWinner, setManualWinner] = useState<Side | null>(null);
  const chosenWinner = manualWinner ?? m.state.winner;

  /** Sends one tap. A dropped connection keeps it and resends the same id until it lands. */
  const send = useCallback(
    (p: Pending) => {
      const attempt = () => {
        const done = {
          onSuccess: () => {
            setPending(null);
            setReconnecting(false);
          },
          onError: (e: Error) => {
            if (e instanceof ApiError && e.kind === "network") {
              setReconnecting(true);
              retry.current = setTimeout(attempt, 2_000);
            } else {
              setPending(null);
              setReconnecting(false);
              setError(e.message);
            }
          },
        };
        if (p.kind === "point") score.mutate({ event_uuid: p.uuid, winner: p.winner }, done);
        else undo.mutate({ event_uuid: p.uuid }, done);
      };
      setPending(p);
      setError(null);
      attempt();
    },
    [score, undo],
  );
  useEffect(() => () => void (retry.current && clearTimeout(retry.current)), []);

  const rally = (winner: Side) => {
    if (!scoring || pending || over) return;
    if ("vibrate" in navigator) navigator.vibrate?.(12);
    send({ uuid: newEventId(), kind: "point", winner });
  };

  // Players follow the game in the player app, so share that link, not this page.
  const share = async () => {
    const url =
      m.session === null
        ? `${window.location.origin}${pagePath("matches", m.id)}`
        : `${window.location.origin}/open-play/${pageAddress("sessions", m.session.id)}${pagePath("matches", m.id)}`;
    if (navigator.share)
      await navigator.share({ title: "Live pickleball match", url }).catch(() => undefined);
    else {
      await navigator.clipboard?.writeText(url);
      toast({ tone: "success", message: "Watch link copied. Anyone with it can follow along." });
    }
  };

  return (
    <div
      data-live-scorer={scoring && !embedded ? "" : undefined}
      className={cn("flex flex-col gap-5", scoring && "max-md:gap-3", !embedded && "pb-6")}
    >
      {!embedded && (
        <div
          className={cn(
            "flex flex-wrap items-start justify-between gap-3",
            scoring && "max-md:flex-nowrap max-md:items-center",
          )}
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <StatusPill status={m.status} />
              <span className={cn("text-line-dim", scoring && "max-md:hidden")}>
                {m.match_type === "singles" ? "Singles" : "Doubles"}, {m.category}
              </span>
              <span aria-hidden className={cn("text-line-dim", scoring && "max-md:hidden")}>
                ·
              </span>
              <span className="text-line-dim">
                {m.format.best_of === 3 ? "Best of 3, " : ""}
                {gameRules(m.format)}
                <span className={cn(scoring && "max-md:hidden")}>
                  , {m.format.scoring === "rally" ? "rally scoring" : "side-out scoring"}
                </span>
              </span>
            </div>
            <h1
              className={cn(
                "mt-2 text-2xl font-extrabold tracking-[-0.02em] sm:text-3xl",
                // The board names both sides, so a scorer's phone keeps the room for it.
                scoring && "max-md:sr-only",
              )}
            >
              {names(m.teams[0])} <span className="text-line-dim">vs</span> {names(m.teams[1])}
            </h1>
            <p className={cn("mt-1 text-sm leading-relaxed text-line-dim", scoring && "max-md:hidden")}>
              {[
                m.court ? `${m.court.name}, ${m.venue?.name ?? club.name}` : (m.venue?.name ?? club.name),
                m.session?.title,
                `Scorer: ${m.scorer.name}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <button
            type="button"
            onClick={share}
            className="tap inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-line-dim hover:text-line"
          >
            <Share2 className="size-4" aria-hidden />
            Share<span className={cn(scoring && "max-md:sr-only")}> to watch</span>
          </button>
        </div>
      )}

      {embedded && (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-line-dim">
          <StatusPill status={m.status} />
          <span>
            {m.match_type === "singles" ? "Singles" : "Doubles"}, {m.category} · {gameRules(m.format)}
          </span>
        </div>
      )}

      {(reconnecting || (!online && scoring)) && !offlineScoring && (
        <p
          // Phones say this in the row under the board, so the board never jumps mid-rally.
          className="flex items-center gap-2 rounded-2xl border border-signal-amber/60 bg-signal-amber/10 p-3 text-sm max-md:hidden"
        >
          <WifiOff className="size-4 shrink-0 text-signal-amber" aria-hidden />
          Reconnecting.{" "}
          {pending
            ? "Your last tap is saved and will be sent once you're back online."
            : "Scoring waits until you're back online."}
        </p>
      )}

      {!online && scoring && offlineScoring && (
        <p className="flex items-center gap-2 rounded-2xl border border-signal-amber/60 bg-signal-amber/10 p-3 text-sm max-md:hidden">
          <WifiOff className="size-4 shrink-0 text-signal-amber" aria-hidden />
          You're offline. Keep scoring: every tap is saved on this device and sent when you're back online.
        </p>
      )}

      {m.status === "in_progress" && isOpenPlay && (
        <MatchClock
          startedAt={m.started_at}
          limitMinutes={m.format.time_limit_minutes}
          className="justify-center"
        />
      )}

      <Board m={m} interactive={scoring && !over && !pending && canAct} pending={pending} onRally={rally} />

      {error && (
        <p role="alert" className="border-l-2 border-signal-red pl-3 text-sm">
          {error}
        </p>
      )}

      {/* Before the first serve */}
      {m.status === "scheduled" &&
        (m.can_score ? (
          <div className="app-panel flex flex-col items-center gap-3 p-5 text-center">
            <p>
              <strong>{names(m.teams[m.first_serving])}</strong> serve first. Tap a side when it wins a rally.
            </p>
            <Button
              variant="primary"
              size="lg"
              loading={start.isPending}
              disabled={!canAct}
              onClick={() => start.mutate({}, { onError: (e) => setError(e.message) })}
            >
              Start match
            </Button>
          </div>
        ) : (
          <p className="text-center text-line-dim">Starts when {m.scorer.name} begins scoring.</p>
        ))}

      {/* Scoring tools */}
      {scoring && (
        <div className="flex items-center justify-between gap-2 max-md:sticky max-md:bottom-[max(0.5rem,env(safe-area-inset-bottom))] max-md:z-20 max-md:rounded-full max-md:border max-md:border-line/15 max-md:bg-court-deep/95 max-md:p-1.5 sm:gap-3">
          <Button
            disabled={!!pending || m.state.rallies === 0 || !canAct}
            onClick={() => send({ uuid: newEventId(), kind: "undo" })}
          >
            <RotateCcw className="size-4" aria-hidden />
            Undo<span className="max-sm:sr-only"> last rally</span>
          </Button>
          <ScorerSyncStatus
            sending={!!pending}
            reconnecting={reconnecting}
            online={online}
            waitingToSend={m.unsent_taps ?? 0}
          />
          <Button variant="ghost" className="max-sm:px-3.5" onClick={() => setHistoryOpen(true)}>
            <History className="size-4" aria-hidden />
            <span className="max-sm:sr-only">Point history</span>
          </Button>
        </div>
      )}
      {scoring && over && chosenWinner !== null && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-ball/50 bg-ball/10 p-5 text-center">
          <Trophy className="size-7 text-accent" aria-hidden />
          <p className="text-lg">
            <strong>{fullNames(m.teams[chosenWinner])}</strong> win {m.score}.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="text-xs font-bold tracking-[0.1em] text-line-dim uppercase">Winner</span>
            {([0, 1] as const).map((side) => (
              <Button
                key={side}
                size="sm"
                variant={chosenWinner === side ? "primary" : "ghost"}
                onClick={() => setManualWinner(side)}
              >
                {names(m.teams[side])}
              </Button>
            ))}
          </div>
          <p className="text-sm text-line-dim">
            {manualWinner !== null && manualWinner !== m.state.winner
              ? "Winner picked by hand."
              : "Decided by the score."}{" "}
            {m.category === "competitive"
              ? "The other side confirms it before it counts for ratings."
              : "Casual matches don't change ratings."}
          </p>
          <Button
            variant="primary"
            size="lg"
            loading={submit.isPending}
            disabled={!canAct}
            onClick={() =>
              setConfirming({
                winner: chosenWinner,
                byHand: manualWinner !== null && manualWinner !== m.state.winner,
              })
            }
          >
            Submit result
          </Button>
        </div>
      )}

      {scoring && !over && isOpenPlay && (
        <EndMatchEarly
          m={m}
          pending={submit.isPending}
          disabled={!canAct}
          onPick={(winner) => setConfirming({ winner, byHand: true })}
        />
      )}

      {m.pending_result && <PendingResult m={m} />}

      {/* Finished */}
      {(m.status === "awaiting_confirmation" || m.status === "completed" || m.status === "disputed") && (
        <ResultPanel m={m} />
      )}
      {m.status === "voided" && (
        <p className="app-panel p-5 text-line-dim">
          This match was voided. It doesn't count.
          {m.result?.dispute?.resolution?.decision === "void" && (
            <span className="mt-1 block">
              {m.result.dispute.by.name} disputed it; {m.result.dispute.resolution.by.name} (CourtFlex) voided
              it: {m.result.dispute.resolution.note}
            </span>
          )}
        </p>
      )}

      {!scoring && m.state.rallies > 0 && (
        <Button variant="ghost" className="w-fit" onClick={() => setHistoryOpen(true)}>
          <History className="size-4" aria-hidden />
          Point history
        </Button>
      )}
      {!embedded &&
        m.can_manage &&
        ["scheduled", "in_progress", "awaiting_confirmation", "disputed"].includes(m.status) && (
          <Organizer m={m} />
        )}

      <ConfirmResultSheet
        open={confirming !== null}
        onClose={() => setConfirming(null)}
        winner={confirming ? fullNames(m.teams[confirming.winner]) : ""}
        score={m.score}
        early={!over}
        submitting={submit.isPending}
        disabled={!canAct || !!pending}
        onConfirm={() =>
          confirming &&
          submit.mutate(confirming.byHand ? { winner: confirming.winner } : {}, {
            onSuccess: (saved) =>
              toast({
                tone: "success",
                message: saved.pending_result
                  ? "Result saved on this device. It's provisional until it reaches CourtFlex."
                  : "Result submitted.",
              }),
            onError: (e) => setError(e.message),
            onSettled: () => setConfirming(null),
          })
        }
      />

      <Sheet open={historyOpen} onClose={() => setHistoryOpen(false)} title="Point history">
        <PointHistory m={m} open={historyOpen} />
      </Sheet>
    </div>
  );
}

function StatusPill({ status }: { status: MatchDetail["status"] }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold",
        status === "in_progress" ? "border-signal-red/70 text-line" : "border-line/20 text-line-dim",
      )}
    >
      {status === "in_progress" && (
        <span aria-hidden className="size-2 animate-pulse rounded-full bg-signal-red" />
      )}
      {statusText[status]}
    </span>
  );
}

/**
 * The court: one half per side. For the scorer each half is a big button that
 * gives that side the rally; for everyone else it's the live scoreboard.
 */
function Board({
  m,
  interactive,
  pending,
  onRally,
}: {
  m: MatchDetail;
  interactive: boolean;
  pending: Pending | null;
  onRally: (s: Side) => void;
}) {
  const s = m.state;
  const g = s.games[s.current]!;
  const flag = s.match_point !== null ? "Match point" : s.game_point !== null ? "Game point" : null;
  return (
    <section aria-label="Score" className="relative">
      <div className="grid overflow-hidden rounded-[28px] border-2 border-line/70 bg-court-surface md:grid-cols-2">
        {([0, 1] as const).map((side) => {
          const serving = s.winner === null && m.status === "in_progress" && s.serving === side;
          const label = `${names(m.teams[side])}: ${g.points[side]}${serving ? ", serving" : ""}`;
          const body = (
            <>
              <span className="flex w-full items-center justify-between gap-2">
                <span
                  className={cn("truncate text-left text-base font-semibold sm:text-lg", sideTone[side].text)}
                >
                  <AvatarStack players={m.teams[side]} size="sm" className="mr-2 align-middle" />
                  {names(m.teams[side])}
                </span>
                {m.format.best_of === 3 && (
                  <span
                    className="shrink-0 text-xs text-line-dim"
                    aria-label={`${s.games_won[side]} games won`}
                  >
                    {Array.from({ length: 2 }, (_, i) => (
                      <span
                        key={i}
                        aria-hidden
                        className={cn(
                          "ml-1 inline-block size-2.5 rounded-full",
                          i < s.games_won[side] ? sideTone[side].dot : "bg-court-raised",
                        )}
                      />
                    ))}
                  </span>
                )}
              </span>
              <span
                className={cn(
                  "block text-[clamp(4rem,13dvh,7rem)] leading-none font-condensed tabular-nums sm:text-[9rem]",
                  s.winner === side && sideTone[side].text,
                )}
              >
                {g.points[side]}
              </span>
              <span className="flex h-6 items-center gap-1.5 text-sm text-line-dim">
                {serving && (
                  <>
                    <span
                      aria-hidden
                      className="size-3 rounded-full bg-ball shadow-[0_0_12px_rgb(5_150_105/0.7)]"
                    />
                    Serving{s.server ? `, server ${s.server}` : ""}
                  </>
                )}
                {pending?.kind === "point" && pending.winner === side && (
                  <span className="text-line">Sending…</span>
                )}
              </span>
            </>
          );
          const cls = cn(
            "flex min-h-[clamp(9.5rem,29dvh,16rem)] flex-col items-center justify-between gap-1 p-3 sm:min-h-64 sm:gap-2 sm:p-5",
            // Room for the called score that sits on the net.
            side === 0 && "max-md:pb-6",
            side === 1 && "border-t-2 border-line/70 max-md:pt-6 md:border-t-0 md:border-l-2",
            serving && sideTone[side].bg,
          );
          return interactive ? (
            <button
              key={side}
              type="button"
              aria-label={`Rally to ${label}`}
              onClick={() => onRally(side)}
              className={cn(
                cls,
                "transition-[background-color,transform] duration-150 select-none active:scale-[0.98] active:bg-court-raised",
              )}
            >
              {body}
            </button>
          ) : (
            <div key={side} className={cls} aria-label={label}>
              {body}
            </div>
          );
        })}
      </div>
      {/* The called score sits on the net. */}
      <div className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-center md:top-auto md:bottom-4 md:translate-y-0">
        <p className="flex items-center gap-2 rounded-full border border-line/70 bg-court-deep px-4 py-1.5 shadow-lg">
          <span className="text-xl font-condensed tabular-nums" aria-label={`Called score ${s.called}`}>
            {s.called}
          </span>
          {m.format.best_of === 3 && <span className="text-xs text-line-dim">Game {s.current + 1}</span>}
          {flag && (
            <span className="rounded-full bg-ball px-2 py-0.5 text-xs font-bold text-ball-ink">{flag}</span>
          )}
        </p>
      </div>
      {m.format.best_of === 3 && s.current > 0 && (
        <p className="mt-2 text-center text-sm text-line-dim">
          Games:{" "}
          {s.games
            .filter((x) => x.winner !== null)
            .map((x) => `${x.points[0]}-${x.points[1]}`)
            .join(", ")}
        </p>
      )}
    </section>
  );
}

function PointHistory({ m, open }: { m: MatchDetail; open: boolean }) {
  const { club } = useClubContext();
  const q = useMatchEvents(m.id, open);
  if (q.isPending) return <Skeleton className="h-40" />;
  if (q.error) return <ErrorState message={q.error.message} onRetry={() => q.refetch()} />;
  if (q.data.length === 0) return <p className="text-line-dim">No rallies yet.</p>;
  const time = new Intl.DateTimeFormat("en-PH", { timeStyle: "short", timeZone: club.timezone });
  return (
    <ol className="divide-y divide-line/10">
      {q.data.map((e) => (
        <li key={e.seq} className="flex items-center justify-between gap-3 py-2.5 text-sm">
          <span className="flex items-center gap-2">
            {e.type === "undo" ? (
              <span className="text-line-dim">Undo</span>
            ) : (
              <>
                <span aria-hidden className={cn("size-2.5 rounded-full", sideTone[e.winner!].dot)} />
                Rally to {names(m.teams[e.winner!])}
              </>
            )}
          </span>
          <span className="flex items-center gap-3 text-line-dim">
            <span className="text-base font-condensed text-line tabular-nums">{e.called_after}</span>
            {m.format.best_of === 3 && <span>G{e.game}</span>}
            <time dateTime={e.at}>{time.format(new Date(e.at))}</time>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** For the match's organizer: hand scoring to someone else, or void the match. */
function Organizer({ m }: { m: MatchDetail }) {
  const changeScorer = useChangeScorer(m.id);
  const voidMatch = useVoidMatch(m.id);
  const toast = useToast();
  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState("");
  const people = [...m.teams[0], ...m.teams[1], m.created_by].filter(
    (p, i, all) => all.findIndex((x) => x.id === p.id) === i,
  );
  const voidErr = voidMatch.error instanceof ApiError ? voidMatch.error : null;
  return (
    <section aria-labelledby="org-h" className="app-panel p-5">
      <h2 id="org-h" className="text-lg font-bold tracking-[-0.02em]">
        Organizer
      </h2>
      <div className="mt-3 flex flex-wrap items-end gap-3">
        <Field label="Keeps score" className="min-w-56 flex-1">
          {(p) => (
            <Select
              {...p}
              value={m.scorer.id}
              disabled={changeScorer.isPending}
              onChange={(e) =>
                changeScorer.mutate(
                  { scorer_id: e.target.value },
                  {
                    onSuccess: (r) =>
                      toast({ tone: "success", message: `${r.scorer.name} keeps score now.` }),
                    onError: (er) => toast({ tone: "error", message: er.message }),
                  },
                )
              }
            >
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
              {!people.some((person) => person.id === m.scorer.id) && (
                <option value={m.scorer.id}>{m.scorer.name}</option>
              )}
            </Select>
          )}
        </Field>
        <Button variant="danger" onClick={() => setVoiding(true)}>
          Void match
        </Button>
      </div>
      <Sheet
        open={voiding}
        onClose={() => setVoiding(false)}
        title="Void this match?"
        description="It stays on record, marked void, and never counts for anyone."
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={() => setVoiding(false)}>Keep it</Button>
            <Button
              variant="danger"
              loading={voidMatch.isPending}
              onClick={() =>
                voidMatch.mutate(
                  { reason: reason.trim() },
                  {
                    onSuccess: () => {
                      setVoiding(false);
                      toast({ tone: "success", message: "Match voided." });
                    },
                  },
                )
              }
            >
              Void match
            </Button>
          </div>
        }
      >
        <Field label="Reason" hint="At least 10 characters." error={voidErr?.field("reason")}>
          {(p) => <Textarea {...p} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />}
        </Field>
        {voidErr && !voidErr.field("reason") && (
          <p className="mt-2 text-sm text-signal-red">{voidErr.message}</p>
        )}
      </Sheet>
    </section>
  );
}

/**
 * The result: who won, whether it's official yet, and what the viewer can do
 * about it (confirm, dispute, or, for venue staff, make it official).
 */
function ResultPanel({ m }: { m: MatchDetail }) {
  const { club } = useClubContext();
  const confirm = useConfirmResult(m.id);
  const dispute = useDisputeResult(m.id);
  const verify = useVerifyResult(m.id);
  const toast = useToast();
  const [disputing, setDisputing] = useState(false);
  const [reason, setReason] = useState("");
  const r = m.result;
  const winner = m.winner ?? m.state.winner ?? 0;
  const disputeErr = dispute.error instanceof ApiError ? dispute.error : null;
  const other =
    r?.awaiting_side !== null && r?.awaiting_side !== undefined ? names(m.teams[r.awaiting_side]) : null;
  const when = new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: club.timezone,
  });

  let status: ReactNode;
  if (m.status === "awaiting_confirmation") {
    status = (
      <>
        Waiting for {other ?? "the players"} to confirm. If no one disputes it, it's official{" "}
        {r?.auto_verify_at ? when.format(new Date(r.auto_verify_at)) : "in 48 hours"}.
      </>
    );
  } else if (m.status === "disputed" && r?.dispute) {
    status = (
      <>
        <strong className="text-signal-amber">Disputed by {r.dispute.by.name}:</strong> "{r.dispute.reason}"
        It doesn't count until an organizer decides.
      </>
    );
  } else if (m.category === "casual") {
    status = "Casual match: it's in everyone's history but doesn't change ratings.";
  } else if (r?.verified_at) {
    status = (
      <>
        Official {when.format(new Date(r.verified_at))}
        {r.verified_by
          ? r.confirmations.some((c) => c.player.id === r.verified_by!.id)
            ? `, confirmed by ${r.verified_by.name}.`
            : `, by ${r.verified_by.name}.`
          : ", automatically after 48 hours with no dispute."}
      </>
    );
  }

  const settled = r?.dispute?.resolution;
  return (
    <section aria-label="Result" className="app-panel flex flex-col gap-4 p-5">
      {settled && (
        <p className="rounded-xl border border-line/12 bg-court-deep/50 p-3 text-sm">
          <strong>{r!.dispute!.by.name} disputed this result.</strong> {settled.by.name} (CourtFlex) kept it:{" "}
          {settled.note}
        </p>
      )}
      <div>
        <p className="text-lg">
          <strong className={sideTone[winner].text}>{fullNames(m.teams[winner])}</strong> won {m.score}.
        </p>
        <p className="mt-1 text-sm text-line-dim">{status}</p>
      </div>

      <ReportResultButton match={m} />

      {(m.can_confirm || m.can_dispute || m.can_verify) && (
        <div className="flex flex-wrap gap-2">
          {m.can_confirm && (
            <Button
              variant="primary"
              loading={confirm.isPending}
              onClick={() =>
                confirm.mutate(
                  {},
                  {
                    onSuccess: () => toast({ tone: "success", message: "Result confirmed. It's official." }),
                    onError: (e) => toast({ tone: "error", message: e.message }),
                  },
                )
              }
            >
              Confirm result
            </Button>
          )}
          {m.can_verify && (
            <Button
              variant={m.can_confirm ? "secondary" : "primary"}
              loading={verify.isPending}
              onClick={() =>
                verify.mutate(
                  {},
                  {
                    onSuccess: () => toast({ tone: "success", message: "The result is official." }),
                    onError: (e) => toast({ tone: "error", message: e.message }),
                  },
                )
              }
            >
              Make result official
            </Button>
          )}
          {m.can_dispute && (
            <Button variant="danger" onClick={() => setDisputing(true)}>
              Dispute
            </Button>
          )}
        </div>
      )}

      {m.ratings.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold">Rating changes ({m.match_type})</h3>
          <ul className="mt-2 divide-y divide-line/10 border-y border-line/10">
            {m.ratings.map((x) => (
              <li key={x.player.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="font-semibold">{x.player.name}</span>
                <span className="flex items-center gap-3 text-base font-condensed tabular-nums">
                  <span className="text-line-dim">
                    {x.old} → {x.new}
                  </span>
                  <span className={cn("w-12 text-right", x.change >= 0 ? "text-success" : "text-signal-red")}>
                    {x.change >= 0 ? `+${x.change}` : x.change}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Sheet
        open={disputing}
        onClose={() => setDisputing(false)}
        title="Dispute this result?"
        description="It won't count for ratings until an organizer or the Super Admin looks at it."
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={() => setDisputing(false)}>Cancel</Button>
            <Button
              variant="danger"
              loading={dispute.isPending}
              onClick={() =>
                dispute.mutate(
                  { reason: reason.trim() },
                  {
                    onSuccess: () => {
                      setDisputing(false);
                      toast({ tone: "success", message: "Result disputed. An organizer will look at it." });
                    },
                  },
                )
              }
            >
              Dispute result
            </Button>
          </div>
        }
      >
        <Field
          label="What's wrong?"
          hint="At least 10 characters. Everyone in the match sees it."
          error={disputeErr?.field("reason")}
        >
          {(p) => <Textarea {...p} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />}
        </Field>
        {disputeErr && !disputeErr.field("reason") && (
          <p className="mt-2 text-sm text-signal-red">{disputeErr.message}</p>
        )}
      </Sheet>
    </section>
  );
}

/** A result saved on this device without internet: shown, but not official yet. */
function PendingResult({ m }: { m: MatchDetail }) {
  const result = m.pending_result!;
  return (
    <div
      role="status"
      className="flex flex-col items-center gap-2 rounded-2xl border border-ball/50 bg-ball/10 p-5 text-center"
    >
      <Trophy className="size-7 text-accent" aria-hidden />
      <p className="text-lg">
        {result.winner !== null ? (
          <>
            <strong>{names(m.teams[result.winner])}</strong> win {result.score}.
          </>
        ) : (
          <>Result: {result.score}.</>
        )}
      </p>
      <p className="text-sm text-line-dim">
        Saved on this device. It's provisional until it reaches CourtFlex, which checks it before it counts
        {m.category === "competitive" ? " and before ratings change" : ""}.
      </p>
    </div>
  );
}
