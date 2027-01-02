import { useState, type ReactNode } from "react";
import { Play, Users } from "lucide-react";
import type { SessionDetail } from "@courtflex/api";
import {
  ApiError,
  formatDateShort,
  formatTime,
  formatTimeRange,
  prefetchSessionForOffline,
  useDeleteSession,
  useSessionAction,
  useSessionControl,
  useQualifyingStatus,
} from "@courtflex/api";
import { Button, cn, Field, Sheet, Tabs, Textarea, useOnline, useToast } from "@courtflex/ui";
import { SessionRequestNote } from "./CourtRequestNote";
import { CapacityPips } from "./SessionCard";
import { CoHostsPanel } from "./CoHosts";
import { CopySessionButton } from "./CopySession";
import { PlayersPanel } from "./PlayersPanel";
import { canCheckIn, LifecycleButton } from "./SessionLifecycle";
import { LiveDashboard } from "./LiveDashboard";
import { PlayoffBracketPanel } from "./PlayoffBracketPanel";
import { bracketPlan, gamesFirst } from "./play-styles";
import { SessionTeamsPanel, usePairs } from "./SessionTeamsPanel";
import { SchedulePanel } from "./SchedulePanel";
import { SkillGroupsPanel } from "./SkillGroupsPanel";
import { EventDiscussion } from "./events/EventDiscussion";
import { EventReportPanel } from "./events/EventReportView";
import { EventShareButton } from "./live/EventSharePanel";
import { PrepareOffline } from "./offline/PrepareOffline";
import { sessionHowItWorks } from "./play-styles";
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
  | "players"
  | "teams"
  | "groups"
  | "schedule"
  | "queue"
  | "playoffs"
  | "setup"
  | "discussion"
  | "report"
  | "details";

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
  const rules = sessionHowItWorks(s);
  return (
    <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
      <Fact label="Courts" value={`${s.venue.name}: ${s.courts.map((c) => c.name).join(", ")}`} />
      <Fact label="Level" value={skillLabels[s.skill_level]} />
      <Fact label="Type" value={sessionTypeLabels[s.session_type]} />
      {rules && (
        <div className="sm:col-span-2">
          <dt className="text-sm text-line-dim">How it works</dt>
          <dd className="mt-0.5">{rules.join(" ")}</dd>
        </div>
      )}
      {!rules && (s.play_mode || s.team_mode) && (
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
  const hasTeams = session.team_mode === "fixed_partners" && session.play_mode !== "singles";
  const groups = session.skill_groups?.groups ?? [];
  const closed = ["pending_approval", "cancelled", "rejected"].includes(session.status);
  // An older server doesn't say what the session uses, so everything keeps its own tab.
  const has = {
    groups: groups.length > 0,
    schedule: session.has_schedule === true,
    bracket: !session.game || session.game.bracket !== null,
  };
  const canSet = {
    groups: session.can_manage && !!session.skill_groups,
    schedule: session.can_manage && session.has_schedule !== undefined,
    bracket: canEdit && !closed,
  };
  const over = session.status === "completed" || session.status === "cancelled";
  const extras = (["groups", "schedule", "bracket"] as const).filter((key) => canSet[key] && !has[key]);
  const showSetup = canEdit && !over && (extras.length > 0 || session.lifecycle_stage === "check_in_open");

  return (
    <div className="flex flex-col gap-6">
      <SessionHeading session={session}>
        <div data-guide="session actions" className="flex flex-wrap gap-3">
          {actions}
          {canEdit && session.status !== "cancelled" && (
            <EventShareButton kind="session" eventId={session.id} />
          )}
          {canSetUp && (upcoming || session.status === "live") && editLink}
          {canSetUp && session.can_edit && <CopySessionButton session={session} onCopied={openSession} />}
          {!isActive && canSetUp && upcoming && <CancelSessionButton session={session} />}
          {canSetUp && (upcoming || session.status === "cancelled") && (
            <DeleteSessionButton session={session} onDeleted={onDeleted} />
          )}
        </div>
      </SessionHeading>
      <SessionRequestNote session={session} action={canSetUp ? editLink : undefined} />
      {canEdit && <NextStep session={session} onGoTo={setTab} />}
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
      {/* The player list stays reachable while the session runs, so the host can
          still add walk-ins and take fees once play starts. */}
      <Tabs
        label="Run this session"
        value={tab}
        onChange={setTab}
        items={[
          { value: "players", label: "Players", count: session.registered_count },
          ...(hasTeams ? [{ value: "teams" as const, label: "Pairs" }] : []),
          ...(canSet.groups && has.groups
            ? [{ value: "groups" as const, label: "Groups", count: groups.length }]
            : []),
          ...(canSet.schedule && has.schedule ? [{ value: "schedule" as const, label: "Schedule" }] : []),
          {
            value: "queue",
            label: "Courts and queue",
            disabled: closed,
          },
          ...(has.bracket ? [{ value: "playoffs" as const, label: "Bracket", disabled: closed }] : []),
          ...(showSetup ? [{ value: "setup" as const, label: "Setup" }] : []),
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
          ) : t === "setup" ? (
            <SetupPanel session={session} extras={extras} canEdit={canEdit} openMatch={openMatch} />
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

/** The one thing to do now, from publishing to the bracket. */
function NextStep({ session, onGoTo }: { session: SessionDetail; onGoTo: (tab: Tab) => void }) {
  const { alone } = usePairs(session);
  const live = session.status === "live";
  const groups = session.skill_groups?.groups ?? [];
  const wantsBracket = !!session.game?.bracket;
  const mode = session.play_mode ?? "doubles";
  const leveled = groups.find((g) => g.playoff_config?.enabled);
  const config = leveled?.playoff_config ?? session.setup?.playoff_config;
  const plan = leveled
    ? bracketPlan(config, leveled.games_per_player, mode, false)
    : bracketPlan(config, session.setup?.max_qualifying_games, mode);
  const isAuto = config?.auto_generate !== false;
  const stage = useQualifyingStatus(session.id, live && wantsBracket && groups.length === 0).data?.status
    ?.competition_stage;
  if (!live && session.status !== "published") return null;

  const needPartner = `${alone.length} ${alone.length === 1 ? "player needs" : "players need"} a partner`;
  const pairThem = (
    <Button variant="primary" onClick={() => onGoTo("teams")}>
      Pair players
    </Button>
  );

  if (live) {
    if (alone.length > 1)
      return (
        <StepCard title={needPartner} body="They aren't put in matches until they have one.">
          {pairThem}
        </StepCard>
      );
    if (alone.length === 1 && wantsBracket)
      return (
        <StepCard
          title={needPartner}
          body={`The bracket waits until ${alone[0]!.player.name} has one. Check in another player to pair them, or take them out.`}
        >
          <Button onClick={() => onGoTo("players")}>Go to players</Button>
        </StepCard>
      );
    const stages = groups.length
      ? groups.filter((g) => g.playoff_config?.enabled).map((g) => g.competition_stage)
      : [stage];
    if (!wantsBracket || !stages.some((s) => s && (s.startsWith("qualifying") || s === "playoff_pending")))
      return null;
    return (
      <StepCard
        title="Next: the bracket"
        body={
          plan.teams === "host"
            ? "When the games are done, you pick the teams."
            : gamesFirst(plan) && plan.entry === "stats" && isAuto
              ? "It starts by itself after everyone's games. You can make it sooner."
              : "Make it when the regular games are done."
        }
      >
        <Button onClick={() => onGoTo("playoffs")}>
          {plan.teams === "host" ? "Pick the teams" : "Make the bracket"}
        </Button>
      </StepCard>
    );
  }

  if (session.lifecycle_stage === "draft")
    return (
      <StepCard title="Publish your session" body="Only the people who run it can see it now.">
        <LifecycleButton session={session} action="publish" variant="primary" />
      </StepCard>
    );

  const perMatch = session.play_mode === "singles" ? 2 : 4;
  const enough = session.checked_in_count >= perMatch;
  const start = (
    <StartSessionButton
      session={session}
      variant={enough && alone.length < 2 ? "primary" : "secondary"}
      onStarted={() => onGoTo("queue")}
    />
  );
  const opened = canCheckIn(session);
  const waiting = session.registered_count > 0 && !opened;
  const letThemIn = !opened && (
    <LifecycleButton
      session={session}
      action="open_check_in"
      variant={waiting && alone.length < 2 ? "primary" : "secondary"}
      onDone={() => onGoTo("players")}
    />
  );

  if (alone.length > 1)
    return (
      <StepCard title={needPartner} body="Pair them now, or let CourtFlex pair everyone.">
        {pairThem}
        {letThemIn}
        {start}
      </StepCard>
    );
  if (!enough)
    return (
      <StepCard
        title={
          session.registered_count === 0
            ? "Waiting for players"
            : waiting
              ? "Open check-in when players arrive"
              : "Check players in"
        }
        body={
          session.registered_count === 0
            ? "Share the session so people can join."
            : waiting
              ? `${session.registered_count} registered. They're told check-in is open, then you check each one in.`
              : `${session.checked_in_count} of ${session.registered_count} are here. A match needs ${perMatch}.`
        }
      >
        {session.registered_count > 0 && opened && (
          <Button variant="primary" onClick={() => onGoTo("players")}>
            Check in players
          </Button>
        )}
        {letThemIn}
        {start}
      </StepCard>
    );
  return (
    <StepCard
      title="Ready to start"
      body={`${session.checked_in_count} of ${session.registered_count} are here. Anyone who comes later joins the line.`}
    >
      {start}
      {letThemIn}
    </StepCard>
  );
}

function StepCard({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  return (
    <section
      aria-label="Next step"
      data-guide="next step"
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ball/45 bg-ball/8 p-4"
    >
      <div className="min-w-0 flex-1 basis-56">
        <h2 className="font-bold">{title}</h2>
        <p className="mt-0.5 text-sm text-line-dim">{body}</p>
      </div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  );
}

const extraLabels = {
  groups: ["Split the courts by level", "Give beginners and stronger players their own courts."],
  schedule: ["Schedule", "Plan every round in advance."],
  bracket: ["Bracket", "Finish with a knockout."],
} as const;

/** What this session doesn't use yet, out of the way until the host wants it. */
function SetupPanel({
  session,
  extras,
  canEdit,
  openMatch,
}: {
  session: SessionDetail;
  extras: Array<keyof typeof extraLabels>;
  canEdit: boolean;
  openMatch?: (matchId: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {extras.map((key) => (
        <details key={key} className="rounded-2xl border border-line/12 p-4">
          <summary className="tap cursor-pointer">
            <span className="font-semibold">{extraLabels[key][0]}</span>
            <span className="mt-0.5 block text-sm text-line-dim">{extraLabels[key][1]}</span>
          </summary>
          <div className="mt-4">
            {key === "groups" ? (
              <SkillGroupsPanel session={session} />
            ) : key === "schedule" ? (
              <SchedulePanel session={session} />
            ) : (
              <PlayoffBracketPanel session={session} canManage={canEdit} openMatch={openMatch} />
            )}
          </div>
        </details>
      ))}
      {session.status === "published" && session.lifecycle_stage === "check_in_open" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/12 p-4">
          <div>
            <p className="font-semibold">Mark ready</p>
            <p className="mt-0.5 text-sm text-line-dim">
              Optional. Tells your co-hosts that everything is set.
            </p>
          </div>
          <LifecycleButton session={session} action="mark_ready" variant="secondary" />
        </div>
      )}
    </div>
  );
}

function StartSessionButton({
  session,
  variant = "primary",
  onStarted,
}: {
  session: SessionDetail;
  variant?: "primary" | "secondary";
  onStarted?: () => void;
}) {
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
        variant={variant}
        loading={control.isPending}
        disabled={!online}
        onClick={() => (checks.length > 0 ? setAsking(true) : start())}
      >
        <Play className="size-4" aria-hidden />
        Start session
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
    <section data-guide="start session" className="app-panel flex flex-col items-start gap-4 p-5 sm:p-6">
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
