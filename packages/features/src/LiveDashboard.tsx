import { useRunsSessionOffline } from "./offline/useRunsSessionOffline";
import { useEffect, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronUp,
  CloudOff,
  Pause,
  Play,
  Sparkles,
  Square,
  Timer,
  Trophy,
  Users,
  X,
} from "lucide-react";
import type {
  AutomationMode,
  DashboardState,
  MatchRecommendation,
  SessionDetail,
  SessionTimer,
} from "@courtflex/api";
import {
  useApproveRecommendation,
  useCreateManualMatch,
  useDashboard,
  useDismissRecommendation,
  useMatchmake,
  useSessionControl,
  useUpdateAutomation,
} from "@courtflex/api";
import { Button, cn, ErrorState, Skeleton, useMinuteTick, useOnline, useToast } from "@courtflex/ui";
import { EndSessionSheet } from "./events/EndSessionSheet";
import { GroupLines } from "./GroupLines";
import { ScheduleProgress } from "./ScheduleRounds";
import { LiveCourtGrid } from "./LiveCourtGrid";
import { MatchMaker } from "./MatchMaker";
import { UpNextPanel } from "./UpNextPanel";
import { QueueButton, QueueSheet } from "./QueuePanel";
import { CorrectResultSheet, ResultReviewPanel } from "./ResultReviews";
import { LeaderboardButton, LeaderboardSheet } from "./StandingsPanel";
import { forgetQueuedCall, queuedCallIds, speakCall } from "./useCallChime";
import { AvatarStack } from "./avatar/AvatarStack";

const minutesSince = (iso: string, now: number) =>
  Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));

export function LiveDashboard({
  session,
  openMatch,
}: {
  session: SessionDetail;
  openMatch?: (matchId: string) => void;
}) {
  const isLive = session.status === "live";
  const dash = useDashboard(session.id, isLive);
  const online = useOnline();
  const now = useMinuteTick();
  const [pickingCourtId, setPickingCourtId] = useState<string | null>(null);
  const [planningUpcoming, setPlanningUpcoming] = useState(false);
  // The queue and the leaderboard live in the right sidebar. Only the buttons sit on the page.
  const [panel, setPanel] = useState<"queue" | "leaderboard" | null>(null);
  const manualMatch = useCreateManualMatch(session.id);
  const matchmake = useMatchmake(session.id);
  const updateAutomation = useUpdateAutomation(session.id);
  const approveRec = useApproveRecommendation(session.id);
  const dismissRec = useDismissRecommendation(session.id);
  const toast = useToast();

  // Upcoming matches the organizer called while every court was busy. The
  // voice announces them when a court frees up and they move onto it.
  const courts = dash.data?.courts;

  useEffect(() => {
    const waiting = queuedCallIds();
    if (waiting.length === 0) return;

    for (const court of courts ?? []) {
      const match = court.current_match;
      if (!match || !waiting.includes(match.id)) continue;

      forgetQueuedCall(match.id);
      speakCall(
        court.court_name,
        match.team_a.map((p) => p.name),
        match.team_b.map((p) => p.name),
        "upcoming",
      );
    }
  }, [courts]);

  // Courts, matches and the queue also run offline, on the device holding the session.
  const runsOffline = useRunsSessionOffline(session.id);

  if (dash.isPending) {
    return (
      <div className="flex flex-col gap-4 sm:gap-5">
        <Skeleton className="h-20 rounded-[20px] sm:h-28" />
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-[20px]" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
          <Skeleton className="h-56 rounded-[20px]" />
          <Skeleton className="h-56 rounded-[20px]" />
        </div>
        <Skeleton className="h-40 rounded-[20px]" />
      </div>
    );
  }

  if (dash.error) {
    return <ErrorState message={dash.error.message} onRetry={() => dash.refetch()} />;
  }

  const d = dash.data;
  const manage = session.can_manage && online && session.status !== "completed";
  const runManage = session.can_manage && (online || runsOffline) && session.status !== "completed";
  // A wrong score is often noticed after the session ended.
  const canCorrect = session.can_manage && online;
  const groups = d.groups ?? [];
  const ungrouped = groups.length
    ? d.queue.participants.filter((p) => p.state === "waiting" && !p.group_id).length
    : 0;
  const playersPerMatch = d.session.players_per_match ?? (d.session.play_mode === "singles" ? 2 : 4);

  return (
    <div className="flex flex-col gap-4 sm:gap-5 lg:gap-6">
      <SessionBar dashboard={d} session={session} manage={manage} now={now} />

      {!online && session.can_manage && session.status !== "completed" && (
        <p
          role="status"
          className="flex items-start gap-2 rounded-2xl border border-signal-amber/60 bg-signal-amber/10 p-3 text-sm"
        >
          <CloudOff className="mt-0.5 size-4 shrink-0 text-signal-amber" aria-hidden />
          {runsOffline
            ? `You're offline, and this device runs the session. Check-ins, matches, courts, umpires and results are saved here and sent when you're back online. ${
                d.schedules?.some((line) => line.plan)
                  ? "Matches follow the schedule"
                  : "Suggested lineups use the fair queue (longest-waiting players first)"
              }${
                d.session.rotation_strategy_label && !d.schedules?.some((line) => line.plan)
                  ? `; ${d.session.rotation_strategy_label} and playoffs resume once you're online`
                  : "; playoffs resume once you're online"
              }.`
            : "You're offline. Another device runs this session, or it wasn't prepared here, so it's view-only on this device until you're back online."}
        </p>
      )}

      {canCorrect && <ResultReviewPanel sessionId={session.id} reviews={d.result_reviews ?? []} />}

      {/* ── Automation Mode & Qualifying Control Bar ── */}
      {manage && (
        <section
          aria-label="Automation controls"
          data-guide="automation"
          className="app-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-line">
              <Sparkles className="size-3.5 text-accent" aria-hidden="true" />
              Automation
            </span>
            <div className="inline-flex rounded-xl border border-line/12 bg-court-deep/40 p-0.5">
              {(
                [
                  { value: "manual", label: "Manual" },
                  { value: "semi_auto", label: "Semi-Auto" },
                  { value: "full_auto", label: "Full-Auto" },
                ] as Array<{ value: AutomationMode; label: string }>
              ).map((opt) => {
                const active = (d.session.automation_mode ?? "full_auto") === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={updateAutomation.isPending}
                    onClick={() =>
                      updateAutomation.mutate(
                        { automation_mode: opt.value },
                        {
                          onSuccess: () =>
                            toast({ tone: "success", message: `Automation set to ${opt.label}.` }),
                          onError: (e) => toast({ tone: "error", message: e.message }),
                        },
                      )
                    }
                    className={cn(
                      "rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors",
                      active ? "bg-ball text-court-deep shadow-xs" : "text-line-dim hover:text-line",
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {d.session.competition_stage_label && (
              <span className="rounded-full border border-line/12 bg-court-deep/30 px-2.5 py-0.5 text-[11px] font-medium text-line-dim">
                Stage: <strong className="text-line">{d.session.competition_stage_label}</strong>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {d.qualifying && d.qualifying.target_games_per_player != null && (
              <span className="text-xs text-line-dim">
                Qualifying:{" "}
                <strong className="text-line">
                  {d.qualifying.players_at_target}/{d.qualifying.active_participants_count}
                </strong>{" "}
                at {d.qualifying.target_games_per_player} games
              </span>
            )}
            <Button
              size="sm"
              variant="secondary"
              disabled={updateAutomation.isPending}
              onClick={() =>
                updateAutomation.mutate(
                  { automation_paused: !d.session.automation_paused },
                  {
                    onSuccess: () =>
                      toast({
                        tone: "success",
                        message: d.session.automation_paused ? "Automation resumed." : "Automation paused.",
                      }),
                    onError: (e) => toast({ tone: "error", message: e.message }),
                  },
                )
              }
            >
              {d.session.automation_paused ? (
                <>
                  <Play className="size-3.5" aria-hidden="true" />
                  Resume Auto
                </>
              ) : (
                <>
                  <Pause className="size-3.5" aria-hidden="true" />
                  Pause Auto
                </>
              )}
            </Button>
          </div>
        </section>
      )}

      {/* ── Semi-Auto Recommended Matchups ── */}
      {manage && (d.recommendations?.length ?? 0) > 0 && (
        <section aria-label="Recommended matchups" className="app-panel border-ball/35 bg-ball/8 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-line">
              Recommended Matchups ({d.recommendations!.length})
            </h3>
            <span className="text-xs text-line-dim">Approve to reserve court and call players</span>
          </div>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {d.recommendations!.map((rec: MatchRecommendation) => (
              <div
                key={rec.id}
                className="flex flex-col justify-between gap-2.5 rounded-xl border border-line/12 bg-court-surface p-3.5"
              >
                <div className="flex items-center justify-between text-xs text-line-dim">
                  <span className="font-bold text-line">Match #{rec.match_number}</span>
                  <span className="rounded-full border border-ball/30 bg-ball/10 px-2 py-0.5 text-[11px] font-semibold text-accent">
                    {rec.court_name ?? "Next available court"}
                  </span>
                </div>
                <div className="text-xs text-line">
                  <p className="flex items-center gap-2 font-semibold">
                    <AvatarStack players={rec.team_a} />
                    <span className="min-w-0">{rec.team_a.map((p) => p.name).join(" & ")}</span>
                  </p>
                  <p className="my-0.5 text-[11px] font-semibold text-line-dim">vs</p>
                  <p className="flex items-center gap-2 font-semibold">
                    <AvatarStack players={rec.team_b} />
                    <span className="min-w-0">{rec.team_b.map((p) => p.name).join(" & ")}</span>
                  </p>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={approveRec.isPending}
                    onClick={() =>
                      approveRec.mutate(
                        { matchId: rec.id, courtId: rec.court_id },
                        {
                          onSuccess: () =>
                            toast({ tone: "success", message: "Match approved and players called." }),
                          onError: (e) => toast({ tone: "error", message: e.message }),
                        },
                      )
                    }
                  >
                    <Check className="size-3.5" aria-hidden="true" />
                    Approve & Call
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={dismissRec.isPending}
                    onClick={() =>
                      dismissRec.mutate(
                        { matchId: rec.id },
                        {
                          onSuccess: () => toast({ tone: "success", message: "Suggested match skipped." }),
                          onError: (e) => toast({ tone: "error", message: e.message }),
                        },
                      )
                    }
                  >
                    <X className="size-3.5" aria-hidden="true" />
                    Dismiss
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── Stats strip ── */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5">
        <StatTile
          icon={Users}
          label="On court"
          value={String(d.courts.filter((c) => c.current_match).length)}
          detail={`of ${d.courts.length} courts`}
          accent={d.courts.some((c) => c.current_match)}
        />
        <StatTile
          icon={Timer}
          label="Waiting"
          value={String(d.queue.total_waiting)}
          detail={
            d.queue.estimated_wait_minutes
              ? `~${d.queue.estimated_wait_minutes} min to join now`
              : d.queue.avg_wait_minutes > 0
                ? `~${Math.round(d.queue.avg_wait_minutes)} min avg`
                : "in queue"
          }
        />
        <StatTile
          icon={Users}
          label="Players"
          value={String(d.session.participant_count)}
          detail={`of ${d.session.max_participants}`}
        />
        <StatTile
          icon={Timer}
          label={d.timer.remaining_minutes != null ? "Remaining" : "Elapsed"}
          value={
            d.timer.remaining_minutes != null
              ? `${d.timer.remaining_minutes}`
              : d.timer.elapsed_minutes != null
                ? `${Math.max(d.timer.elapsed_minutes, minutesSince(d.session.starts_at, now))}`
                : "\u2014"
          }
          detail="minutes"
        />
      </div>

      {/* ── Sidebar triggers: queue and leaderboard ── */}
      <div data-guide="queue and leaderboard" className="grid grid-cols-2 gap-2 sm:gap-2.5">
        <QueueButton waiting={d.queue.total_waiting} onOpen={() => setPanel("queue")} />
        <LeaderboardButton total={d.standings.length} onOpen={() => setPanel("leaderboard")} />
      </div>

      {groups.length > 0 && (
        <GroupLines groups={groups} courtNames={new Map(d.courts.map((c) => [c.court_id, c.court_name]))} />
      )}
      {(d.schedules?.length ?? 0) > 0 && <ScheduleProgress schedules={d.schedules!} manage={manage} />}
      {manage && ungrouped > 0 && (
        <p role="status" className="rounded-2xl border border-signal-amber/60 bg-signal-amber/10 p-3 text-sm">
          {ungrouped} checked-in {ungrouped === 1 ? "player has" : "players have"} no group and won't be put
          in matches. Place them in the Groups tab.
        </p>
      )}

      {/* ── Courts + up next ── */}
      <div className="flex flex-col gap-4 sm:gap-5 lg:gap-6">
        <div data-guide="courts grid">
          <LiveCourtGrid
            courts={d.courts}
            manage={runManage}
            sessionId={session.id}
            groups={groups}
            waitingFor={(court) => {
              const group = d.allow_mixed ? undefined : groups.find((g) => g.id === court.group_id);
              return group ? group.waiting : d.queue.total_waiting;
            }}
            playersPerMatch={playersPerMatch}
            openMatch={openMatch}
            onPickPlayers={setPickingCourtId}
            now={now}
          />
        </div>

        <UpNextPanel
          matches={d.up_next}
          manage={runManage}
          sessionId={session.id}
          courts={d.courts}
          isPlayoffs={d.session.competition_stage === "playoffs"}
          onAddMatch={() => setPlanningUpcoming(true)}
          onAutoMatch={
            (
              groups.length
                ? groups.some((g) => g.auto_match && g.waiting >= playersPerMatch)
                : d.queue.total_waiting >= playersPerMatch
            )
              ? () =>
                  matchmake.mutate(undefined, {
                    onSuccess: (r) =>
                      toast({
                        tone: "success",
                        message:
                          r.count > 0
                            ? `${r.count} matchup${r.count === 1 ? "" : "s"} generated.`
                            : d.schedules?.length
                              ? "The next scheduled matches are waiting for their players or a court."
                              : "No free courts or enough waiting players right now.",
                      }),
                    onError: (e) => toast({ tone: "error", message: e.message }),
                  })
              : undefined
          }
          autoMatching={matchmake.isPending}
        />
      </div>

      {d.recent_matches.length > 0 && (
        <RecentMatchesSection matches={d.recent_matches} manage={canCorrect} sessionId={session.id} />
      )}

      {/* ── Right sidebar: queue and leaderboard ── */}
      <QueueSheet
        queue={d.queue}
        groups={groups}
        manage={runManage}
        sessionId={session.id}
        now={now}
        playersPerMatch={playersPerMatch}
        open={panel === "queue"}
        onClose={() => setPanel(null)}
      />

      <LeaderboardSheet
        sessionId={session.id}
        open={panel === "leaderboard"}
        onClose={() => setPanel(null)}
      />

      <MatchMaker
        queue={d.queue}
        courts={d.courts}
        upNext={d.up_next}
        groups={groups}
        allowMixed={d.allow_mixed ?? true}
        partnerPairs={d.session.partner_pairs}
        open={pickingCourtId !== null || planningUpcoming}
        courtId={pickingCourtId}
        playersPerMatch={playersPerMatch}
        pending={manualMatch.isPending}
        onClose={() => {
          setPickingCourtId(null);
          setPlanningUpcoming(false);
        }}
        onStart={(ids) =>
          manualMatch.mutate(
            { court_id: pickingCourtId, participant_ids: ids },
            {
              onSuccess: () => {
                toast({
                  tone: "success",
                  message: pickingCourtId ? "Players assigned to court." : "Upcoming match added.",
                });
                setPickingCourtId(null);
                setPlanningUpcoming(false);
              },
              onError: (e) => toast({ tone: "error", message: e.message }),
            },
          )
        }
      />
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   StatTile
   ═══════════════════════════════════════════════════════════════════════ */
function StatTile({
  icon: Icon,
  label,
  value,
  detail,
  accent,
}: {
  icon: typeof Users;
  label: string;
  value: string;
  detail: string;
  accent?: boolean;
}) {
  return (
    <div className="app-stat flex items-center gap-3">
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-full border",
          accent
            ? "border-field/25 bg-field/10 text-success"
            : "border-line/15 bg-court-raised/45 text-line-dim",
        )}
      >
        <Icon className="size-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className="text-2xs font-bold tracking-[0.14em] text-line-dim uppercase">{label}</p>
        <p className="mt-0.5 text-lg leading-none font-extrabold font-condensed">{value}</p>
        <p className="mt-0.5 truncate text-2xs text-line-dim">{detail}</p>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   SessionBar
   ═══════════════════════════════════════════════════════════════════════ */
function SessionBar({
  dashboard: d,
  session,
  manage,
  now,
}: {
  dashboard: DashboardState;
  session: SessionDetail;
  manage: boolean;
  now: number;
}) {
  const control = useSessionControl(session.id);
  const toast = useToast();
  const [confirmEnd, setConfirmEnd] = useState(false);
  const isLive = session.status === "live";
  const isPaused = d.session.status === "paused";

  return (
    <div
      data-guide="session clock"
      className="app-panel flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:p-5 lg:p-6"
    >
      <div className="flex items-center gap-3">
        {isLive && (
          <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-ball/60 bg-ball px-3 text-xs font-bold text-ball-ink">
            <span className="size-1.5 animate-pulse rounded-full bg-ball-ink" aria-hidden />
            LIVE
          </span>
        )}
        {isPaused && (
          <span className="inline-flex h-7 items-center rounded-full border border-dashed border-signal-amber/60 bg-signal-amber/10 px-3 text-xs font-bold text-signal-amber">
            PAUSED
          </span>
        )}
        {session.status === "completed" && (
          <span className="inline-flex h-7 items-center rounded-full border border-line/15 px-3 text-xs font-bold text-line-dim">
            FINISHED
          </span>
        )}
        <TimerDisplay timer={d.timer} now={now} startsAt={d.session.starts_at} />
      </div>

      {manage && (
        <div className="flex flex-wrap gap-2">
          {d.session.status === "ready" && (
            <Button
              variant="primary"
              loading={control.isPending}
              onClick={() =>
                control.mutate("start", {
                  onSuccess: (r) =>
                    toast({
                      tone: "success",
                      message:
                        r.planned_matches && r.planned_matches > 0
                          ? `Session started. ${r.planned_matches} match${r.planned_matches === 1 ? "" : "es"} planned.`
                          : "Session started. Players are in the queue.",
                    }),
                  onError: (e) => toast({ tone: "error", message: e.message }),
                })
              }
            >
              <Play className="size-4" aria-hidden />
              Start Session
            </Button>
          )}

          {isLive && (
            <>
              <Button
                variant="secondary"
                loading={control.isPending}
                onClick={() =>
                  control.mutate(isPaused ? "resume" : "pause", {
                    onSuccess: () =>
                      toast({
                        tone: "success",
                        message: isPaused ? "Session resumed." : "Session paused.",
                      }),
                    onError: (e) => toast({ tone: "error", message: e.message }),
                  })
                }
              >
                {isPaused ? (
                  <Play className="size-4" aria-hidden />
                ) : (
                  <Pause className="size-4" aria-hidden />
                )}
                {isPaused ? "Resume" : "Pause"}
              </Button>

              <Button variant="danger" onClick={() => setConfirmEnd(true)}>
                <Square className="size-4" aria-hidden />
                End
              </Button>
            </>
          )}

          <EndSessionSheet sessionId={session.id} open={confirmEnd} onClose={() => setConfirmEnd(false)} />
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   TimerDisplay
   ═══════════════════════════════════════════════════════════════════════ */
function TimerDisplay({ timer, now, startsAt }: { timer: SessionTimer; now: number; startsAt: string }) {
  if (timer.elapsed_minutes == null) return null;

  const elapsed = Math.max(timer.elapsed_minutes, minutesSince(startsAt, now));
  const remaining = timer.remaining_minutes;

  return (
    <div className="flex flex-wrap items-baseline gap-x-1.5">
      <span className="text-xl font-extrabold font-condensed tabular-nums">{elapsed}</span>
      <span className="text-xs font-bold tracking-[0.08em] text-line-dim uppercase">min played</span>
      {remaining != null && (
        <>
          <span className="mx-1 text-line-dim" aria-hidden>
            &middot;
          </span>
          <span className="text-xl font-extrabold font-condensed tabular-nums">{remaining}</span>
          <span className="text-xs font-bold tracking-[0.08em] text-line-dim uppercase">left</span>
        </>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   RecentMatchesSection
   ═══════════════════════════════════════════════════════════════════════ */
function RecentMatchesSection({
  matches,
  manage,
  sessionId,
}: {
  matches: DashboardState["recent_matches"];
  manage: boolean;
  sessionId: string;
}) {
  const [open, setOpen] = useState(false);
  const [correctingId, setCorrectingId] = useState<string | null>(null);
  const correcting = matches.find((m) => m.id === correctingId);

  return (
    <section aria-labelledby="recent-h" className="app-card overflow-hidden">
      <button
        type="button"
        className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-court-raised/30 sm:px-6 sm:py-4"
        onClick={() => setOpen(!open)}
      >
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line/15 bg-court-raised/45 text-line-dim">
            <Trophy className="size-4" aria-hidden />
          </span>
          <div>
            <h3 id="recent-h" className="text-base font-bold tracking-[-0.02em]">
              Recent Matches
            </h3>
            <p className="text-xs text-line-dim">{matches.length} completed</p>
          </div>
        </div>
        <span className="grid size-8 place-items-center rounded-full border border-line/15 bg-court-raised/45 text-line-dim">
          {open ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </span>
      </button>
      {open && (
        <ul className="border-t court-line">
          {matches.map((m) => (
            <li
              key={m.id}
              className="flex flex-col gap-1.5 border-b border-line-faint px-4 py-3 last:border-b-0 sm:flex-row sm:items-center sm:gap-4 sm:px-6"
            >
              <span className="shrink-0 text-xs font-semibold text-line-dim tabular-nums sm:w-14">
                {m.ended_at &&
                  new Date(m.ended_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>
              <span className="flex min-w-0 flex-1 items-center gap-2 text-sm">
                <AvatarStack players={m.team_a} />
                <span
                  className={cn("min-w-0 flex-1 truncate", m.winner_side === 0 && "font-bold text-accent")}
                >
                  {m.team_a.map((p) => p.name).join(" & ")}
                </span>
                <span className="shrink-0 text-2xs font-bold tracking-[0.12em] text-line-dim uppercase">
                  vs
                </span>
                <span
                  className={cn(
                    "min-w-0 flex-1 truncate text-right",
                    m.winner_side === 1 && "font-bold text-accent",
                  )}
                >
                  {m.team_b.map((p) => p.name).join(" & ")}
                </span>
                <AvatarStack players={m.team_b} />
              </span>
              {m.score && (
                <span className="shrink-0 text-base font-bold font-condensed text-line-dim tabular-nums">
                  {m.score}
                </span>
              )}
              {m.under_review && (
                <span className="shrink-0 self-start rounded-full bg-signal-amber/15 px-2 py-0.5 text-xs font-semibold text-signal-amber sm:self-auto">
                  Under review
                </span>
              )}
              {manage && (
                <Button size="sm" variant="ghost" className="shrink-0" onClick={() => setCorrectingId(m.id)}>
                  Correct result
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {manage && correcting && (
        <CorrectResultSheet
          key={correcting.id}
          sessionId={sessionId}
          match={correcting}
          onClose={() => setCorrectingId(null)}
        />
      )}
    </section>
  );
}
