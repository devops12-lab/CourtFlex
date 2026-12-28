import { useState, type ReactNode } from "react";
import { Play, Users } from "lucide-react";
import type { LifecycleStage, SessionDetail, SessionLifecycleAction } from "@courtflex/api";
import {
  ApiError,
  formatDateShort,
  formatTime,
  formatTimeRange,
  prefetchSessionForOffline,
  useDeleteSession,
  useSessionAction,
  useSessionControl,
  useSessionLifecycle,
} from "@courtflex/api";
import { Button, cn, Field, Sheet, Tabs, Textarea, useOnline, useToast } from "@courtflex/ui";
import { CourtRequestNote } from "./CourtRequestNote";
import { CapacityPips } from "./SessionCard";
import { CoHostsPanel } from "./CoHosts";
import { CopySessionButton } from "./CopySession";
import { PlayersPanel } from "./PlayersPanel";
import { LiveDashboard } from "./LiveDashboard";
import { PlayoffBracketPanel } from "./PlayoffBracketPanel";
import { SessionTeamsPanel } from "./SessionTeamsPanel";
import { SchedulePanel } from "./SchedulePanel";
import { SkillGroupsPanel } from "./SkillGroupsPanel";
import { EventDiscussion } from "./events/EventDiscussion";
import { EventReportPanel } from "./events/EventReportView";
import { EventShareButton } from "./live/EventSharePanel";
import { PrepareOffline } from "./offline/PrepareOffline";
import {
  pesos,
  playModeLabels,
  sessionStatusLabels,
  sessionTypeLabels,
  shortDay,
  skillLabels,
  teamModeLabels,
} from "./labels";

type Tab =
  "players" | "teams" | "groups" | "schedule" | "queue" | "playoffs" | "discussion" | "report" | "details";

/** The header every session page shares: what, when, where, how full. */
export function SessionHeading({ session: s, children }: { session: SessionDetail; children?: ReactNode }) {
  return (
    <header className="flex flex-col gap-3">
      <p className="text-sm text-line-dim">
        {s.organizer.name}
        {s.organizer.type !== "venue" ? `, playing at ${s.venue.name}` : ""}
      </p>
      <h1 className="text-2xl leading-tight font-expanded font-bold sm:text-3xl">{s.title}</h1>
      <p className="text-2xl font-semibold font-condensed">
        {formatTimeRange(s.starts_at, s.ends_at, "Asia/Manila").replace(/ (?=[AP]M)/g, "\u00a0")}
        <span className="ml-3 text-lg font-normal text-line-dim">{shortDay(s.starts_at)}</span>
      </p>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <CapacityPips taken={s.registered_count} capacity={s.capacity} waitlist={s.waitlist_count} />
        <span className="text-sm text-line-dim">
          {s.lifecycle_stage === "draft"
            ? "Draft, only seen by the people who run it"
            : sessionStatusLabels[s.status]}
        </span>
      </div>
      {s.status_reason && (s.status === "cancelled" || s.status === "rejected") && (
        <p className="border-l-2 border-signal-red pl-3 text-sm">{s.status_reason}</p>
      )}
      {children}
    </header>
  );
}

export function SessionFacts({ session: s }: { session: SessionDetail }) {
  return (
    <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
      <Fact label="Courts" value={`${s.venue.name}: ${s.courts.map((c) => c.name).join(", ")}`} />
      <Fact label="Level" value={skillLabels[s.skill_level]} />
      <Fact label="Type" value={sessionTypeLabels[s.session_type]} />
      {(s.play_mode || s.team_mode) && (
        <Fact
          label="Format"
          value={[
            s.play_mode ? playModeLabels[s.play_mode] : null,
            s.team_mode ? teamModeLabels[s.team_mode] : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        />
      )}
      <Fact
        label="Fee"
        value={
          Number(s.member_fee) < Number(s.fee)
            ? `${pesos(s.fee)}, members ${pesos(s.member_fee)}`
            : pesos(s.fee)
        }
      />
      <Fact
        label="Registration closes"
        value={`${shortDay(s.registration_deadline)}, ${formatTime(s.registration_deadline, "Asia/Manila")}`}
      />
      <Fact label="Cancelling" value={`Free until ${s.cancellation_hours} hours before the start`} />
      <Fact label="Host" value={s.host.name} />
      {!!s.co_hosts?.length && <Fact label="Co-hosts" value={s.co_hosts.map((p) => p.name).join(", ")} />}
      {!!s.min_participants && <Fact label="Fewest players" value={`${s.min_participants} needed`} />}
      {!!s.series?.length && (
        <Fact label="Other dates" value={s.series.map((d) => shortDay(d.starts_at)).join(" · ")} />
      )}
      {s.members_only && <Fact label="Who can join" value={`${s.organizer.name} members only`} />}
      {s.description && (
        <div className="sm:col-span-2">
          <dt className="text-sm text-line-dim">About</dt>
          <dd className="mt-1 max-w-prose">{s.description}</dd>
        </div>
      )}
      {s.rules && (
        <div className="sm:col-span-2">
          <dt className="text-sm text-line-dim">Rules</dt>
          <dd className="mt-1 max-w-prose whitespace-pre-line">{s.rules}</dd>
        </div>
      )}
      {s.cancellation_policy && (
        <div className="sm:col-span-2">
          <dt className="text-sm text-line-dim">Refund policy</dt>
          <dd className="mt-1 max-w-prose whitespace-pre-line">{s.cancellation_policy}</dd>
        </div>
      )}
    </dl>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-line-dim">{label}</dt>
      <dd className="mt-0.5">{value}</dd>
    </div>
  );
}

/**
 * Everything a host needs while a session runs: who's here, the live queue,
 * and the session details. Used by venue staff and community hosts alike.
 */
export function SessionConsole({
  session,
  canRefund,
  actions,
  canEdit,
  editLink,
  openMatch,
  onDeleted,
  openSession,
}: {
  session: SessionDetail;
  /** Opens another session, such as a new copy of this one. */
  openSession?: (sessionId: string) => void;
  /** Opens a match's Live Scorer; defaults to a page load to /open-play/:sessionId/matches/:id. */
  openMatch?: (matchId: string) => void;
  canRefund: boolean;
  /** Extra controls for the header, such as venue approval. */
  actions?: ReactNode;
  canEdit: boolean;
  editLink?: ReactNode;
  /** Where to go once the session has been deleted. */
  onDeleted?: () => void;
}) {
  const isActive = session.status === "live" || session.status === "completed";
  const [tab, setTab] = useState<Tab>(isActive ? "queue" : "players");
  const upcoming = session.status === "published" || session.status === "pending_approval";
  // Co-hosts run the session; its setup stays with the host.
  const canSetUp = canEdit && session.can_edit !== false;
  const canStartNow = canEdit && session.status === "published";
  const hasTeams = session.team_mode === "fixed_partners";

  return (
    <div className="flex flex-col gap-6">
      <SessionHeading session={session}>
        <div className="flex flex-wrap gap-3">
          {actions}
          {canEdit && session.status !== "cancelled" && (
            <EventShareButton kind="session" eventId={session.id} />
          )}
          {canStartNow && <StartSessionButton session={session} onStarted={() => setTab("queue")} />}
          {!isActive && canEdit && <LifecycleControls session={session} />}
          {canSetUp && (upcoming || session.status === "live") && editLink}
          {canSetUp && session.can_edit && <CopySessionButton session={session} onCopied={openSession} />}
          {!isActive && canSetUp && upcoming && <CancelSessionButton session={session} />}
          {canSetUp && (upcoming || session.status === "cancelled") && (
            <DeleteSessionButton session={session} onDeleted={onDeleted} />
          )}
        </div>
      </SessionHeading>
      {/* Before and during play the host can save the whole session on this device. */}
      {session.status !== "completed" && session.status !== "cancelled" && session.status !== "rejected" && (
        <PrepareOffline
          kind="open_play"
          id={session.id}
          title={session.title}
          runsEvent={session.can_manage}
          extra={(qc) => prefetchSessionForOffline(qc, session.id, session.can_manage)}
        />
      )}
      <CourtRequestNote
        request={session.court_request}
        venueName={session.venue.name}
        isHost={session.can_manage}
        noun="session"
      />
      {/* The player list stays reachable while the session runs, so the host can
          still add walk-ins and take fees once play starts. */}
      <Tabs
        label="Run this session"
        value={tab}
        onChange={setTab}
        items={[
          { value: "players", label: "Players", count: session.registered_count },
          ...(hasTeams ? [{ value: "teams" as const, label: "Teams" }] : []),
          ...(session.can_manage && session.skill_groups
            ? [{ value: "groups" as const, label: "Groups", count: session.skill_groups.groups.length }]
            : []),
          ...(session.can_manage && session.has_schedule !== undefined
            ? [{ value: "schedule" as const, label: "Schedule" }]
            : []),
          {
            value: "queue",
            label: "Courts and queue",
            disabled:
              session.status === "pending_approval" ||
              session.status === "cancelled" ||
              session.status === "rejected",
          },
          {
            value: "playoffs",
            label: "Playoffs",
            disabled:
              session.status === "pending_approval" ||
              session.status === "cancelled" ||
              session.status === "rejected",
          },
          { value: "discussion", label: "Discussion" },
          ...(session.status === "completed" ? [{ value: "report" as const, label: "Report" }] : []),
          { value: "details", label: "Details" },
        ]}
      >
        {(t) =>
          t === "players" ? (
            <PlayersPanel session={session} canRefund={session.can_refund_payments ?? canRefund} />
          ) : t === "teams" ? (
            <SessionTeamsPanel session={session} canManage={canEdit} />
          ) : t === "groups" ? (
            <SkillGroupsPanel session={session} />
          ) : t === "schedule" ? (
            <SchedulePanel session={session} />
          ) : t === "queue" ? (
            isActive ? (
              <LiveDashboard session={session} openMatch={openMatch} />
            ) : (
              <PreStartCourtsCard
                session={session}
                canStart={canStartNow}
                onGoToPlayers={() => setTab("players")}
              />
            )
          ) : t === "playoffs" ? (
            <PlayoffBracketPanel session={session} canManage={canEdit} openMatch={openMatch} />
          ) : t === "discussion" ? (
            <EventDiscussion type="open_play" eventId={session.id} openAtStart />
          ) : t === "report" ? (
            <EventReportPanel type="open_play" eventId={session.id} />
          ) : (
            <div className="flex flex-col gap-8">
              <SessionFacts session={session} />
              {canSetUp && session.can_edit && <CoHostsPanel session={session} />}
            </div>
          )
        }
      </Tabs>
    </div>
  );
}

function StartSessionButton({ session, onStarted }: { session: SessionDetail; onStarted?: () => void }) {
  const control = useSessionControl(session.id);
  const toast = useToast();
  const online = useOnline();
  const [asking, setAsking] = useState(false);
  const checks = session.start_checks ?? [];
  const blocked = checks.some((check) => check.level === "blocker");
  const start = () =>
    control.mutate("start", {
      onSuccess: (r) => {
        toast({
          tone: "success",
          message:
            r.planned_matches && r.planned_matches > 0
              ? `Session started. ${r.planned_matches} match${r.planned_matches === 1 ? "" : "es"} planned.`
              : r.queued_players === 0
                ? "Session started. Check players in and their matches start on their own."
                : "Session started. Courts and live queue are now active.",
        });
        onStarted?.();
      },
      onError: (e) => toast({ tone: "error", message: e.message }),
      onSettled: () => setAsking(false),
    });

  return (
    <>
      <Button
        variant="primary"
        loading={control.isPending}
        disabled={!online}
        onClick={() => (checks.length > 0 ? setAsking(true) : start())}
      >
        <Play className="size-4" aria-hidden />
        Start Session
      </Button>
      <Sheet
        open={asking}
        onClose={() => setAsking(false)}
        title={blocked ? "This session can't start yet" : "Before you start"}
      >
        <ul className="flex flex-col gap-2">
          {checks.map((check) => (
            <li
              key={check.key}
              className={cn(
                "rounded-xl border p-3 text-sm leading-relaxed",
                check.level === "blocker"
                  ? "border-signal-red/35 bg-signal-red/8"
                  : "border-signal-amber/30 bg-signal-amber/6",
              )}
            >
              {check.message}
            </li>
          ))}
        </ul>
        <div className="mt-5 flex justify-end gap-2">
          <Button onClick={() => setAsking(false)}>Go back</Button>
          {!blocked && (
            <Button variant="primary" loading={control.isPending} disabled={!online} onClick={start}>
              Start anyway
            </Button>
          )}
        </div>
      </Sheet>
    </>
  );
}

function PreStartCourtsCard({
  session,
  canStart,
  onGoToPlayers,
}: {
  session: SessionDetail;
  canStart: boolean;
  onGoToPlayers: () => void;
}) {
  return (
    <section className="app-panel flex flex-col items-start gap-4 p-5 sm:p-6">
      <div className="flex items-center gap-2.5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-ball/25 bg-ball/10 text-accent">
          <Users className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-base font-bold tracking-[-0.02em]">Ready to open courts & live queue</h2>
          <p className="text-xs text-line-dim">
            {session.checked_in_count} of {session.registered_count} registered players checked in ·{" "}
            {session.courts.map((c) => c.name).join(", ") || "Courts assigned"}
          </p>
        </div>
      </div>
      <p className="max-w-prose text-sm text-line-dim">
        Only checked-in players are put in matches. You can start now and check in anyone who arrives later.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        {canStart && <StartSessionButton session={session} />}
        <Button variant="secondary" onClick={onGoToPlayers}>
          Check in players ({session.checked_in_count}/{session.registered_count})
        </Button>
      </div>
    </section>
  );
}

/** The next step of the v2 lifecycle: publish → registration → check-in → ready. */
const lifecycleNext: Record<
  Exclude<LifecycleStage, "ready">,
  { action: SessionLifecycleAction; label: string; done: string }
> = {
  draft: { action: "publish", label: "Publish session", done: "Session published. Players can see it now." },
  // Publishing already opens registration, so check-in is the next step.
  published: {
    action: "open_check_in",
    label: "Open check-in",
    done: "Check-in is open. Players can check in when they arrive.",
  },
  registration_open: {
    action: "open_check_in",
    label: "Open check-in",
    done: "Check-in is open. Players can check in when they arrive.",
  },
  check_in_open: {
    action: "mark_ready",
    label: "Mark ready",
    done: "Session marked ready. Start it when everyone's on court.",
  },
};

function LifecycleControls({ session }: { session: SessionDetail }) {
  const stage = session.lifecycle_stage;
  const lifecycle = useSessionLifecycle(session.id);
  const toast = useToast();
  const online = useOnline();

  // Sessions outside the v2 lifecycle (legacy data) have no stage controls.
  if (!stage || stage === "ready") return null;
  const next = lifecycleNext[stage];

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        variant="secondary"
        loading={lifecycle.isPending}
        disabled={!online}
        onClick={() =>
          lifecycle.mutate(next.action, {
            onSuccess: () => toast({ tone: "success", message: next.done }),
          })
        }
      >
        {next.label}
      </Button>
      {lifecycle.error && <p className="text-xs text-signal-red">{lifecycle.error.message}</p>}
    </div>
  );
}

/** Removes an upcoming session outright instead of cancelling it. */
export function DeleteSessionButton({
  session,
  onDeleted,
}: {
  session: SessionDetail;
  onDeleted?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const remove = useDeleteSession(session.id);
  const toast = useToast();
  const online = useOnline();
  const close = () => {
    remove.reset();
    setOpen(false);
  };
  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)} disabled={!online}>
        Delete session
      </Button>
      <Sheet
        open={open}
        onClose={close}
        title={`Delete ${session.title}?`}
        description="This removes the session and everyone registered for it. It can't be undone. If money was collected, cancel it instead so the payments stay on record."
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={close}>Keep it</Button>
            <Button
              variant="danger"
              loading={remove.isPending}
              onClick={() =>
                remove.mutate(undefined, {
                  onSuccess: () => {
                    toast({ tone: "success", message: "Session deleted." });
                    close();
                    onDeleted?.();
                  },
                })
              }
            >
              Delete session
            </Button>
          </div>
        }
      >
        {remove.error && <p className="text-sm text-signal-red">{remove.error.message}</p>}
        <p className="text-sm text-line-dim">
          {session.registered_count === 0
            ? "No one is registered yet."
            : `${session.registered_count} ${session.registered_count === 1 ? "player is" : "players are"} registered and lose their spot.`}
        </p>
      </Sheet>
    </>
  );
}

export function CancelSessionButton({ session }: { session: SessionDetail }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const cancel = useSessionAction(session.id);
  const toast = useToast();
  const online = useOnline();
  const close = () => {
    cancel.reset();
    setOpen(false);
  };
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)} disabled={!online}>
        Cancel session
      </Button>
      <Sheet
        open={open}
        onClose={close}
        title="Cancel session"
        description={`${session.title}, ${formatDateShort(session.starts_at, "Asia/Manila")}`}
      >
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            cancel.mutate(
              { action: "cancel", reason },
              {
                onSuccess: () => {
                  toast({
                    tone: "success",
                    message: "Session cancelled. The courts are free and registered players see your reason.",
                  });
                  close();
                },
              },
            );
          }}
        >
          <p>
            {session.registered_count} registered{" "}
            {session.registered_count === 1 ? "player sees" : "players see"} the reason. The courts are
            released for other bookings. Fees already collected stay on record; refund them from the player
            list.
          </p>
          <Field
            label="Reason"
            error={cancel.error instanceof ApiError ? cancel.error.field("reason") : undefined}
          >
            {(p) => (
              <Textarea
                {...p}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Typhoon signal no. 2"
              />
            )}
          </Field>
          {cancel.error && !(cancel.error instanceof ApiError && cancel.error.field("reason")) && (
            <p className="text-sm text-signal-red">{cancel.error.message}</p>
          )}
          <div className="flex gap-3">
            <Button type="submit" variant="danger" size="lg" className="flex-1" loading={cancel.isPending}>
              Cancel session
            </Button>
            <Button size="lg" onClick={close}>
              Keep it
            </Button>
          </div>
        </form>
      </Sheet>
    </>
  );
}
