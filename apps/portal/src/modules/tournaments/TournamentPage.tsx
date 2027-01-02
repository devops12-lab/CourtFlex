import { useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router";
import {
  ArrowRight,
  Ban,
  CalendarClock,
  CalendarDays,
  Check,
  ChevronLeft,
  Clock3,
  ListOrdered,
  MapPin,
  Megaphone,
  Play,
  SlidersHorizontal,
  Trophy,
  Users,
} from "lucide-react";
import type {
  TournamentDetail,
  TournamentEntry,
  TournamentMatchView,
  TournamentPlacement,
} from "@courtflex/api";
import {
  formatDateShort,
  formatMoney,
  formatTime,
  useDecideEntryPayment,
  useStartTournament,
  useTournament,
  bracketParts,
  defaultDivisionId,
  divisionView,
  formatHasPools,
  tournamentFeeLabel,
  tournamentFormatLabels,
  tournamentHasFee,
  tournamentKind,
  waitingFor,
} from "@courtflex/api";
import { Button, cn, ErrorState, Sheet, Skeleton, Tabs, useToast } from "@courtflex/ui";
import {
  announceCall,
  AvatarStack,
  CourtRequestNote,
  DecideTournamentCourts,
  EntryAvatars,
  EntryPlayersProvider,
  EventDiscussion,
  EventReportPanel,
  EventShareButton,
  LiveStatus,
  ReceiptImage,
  TournamentOrganizerActions,
  TournamentPaymentsPanel,
  TournamentUmpiresPanel,
  DivisionPicker,
  MatchCourtPicker,
  TournamentCourtRulesPanel,
  TournamentDivisionsPanel,
} from "@courtflex/features";
import { useClubContext } from "../../app/club-context";
import { PortalPage } from "../../shared/PageChrome";
import { MatchPanel } from "../matches/MatchPage";

const statusText = {
  registration: "Taking entries",
  in_progress: "Being played",
  completed: "Finished",
  cancelled: "Cancelled",
} as const;

const statusTone = {
  registration: "border-ball/30 bg-ball/10 text-accent",
  in_progress: "border-field/30 bg-field/10 text-success",
  completed: "border-line/15 bg-court-raised/35 text-line-dim",
  cancelled: "border-signal-red/30 bg-signal-red/10 text-signal-red",
} as const;

/** The club's timezone, e.g. "Manila", for the "When" hint. */
const zoneLabel = (timeZone: string) => timeZone.split("/").pop()?.replace(/_/g, " ") ?? timeZone;

/**
 * One tournament as the venue sees it: the entries, the draw, and the organizer's
 * controls. Every match opens the portal's own Live Scorer, so running a
 * tournament never leaves the staff portal.
 */
export function TournamentPage() {
  const { slug } = useParams();
  const q = useTournament(slug);

  if (q.isPending) return <TournamentSkeleton />;
  // A refresh that fails keeps the last scores on screen.
  if (!q.data) {
    return (
      <PortalPage>
        <BackLink />
        <div className="mt-4">
          <ErrorState
            message={q.error?.message ?? "This tournament couldn't be opened."}
            onRetry={() => q.refetch()}
          />
        </div>
      </PortalPage>
    );
  }
  // Keyed by status: starting the tournament switches to the new draw.
  return (
    <EntryPlayersProvider entries={q.data.entries}>
      <Tournament
        key={q.data.status}
        t={q.data}
        status={
          <LiveStatus
            updatedAt={q.data.updated_at ? Date.parse(q.data.updated_at) : q.dataUpdatedAt}
            failing={q.failureCount > 0 || q.isError}
            live={q.data.status === "in_progress"}
            onRefresh={() => void q.refetch()}
          />
        }
      />
    </EntryPlayersProvider>
  );
}

type View = "draw" | "matches" | "entries" | "report";

function Tournament({ t, status }: { t: TournamentDetail; status: ReactNode }) {
  const { club } = useClubContext();
  const [view, setView] = useState<View>(t.status === "registration" ? "entries" : "draw");
  const tz = club.timezone;
  const [divisionId, setDivisionId] = useState(() => defaultDivisionId(t));
  // The draw, tables and entries below show one division at a time.
  const shown = divisionView(t, divisionId);
  const hasDivisions = shown !== t;
  const knockout = shown.matches.filter((m) => m.stage === "knockout");
  const noun = hasDivisions ? "entries" : t.match_type === "doubles" ? "teams" : "players";
  const spots = Math.max(t.capacity - t.entries_count, 0);
  const full = t.capacity > 0 && t.entries_count >= t.capacity;
  const entriesHint = full
    ? `Full · ${noun}`
    : t.status === "registration"
      ? `${spots} spots left`
      : t.status === "in_progress"
        ? "Registration closed"
        : "Final field";

  return (
    <PortalPage>
      <BackLink />

      <section className="app-hero mt-3" aria-labelledby="tournament-name">
        <div className="relative z-10 p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  "inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-2xs font-bold",
                  statusTone[t.status],
                )}
              >
                {t.status === "in_progress" && (
                  <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-field" />
                )}
                {t.court_request?.status === "pending" ? "Waiting for approval" : statusText[t.status]}
              </span>
              <span className="inline-flex h-6 items-center rounded-full border border-line/15 bg-court-deep/30 px-2.5 text-2xs font-semibold text-line-dim">
                {tournamentKind(t)}
              </span>
            </div>
            {t.can_manage && <Organizer t={t} tz={tz} />}
          </div>

          <h1
            id="tournament-name"
            className="mt-4 max-w-3xl text-3xl leading-[1.04] font-extrabold tracking-[-0.04em] [overflow-wrap:anywhere] sm:text-4xl"
          >
            {t.name}
          </h1>
          <p className="mt-2 text-sm text-line/75">
            Hosted by <span className="font-semibold text-line">{t.host.name}</span> · {t.venue.city}
          </p>
          {t.description && (
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-line/75">{t.description}</p>
          )}

          <dl className="mt-6 grid grid-cols-2 gap-2 rounded-2xl border border-line/12 bg-court-deep/25 p-2 sm:grid-cols-4">
            <Fact
              icon={CalendarDays}
              label="When"
              value={formatDateShort(t.starts_at, tz)}
              hint={`${formatTime(t.starts_at, tz)} · ${zoneLabel(tz)} time`}
            />
            <Fact icon={MapPin} label="Where" value={t.venue.name} hint={t.venue.city} />
            <Fact
              icon={Users}
              label="Entries"
              value={`${t.entries_count} of ${t.capacity}`}
              hint={entriesHint}
              extra={
                <div
                  className="mt-2 h-1 overflow-hidden rounded-full bg-line/10"
                  role="progressbar"
                  aria-label={`${t.entries_count} of ${t.capacity} ${noun} entered`}
                  aria-valuemin={0}
                  aria-valuemax={t.capacity}
                  aria-valuenow={t.entries_count}
                >
                  <span
                    className={cn("block h-full rounded-full", full ? "bg-signal-amber" : "bg-field")}
                    style={{
                      width: `${t.capacity > 0 ? Math.min((t.entries_count / t.capacity) * 100, 100) : 0}%`,
                    }}
                  />
                </div>
              }
            />
            <Fact
              icon={Trophy}
              label="Entry"
              value={tournamentFeeLabel(t)}
              hint={tournamentHasFee(t) ? "Paid at the venue" : "No entry fee"}
            />
          </dl>
        </div>
      </section>

      {t.can_decide_courts ? (
        <div className="mt-4">
          <DecideTournamentCourts tournament={t} timeZone={tz} />
        </div>
      ) : (
        <CourtRequestNote
          request={t.court_request}
          venueName={t.venue.name}
          isHost={t.can_manage}
          noun="tournament"
          className="mt-4"
        />
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {status}
        {t.can_manage && <EventShareButton kind="tournament" eventId={t.id} />}
      </div>

      <EventDiscussion type="tournament" eventId={t.id} className="mt-4" />

      {t.can_handle_payments &&
        (tournamentHasFee(t) || t.entries.some((e) => e.payment_status !== "none")) && (
          <div className="mt-4">
            <TournamentPaymentsPanel tournamentId={t.id} />
          </div>
        )}

      {t.can_manage && (
        <div className="mt-4 flex flex-col gap-4">
          <TournamentUmpiresPanel
            tournamentId={t.id}
            ended={t.status === "completed" || t.status === "cancelled"}
          />
          <TournamentDivisionsPanel tournament={t} />
          <TournamentCourtRulesPanel tournament={t} />
        </div>
      )}

      {t.status === "cancelled" && (
        <div
          role="status"
          className="mt-4 flex items-start gap-3 rounded-2xl border border-signal-red/40 bg-signal-red/8 p-4 text-sm"
        >
          <Ban className="mt-0.5 size-4 shrink-0 text-signal-red" aria-hidden />
          <p>
            <strong>This tournament was cancelled.</strong>{" "}
            <span className="text-line-dim">{t.cancel_reason || "No reason was given."}</span>
          </p>
        </div>
      )}

      {hasDivisions && (
        <div className="mt-4">
          <DivisionPicker tournament={t} value={divisionId} onChange={setDivisionId} />
        </div>
      )}

      {shown.podium.length > 0 && <Podium podium={shown.podium} />}

      <div className="mt-5 grid items-start gap-5 sm:mt-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="min-w-0">
          <Tabs<View>
            label="Tournament"
            value={view}
            onChange={setView}
            items={[
              { value: "draw", label: "Draw", disabled: t.status === "registration" },
              {
                value: "matches",
                label: "Matches",
                count: shown.matches.length,
                disabled: shown.matches.length === 0,
              },
              { value: "entries", label: "Entries", count: shown.entries.length },
              ...(t.status === "completed" ? [{ value: "report" as const, label: "Report" }] : []),
            ]}
          >
            {(v) =>
              v === "entries" ? (
                <Entries t={shown} />
              ) : v === "matches" ? (
                <Matches t={shown} />
              ) : v === "report" ? (
                <EventReportPanel type="tournament" eventId={t.id} />
              ) : (
                <Draw t={shown} knockout={knockout} />
              )
            }
          </Tabs>
        </div>

        <aside className="flex min-w-0 flex-col gap-4" aria-label="Tournament details">
          <DetailsPanel t={shown} tz={tz} />
          <RegistrationPanel t={shown} tz={tz} noun={shown.match_type === "doubles" ? "teams" : "players"} />
        </aside>
      </div>
    </PortalPage>
  );
}

/** The staff-facing shortcuts shared by every tournament page. */
function BackLink() {
  return (
    <Link
      to=".."
      relative="path"
      className="tap inline-flex items-center gap-1 text-sm font-semibold text-line-dim transition-colors hover:text-line"
    >
      <ChevronLeft className="size-4" aria-hidden />
      Tournaments
    </Link>
  );
}

/** A key value inside the hero, with an optional micro-detail (progress, note). */
function Fact({
  icon: Icon,
  label,
  value,
  hint,
  extra,
}: {
  icon: typeof CalendarDays;
  label: string;
  value: string;
  hint?: string;
  extra?: ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-line/10 bg-court-surface/35 px-3 py-2.5">
      <dt className="flex items-center gap-1.5 text-2xs font-bold tracking-[0.14em] text-line-dim uppercase">
        <Icon className="size-3.5 shrink-0 text-success" aria-hidden />
        {label}
      </dt>
      <dd className="mt-1.5 line-clamp-2 text-sm leading-snug font-semibold [overflow-wrap:anywhere]">
        {value}
      </dd>
      {hint && <dd className="mt-0.5 truncate text-[0.7rem] text-line-dim">{hint}</dd>}
      {extra && <dd>{extra}</dd>}
    </div>
  );
}

/** Starting, editing, deleting and cancelling, for whoever runs this tournament. */
function Organizer({ t, tz }: { t: TournamentDetail; tz: string }) {
  const start = useStartTournament(t.id);
  const toast = useToast();
  const navigate = useNavigate();
  if (t.status === "completed" || t.status === "cancelled") return null;

  return (
    <div className="ml-auto flex shrink-0 flex-wrap items-center gap-2">
      {t.status === "registration" && (
        <Button
          variant="primary"
          loading={start.isPending}
          onClick={() =>
            start.mutate({}, { onSuccess: () => toast({ tone: "success", message: "The draw is made." }) })
          }
        >
          <Play className="size-4" aria-hidden />
          Start tournament
        </Button>
      )}
      <TournamentOrganizerActions
        tournament={t}
        timeZone={tz}
        onDeleted={() => navigate("..", { relative: "path" })}
      />
      {start.error && (
        <p role="alert" className="w-full text-sm text-signal-red">
          {start.error.message}
        </p>
      )}
    </div>
  );
}

/** The rules as set when the tournament was created. */
function DetailsPanel({ t, tz }: { t: TournamentDetail; tz: string }) {
  return (
    <section aria-labelledby="format-heading" className="app-panel overflow-hidden">
      <header className="flex items-center gap-3 border-b border-line/10 px-4 py-3.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-field/20 bg-field/8 text-success">
          <SlidersHorizontal className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="format-heading" className="text-base font-bold tracking-[-0.02em]">
            Format &amp; rules
          </h2>
          <p className="text-xs text-line-dim">
            {t.match_type === "doubles" ? "Doubles" : "Singles"} · {zoneLabel(tz)} time
          </p>
        </div>
      </header>
      <dl className="divide-y divide-line/8 px-4 text-sm">
        <DetailRow label="Draw">
          {tournamentFormatLabels[t.format]}
          {formatHasPools(t.format) && t.pools ? ` · ${t.pools} pools` : ""}
        </DetailRow>
        <DetailRow label="Games">
          To {t.game.target} · win by {t.game.win_by}
          {t.game.cap ? ` · cap ${t.game.cap}` : ""}
          {t.game.time_limit_minutes ? ` · ${t.game.time_limit_minutes} min` : ""}
        </DetailRow>
        <DetailRow label="Match">{t.game.best_of === 3 ? "Best of 3 games" : "Single game"}</DetailRow>
        <DetailRow label="Scoring">{t.game.scoring === "rally" ? "Rally" : "Side-out"}</DetailRow>
        <div className="py-3">
          <dt className="text-xs text-line-dim">Courts</dt>
          <dd className="mt-2 flex flex-wrap gap-1.5">
            {t.courts.length > 0 ? (
              t.courts.map((c) => (
                <span
                  key={c.id}
                  className="rounded-full border border-line/12 bg-court-deep/30 px-2.5 py-1 text-xs font-semibold text-line-dim"
                >
                  {c.name}
                </span>
              ))
            ) : (
              <span className="text-xs text-line-dim">None booked</span>
            )}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2.5">
      <dt className="shrink-0 text-xs text-line-dim">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-semibold">{children}</dd>
    </div>
  );
}

/** Deadline, fee and field size, side by side with the draw. */
function RegistrationPanel({ t, tz, noun }: { t: TournamentDetail; tz: string; noun: "teams" | "players" }) {
  return (
    <section aria-labelledby="registration-heading" className="app-panel overflow-hidden">
      <header className="flex items-center gap-3 border-b border-line/10 px-4 py-3.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-ball/25 bg-ball/10 text-accent">
          <CalendarClock className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 id="registration-heading" className="text-base font-bold tracking-[-0.02em]">
            Registration
          </h2>
          <p className="text-xs text-line-dim">{t.status === "registration" ? "Open now" : "Closed"}</p>
        </div>
      </header>
      <dl className="divide-y divide-line/8 px-4 text-sm">
        <DetailRow label="Closes">
          {formatDateShort(t.registration_closes_at, tz)} · {formatTime(t.registration_closes_at, tz)}
        </DetailRow>
        <DetailRow label="Entry">
          {Number(t.entry_fee) > 0
            ? `${formatMoney(t.entry_fee)} per ${t.match_type === "doubles" ? "team" : "player"}`
            : "Free"}
        </DetailRow>
        <DetailRow label="Field">
          {t.capacity} {noun}
        </DetailRow>
      </dl>
    </section>
  );
}

function Entries({ t }: { t: TournamentDetail }) {
  const noun = t.match_type === "doubles" ? "teams" : "players";
  const sorted = [...t.entries].sort((a, b) => (a.seed ?? 99) - (b.seed ?? 99));
  const decide = useDecideEntryPayment(t.id);
  const toast = useToast();
  const [receipt, setReceipt] = useState<TournamentEntry | null>(null);

  const decidePayment = (entry: TournamentEntry, decision: "confirm" | "reject") =>
    decide.mutate(
      { participantId: entry.id, decision },
      {
        onSuccess: () =>
          toast({
            tone: "success",
            message:
              decision === "confirm"
                ? `${entry.name}'s payment is confirmed.`
                : `${entry.name}'s payment was turned down.`,
          }),
        onError: (error) => toast({ tone: "error", message: error.message }),
      },
    );

  if (sorted.length === 0) {
    return (
      <div className="app-panel flex flex-col items-start gap-3 p-5">
        <span className="grid size-11 place-items-center rounded-full border border-ball/25 bg-ball/10 text-accent">
          <Users className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-lg font-bold tracking-[-0.02em] sm:text-xl">The field is still open</h2>
          <p className="mt-1 max-w-prose text-sm leading-relaxed text-line-dim">
            No {noun} have registered yet. Players enter from this tournament's page in the player app, and
            the draw is made when you start the tournament.
          </p>
        </div>
      </div>
    );
  }

  const full = t.entries_count >= t.capacity;

  return (
    <div className="flex flex-col gap-3">
      <div className="app-card flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold">
            {sorted.length} of {t.capacity} {noun} entered
          </p>
          <p className="mt-0.5 text-xs text-line-dim">
            {full
              ? "The field is full."
              : t.status === "registration"
                ? `${t.capacity - t.entries_count} spots left.`
                : "Registration is closed."}{" "}
            Seeded by combined rating.
          </p>
        </div>
        <div className="w-full sm:ml-auto sm:w-52">
          <div
            className="h-1.5 overflow-hidden rounded-full bg-line/10"
            role="progressbar"
            aria-label={`${sorted.length} of ${t.capacity} ${noun} entered`}
            aria-valuemin={0}
            aria-valuemax={t.capacity}
            aria-valuenow={sorted.length}
          >
            <span
              className={cn("block h-full rounded-full", full ? "bg-signal-amber" : "bg-field")}
              style={{
                width: `${t.capacity > 0 ? Math.min((sorted.length / t.capacity) * 100, 100) : 0}%`,
              }}
            />
          </div>
        </div>
      </div>

      <ul className="grid gap-2.5 sm:grid-cols-2">
        {sorted.map((e, i) => (
          <EntryCard
            key={e.id}
            entry={e}
            position={i + 1}
            pending={decide.isPending}
            canAnswer={t.can_handle_payments ?? t.can_manage}
            onDecide={(decision) => decidePayment(e, decision)}
            onViewReceipt={() => setReceipt(e)}
          />
        ))}
      </ul>
      <EntryReceiptSheet entry={receipt} fee={t.entry_fee} onClose={() => setReceipt(null)} />
    </div>
  );
}

function EntryCard({
  entry,
  position,
  pending,
  canAnswer,
  onDecide,
  onViewReceipt,
}: {
  entry: TournamentEntry;
  position: number;
  pending: boolean;
  /** Scorers run matches but don't handle money. */
  canAnswer: boolean;
  onDecide: (decision: "confirm" | "reject") => void;
  onViewReceipt: () => void;
}) {
  const seed = entry.seed ?? position;
  const awaitingPayment = entry.payment_status === "pending" && canAnswer;
  return (
    <li className="app-card flex min-w-0 flex-wrap items-center gap-3 p-3.5">
      <span
        className={cn(
          "grid size-8 shrink-0 place-items-center rounded-lg border text-sm font-bold font-condensed tabular-nums",
          seed <= 4
            ? "border-ball/30 bg-ball/10 text-accent"
            : "border-line/12 bg-court-deep/40 text-line-dim",
        )}
        title={`Seed ${seed}`}
      >
        {seed}
      </span>
      <AvatarStack players={entry.players} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{entry.name}</span>
        {entry.players.length > 1 && (
          <span className="mt-0.5 block truncate text-xs text-line-dim">
            {entry.players.map((p) => p.name).join(" · ")}
          </span>
        )}
      </span>
      {awaitingPayment ? (
        <span className="flex w-full flex-wrap items-center gap-2 border-t border-line/10 pt-2.5 sm:w-auto sm:border-0 sm:pt-0">
          <span className="text-xs font-semibold text-signal-amber">
            Payment pending
            {entry.payment_reference ? (
              <span className="ml-1 font-normal font-condensed text-line-dim">
                {entry.payment_method === "maya" ? "Maya" : "GCash"} · {entry.payment_reference}
              </span>
            ) : null}
          </span>
          {entry.receipt_url && (
            <Button size="sm" variant="ghost" onClick={onViewReceipt}>
              View receipt
            </Button>
          )}
          <Button size="sm" variant="primary" loading={pending} onClick={() => onDecide("confirm")}>
            Confirm
          </Button>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => onDecide("reject")}>
            Reject
          </Button>
        </span>
      ) : (
        <span className="shrink-0 text-right">
          <span className="block text-sm leading-none font-semibold font-condensed tabular-nums">
            {entry.rating}
          </span>
          <span className="mt-0.5 block text-2xs font-semibold tracking-[0.08em] text-line-dim uppercase">
            Rating
          </span>
        </span>
      )}
    </li>
  );
}

function EntryReceiptSheet({
  entry,
  fee,
  onClose,
}: {
  entry: TournamentEntry | null;
  fee: string;
  onClose: () => void;
}) {
  return (
    <Sheet
      open={!!entry}
      onClose={onClose}
      title="Entry fee receipt"
      description={
        entry ? `${entry.name} · ${entry.payment_method === "maya" ? "Maya" : "GCash"}` : undefined
      }
    >
      {entry && (
        <div className="flex flex-col gap-4">
          {entry.receipt_url ? (
            <ReceiptImage key={entry.receipt_url} url={entry.receipt_url} name={entry.name} />
          ) : (
            <p className="rounded-2xl border border-line/15 bg-court-deep/40 p-4 text-sm text-line-dim">
              No screenshot was attached to this entry.
            </p>
          )}
          <dl className="divide-y divide-line/10 rounded-2xl border border-line/15 bg-court-deep/40 px-4 text-sm">
            <div className="flex items-baseline justify-between gap-3 py-3">
              <dt className="text-line-dim">Reference</dt>
              <dd className="font-semibold font-condensed tabular-nums">
                {entry.payment_reference ?? "None"}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 py-3">
              <dt className="text-line-dim">Entry fee</dt>
              <dd className="font-semibold font-condensed tabular-nums">{formatMoney(fee)}</dd>
            </div>
          </dl>
          <p className="text-xs leading-relaxed text-line-dim">
            Check the amount and reference, then confirm the payment. Rejecting withdraws the entry.
          </p>
        </div>
      )}
    </Sheet>
  );
}

function Draw({ t, knockout }: { t: TournamentDetail; knockout: TournamentMatchView[] }) {
  if (t.status === "cancelled") {
    return (
      <div className="app-panel flex items-start gap-3 p-5 text-sm text-line-dim">
        <Ban className="mt-0.5 size-4 shrink-0 text-signal-red" aria-hidden />
        The draw was called off.
      </div>
    );
  }

  const nothingYet = t.standings.length === 0 && knockout.length === 0;

  return (
    <div className="flex flex-col gap-4">
      {!nothingYet && (
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-line/10 bg-court-surface/40 px-4 py-2.5 text-xs text-line-dim">
          <li className="inline-flex items-center gap-1.5">
            <Check className="size-3.5 text-success" aria-hidden /> Winner
          </li>
          <li className="inline-flex items-center gap-1.5">
            <span aria-hidden className="size-1.5 rounded-full bg-signal-red" /> Live
          </li>
          <li className="inline-flex items-center gap-1.5">
            <Clock3 className="size-3.5" aria-hidden /> Awaiting result
          </li>
        </ul>
      )}
      {t.standings.map((s) => (
        <Group key={s.pool ?? "rr"} t={t} pool={s.pool} />
      ))}
      {formatHasPools(t.format) && knockout.length === 0 && t.status === "in_progress" && (
        <p className="rounded-2xl border border-dashed border-line/15 p-4 text-sm text-line-dim">
          The knockout starts when every pool match is done: the top two of each pool go through.
        </p>
      )}{" "}
      {knockout.length > 0 &&
        bracketParts(knockout, "Knockout").map((part) => (
          <Bracket key={part.key} t={t} id={part.key} title={part.title} list={part.matches} />
        ))}
      {nothingYet && (
        <div className="app-panel flex flex-col items-start gap-3 p-5">
          <span className="grid size-11 place-items-center rounded-full border border-field/25 bg-field/10 text-success">
            <Trophy className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-lg font-bold tracking-[-0.02em] sm:text-xl">The draw is not out yet</h2>
            <p className="mt-1 max-w-prose text-sm leading-relaxed text-line-dim">
              {t.status === "registration"
                ? "Entries close first. Start the tournament to seed the draw."
                : "Matches appear here as soon as the draw is made."}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

/** A round-robin table and its matches (one per pool in pool play). */
function Group({ t, pool }: { t: TournamentDetail; pool: string | null }) {
  const table = t.standings.find((s) => s.pool === pool);
  const list = t.matches.filter((m) => m.pool === pool && m.stage !== "knockout");
  const advance = formatHasPools(t.format) ? 2 : 1;
  if (!table) return null;
  const played = list.filter((m) => m.winner_entry_id).length;

  return (
    <section aria-labelledby={`group-${pool ?? "rr"}`} className="app-panel overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line/10 px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-ball/25 bg-ball/10 text-accent">
            <ListOrdered className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id={`group-${pool ?? "rr"}`} className="text-base font-bold tracking-[-0.02em]">
              {pool ? `Pool ${pool}` : "Standings"}
            </h2>
            <p className="text-xs text-line-dim">
              {list.length} matches · {played} played
            </p>
          </div>
        </div>
        {formatHasPools(t.format) && <span className="text-xs text-line-dim">Top {advance} advance</span>}
      </header>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">{pool ? `Pool ${pool} standings` : "Standings"}</caption>
          <thead>
            <tr className="border-b border-line/10 bg-court-deep/20 text-left text-2xs font-bold tracking-[0.1em] text-line-dim uppercase">
              <th scope="col" className="w-9 py-2 pl-4">
                #
              </th>
              <th scope="col" className="py-2">
                {t.match_type === "doubles" ? "Team" : "Player"}
              </th>
              <th scope="col" className="w-10 py-2 text-right">
                P
              </th>
              <th scope="col" className="w-9 py-2 text-right">
                W
              </th>
              <th scope="col" className="w-9 py-2 text-right">
                L
              </th>
              <th scope="col" className="hidden py-2 pr-4 text-right md:table-cell">
                PF–PA
              </th>
              <th scope="col" className="w-14 py-2 pr-4 text-right">
                +/−
              </th>
            </tr>
          </thead>
          <tbody>
            {table.rows.map((r, i) => {
              const advancing = i < advance;
              return (
                <tr
                  key={r.id}
                  className={cn("border-b border-line/8 last:border-0", advancing && "bg-field/6")}
                >
                  <td className="py-2.5 pl-4">
                    <span
                      className={cn(
                        "grid size-6 place-items-center rounded-md text-xs font-bold font-condensed tabular-nums",
                        i === 0
                          ? "bg-ball/20 text-accent"
                          : advancing
                            ? "bg-field/15 text-success"
                            : "bg-court-deep/40 text-line-dim",
                      )}
                    >
                      {i + 1}
                    </span>
                  </td>
                  <td className="max-w-0 py-2.5 pr-2 font-semibold">
                    <span className="flex min-w-0 items-center gap-2">
                      <EntryAvatars entry={r.entry} />
                      <span className="truncate">{r.entry.name}</span>
                      {r.entry.seed && (
                        <span className="text-xs font-normal text-line-dim">({r.entry.seed})</span>
                      )}
                    </span>
                  </td>
                  <td className="py-2.5 text-right font-condensed tabular-nums">{r.played}</td>
                  <td className="py-2.5 text-right font-semibold font-condensed tabular-nums">{r.wins}</td>
                  <td className="py-2.5 text-right font-condensed text-line-dim tabular-nums">{r.losses}</td>
                  <td className="hidden py-2.5 pr-4 text-right text-line-dim tabular-nums md:table-cell">
                    {r.points_for}–{r.points_against}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-condensed tabular-nums">
                    {r.diff > 0 ? `+${r.diff}` : r.diff}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Every match in one place, apart from the draw, without leaving the tournament. */
function Matches({ t }: { t: TournamentDetail }) {
  if (t.matches.length === 0) {
    return (
      <div className="app-panel flex flex-col items-start gap-3 p-5">
        <span className="grid size-11 place-items-center rounded-full border border-field/25 bg-field/10 text-success">
          <ListOrdered className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-lg font-bold tracking-[-0.02em] sm:text-xl">No matches yet</h2>
          <p className="mt-1 max-w-prose text-sm leading-relaxed text-line-dim">
            Matches appear here when the draw is made. They stay on this page for scoring and results.
          </p>
        </div>
      </div>
    );
  }

  const groups = new Map<string, TournamentMatchView[]>();

  for (const match of t.matches) {
    const key = `${match.stage}:${match.bracket_side ?? ""}:${match.pool ?? ""}:${match.round}`;
    groups.set(key, [...(groups.get(key) ?? []), match]);
  }

  return (
    <div className="flex flex-col gap-4">
      {[...groups.values()].map((list) => {
        const first = list[0]!;
        const played = list.filter((m) => m.winner_entry_id).length;
        const title =
          first.stage === "knockout"
            ? first.round_name
            : first.pool
              ? `Pool ${first.pool} · Round ${first.round}`
              : `Round ${first.round}`;

        return (
          <section
            key={`${first.stage}-${first.bracket_side ?? ""}-${first.pool ?? ""}-${first.round}`}
            className="app-panel overflow-hidden"
          >
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line/10 px-4 py-3.5 sm:px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-field/20 bg-field/8 text-success">
                  <ListOrdered className="size-4" aria-hidden />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-base font-bold tracking-[-0.02em]">{title}</h2>
                  <p className="text-xs text-line-dim">
                    {list.length} {list.length === 1 ? "match" : "matches"} · {played} played
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-line-dim">
                {played === list.length ? "Complete" : `${list.length - played} remaining`}
              </span>
            </header>
            <ul className="grid gap-2 p-4 sm:p-5 md:grid-cols-2">
              {list.map((m) => (
                <li key={m.id} className="min-w-0">
                  <MatchBox t={t} m={m} awaiting="Awaiting opponent" />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** Finished tournaments: champion and the three runner-up places. */
function Podium({ podium }: { podium: TournamentPlacement[] }) {
  return (
    <section aria-label="Final standings" className="app-panel mt-4 overflow-hidden border-ball/25">
      <header className="flex items-center gap-3 border-b border-ball/15 bg-ball/5 px-4 py-3.5 sm:px-5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-ball/30 bg-ball/10 text-accent">
          <Trophy className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-bold tracking-[-0.02em]">Final standings</h2>
          <p className="text-xs text-line-dim">Champion and runner-up places</p>
        </div>
        <span className="ml-auto shrink-0 rounded-full border border-ball/20 bg-ball/10 px-2.5 py-1 text-2xs font-bold text-accent">
          Top {podium.length}
        </span>
      </header>
      <ol className="grid gap-2 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-4">
        {podium.map((place) => (
          <li
            key={place.entry.id}
            className={cn(
              "flex min-w-0 items-center gap-3 rounded-xl border p-3",
              place.position === 1 ? "border-ball/35 bg-ball/10" : "border-line/10 bg-court-deep/25",
            )}
          >
            <span
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-xl border text-sm font-bold font-condensed tabular-nums",
                place.position === 1
                  ? "border-ball/40 bg-ball text-ball-ink"
                  : place.position === 2
                    ? "border-field/30 bg-field/10 text-success"
                    : "border-line/15 bg-court-raised/35 text-line-dim",
              )}
            >
              {place.position === 1 ? <Trophy className="size-5" aria-hidden /> : place.position}
            </span>
            <div className="min-w-0">
              <p
                className={cn(
                  "text-2xs font-bold tracking-[0.1em] uppercase",
                  place.position === 1 ? "text-accent" : "text-line-dim",
                )}
              >
                {place.label}
              </p>
              <p className="mt-0.5 flex min-w-0 items-center gap-2 font-semibold">
                <EntryAvatars entry={place.entry} />
                <span className="truncate">{place.entry.name}</span>
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Bracket({
  t,
  id,
  title,
  list,
}: {
  t: TournamentDetail;
  id: string;
  title: string;
  list: TournamentMatchView[];
}) {
  const rounds = [...new Set(list.map((m) => m.round))].sort((a, b) => a - b);
  const played = list.filter((m) => m.winner_entry_id).length;
  const finalRound = rounds.at(-1);

  return (
    <section aria-labelledby={`bracket-${id}`} className="app-panel overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line/10 px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg border border-ball/25 bg-ball/10 text-accent">
            <Trophy className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id={`bracket-${id}`} className="text-base font-bold tracking-[-0.02em]">
              {title}
            </h2>
            <p className="text-xs text-line-dim">
              {rounds.length} {rounds.length === 1 ? "round" : "rounds"} · {played} of {list.length} matches
              played
            </p>
          </div>
        </div>
        <span className="text-2xs text-line-dim">Tap a match for details</span>
      </header>

      {/* Phones stack the rounds, one full-width column after another: a sideways
          strip would slice the next round off at the edge of the screen. The
          bracket only scrolls horizontally once two columns fit side by side. */}
      <div className="p-4 sm:overflow-x-auto sm:p-5">
        <ol className="flex flex-col gap-5 sm:flex-row sm:gap-4">
          {rounds.map((r) => {
            const inRound = list.filter((m) => m.round === r);
            const done = inRound.filter((m) => m.winner_entry_id).length;
            const isFinal = r === finalRound && id !== "winners" && id !== "losers";
            return (
              <li key={r} className="flex min-w-0 flex-col sm:w-60 sm:shrink-0">
                <div className="mb-2 flex items-center gap-2">
                  <span
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full border text-2xs font-bold font-condensed tabular-nums",
                      isFinal
                        ? "border-ball/35 bg-ball/12 text-accent"
                        : "border-line/15 bg-court-deep/40 text-line-dim",
                    )}
                    aria-hidden
                  >
                    {r}
                  </span>
                  <h3 className="min-w-0 truncate text-2xs font-bold tracking-[0.12em] text-line-dim uppercase">
                    {inRound[0]!.round_name}
                  </h3>
                  <span className="ml-auto shrink-0 text-2xs font-condensed text-line-dim tabular-nums">
                    {done}/{inRound.length}
                  </span>
                </div>
                <ul className="grid gap-2 sm:flex sm:flex-1 sm:flex-col sm:justify-around">
                  {inRound.map((m) => (
                    <li key={m.id}>
                      <MatchBox t={t} m={m} awaiting={waitingFor(t.matches, m, 0)} final={isFinal} />
                    </li>
                  ))}
                </ul>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/** A draw slot. Once it has a match, it opens the portal's Live Scorer for it. */
function MatchBox({
  t,
  m,
  awaiting,
  final,
}: {
  t: TournamentDetail;
  m: TournamentMatchView;
  awaiting: string;
  final?: boolean;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [scoring, setScoring] = useState(false);
  const games = m.match?.score ? m.match.score.split(", ") : [];
  const live = m.match?.status === "in_progress";
  const empty = !m.entries[0] && !m.entries[1];
  const matchStatus = m.match?.status.replaceAll("_", " ") ?? null;

  const side = (i: 0 | 1) => {
    const e = m.entries[i];
    const won = !!e && m.winner_entry_id === e.id;
    if (!e) {
      return (
        <div
          className={cn(
            "flex items-center gap-2 px-3 py-2.5 text-xs text-line-dim italic",
            i === 1 && "border-t border-line/8",
          )}
        >
          <Clock3 className="size-3.5 shrink-0" aria-hidden />
          <span className="min-w-0 truncate">{m.bye ? "Bye" : waitingFor(t.matches, m, i)}</span>
        </div>
      );
    }
    return (
      <div
        className={cn(
          "flex items-center gap-2.5 px-3 py-2.5",
          i === 1 && "border-t border-line/8",
          won && "bg-field/8",
        )}
      >
        {e.seed ? (
          <span className="grid size-5 shrink-0 place-items-center rounded bg-court-deep/50 text-2xs font-bold font-condensed text-line-dim tabular-nums">
            {e.seed}
          </span>
        ) : (
          <span className="size-5 shrink-0" aria-hidden />
        )}
        <EntryAvatars entry={e} />
        <span
          className={cn("min-w-0 flex-1 truncate text-sm", won ? "font-semibold text-line" : "text-line/85")}
        >
          {e.name}
        </span>
        {games.length > 0 && (
          <span className="flex shrink-0 items-center gap-1 font-condensed tabular-nums">
            {games.map((g, k) => (
              <span
                key={k}
                className={cn(
                  "min-w-4 rounded bg-court-deep/45 px-1 py-0.5 text-center text-2xs",
                  won ? "text-line" : "text-line-dim",
                )}
              >
                {g.split("-")[i]}
              </span>
            ))}
          </span>
        )}
        {won && <Check className="hidden size-3.5 shrink-0 text-success sm:block" aria-hidden />}
      </div>
    );
  };

  const body = (
    <>
      {side(0)}
      {side(1)}
      {m.match && (m.match.status === "scheduled" || live) && (
        <div
          className={cn(
            "flex items-center justify-between gap-2 border-t border-line/10 px-3 py-1.5 text-2xs",
            live ? "bg-signal-red/5 text-signal-red" : "text-line-dim",
          )}
        >
          <span className="inline-flex items-center gap-1.5 font-semibold">
            {live ? (
              <>
                <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-signal-red" />
                Live now
              </>
            ) : (
              "Up next"
            )}
          </span>
          {m.match.court && (
            <span className="inline-flex min-w-0 items-center gap-1">
              <MapPin className="size-3 shrink-0" aria-hidden />
              <span className="truncate">{m.match.court}</span>
            </span>
          )}
        </div>
      )}
    </>
  );

  const cls = cn(
    "block overflow-hidden rounded-xl border bg-court-surface",
    live
      ? "border-signal-red/50 shadow-[0_0_0_1px_rgb(237_66_76/0.18)]"
      : final
        ? "border-ball/25"
        : "border-line/12",
    m.match && "transition-colors hover:border-line-dim",
  );

  if (empty) {
    return (
      <div className="flex h-[3.25rem] items-center justify-center gap-2 rounded-xl border border-dashed border-line/15 bg-court-deep/10 px-3 text-center text-xs text-line-dim">
        <Clock3 className="size-3.5 shrink-0" aria-hidden />
        <span className="truncate">{awaiting}</span>
      </div>
    );
  }

  if (!m.match) return <div className={cls}>{body}</div>;

  const show = () => setOpen(true);

  const callPlayers = () => {
    const teamA = m.entries[0]?.name ? [m.entries[0].name] : [];
    const teamB = m.entries[1]?.name ? [m.entries[1].name] : [];
    const courtLabel = m.match?.court ?? "the court";
    announceCall(courtLabel, teamA, teamB);
    toast({
      tone: "info",
      message: `Calling ${[...teamA, ...teamB].join(" vs ")}${m.match?.court ? ` to ${m.match.court}` : ""}.`,
    });
  };

  return (
    <>
      <div
        role="button"
        tabIndex={0}
        onClick={show}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            show();
          }
        }}
        className={cn(cls, "w-full cursor-pointer text-left")}
        aria-label={`${m.round_name}: ${m.entries
          .map((e) => e?.name ?? "awaiting")
          .join(" vs ")}. Open match details.`}
      >
        {body}
      </div>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={`${m.round_name} · Match ${m.slot}`}
        description={matchStatus ? `Status: ${matchStatus}` : awaiting}
        footer={
          <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row sm:items-center sm:justify-end">
            {m.match.status !== "completed" && m.entries[0] && m.entries[1] && (
              <Button variant="secondary" className="w-full sm:w-auto" onClick={callPlayers}>
                <Megaphone className="size-4" aria-hidden />
                Call players
              </Button>
            )}
            <Button
              variant="primary"
              className="w-full sm:w-auto"
              onClick={() => {
                setOpen(false);
                setScoring(true);
              }}
            >
              {m.match.status === "completed" ? "View match" : "Open scorer"}
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-4">
          <ul className="overflow-hidden rounded-xl border border-line/12 bg-court-surface">
            {m.entries.map((entry, i) => (
              <li
                key={entry?.id ?? i}
                className={cn(
                  "flex items-center gap-2.5 px-3 py-2.5 text-sm",
                  i === 1 && "border-t border-line/8",
                  entry && m.winner_entry_id === entry.id && "bg-field/8",
                )}
              >
                {entry ? (
                  <>
                    {entry.seed ? (
                      <span className="grid size-5 shrink-0 place-items-center rounded bg-court-deep/50 text-2xs font-bold font-condensed text-line-dim tabular-nums">
                        {entry.seed}
                      </span>
                    ) : (
                      <span className="size-5 shrink-0" aria-hidden />
                    )}
                    <EntryAvatars entry={entry} />
                    <span
                      className={cn(
                        "min-w-0 flex-1 truncate",
                        m.winner_entry_id === entry.id ? "font-semibold" : "text-line/85",
                      )}
                    >
                      {entry.name}
                    </span>
                    {m.winner_entry_id === entry.id && (
                      <Check className="size-3.5 shrink-0 text-success" aria-hidden />
                    )}
                  </>
                ) : (
                  <span className="text-xs text-line-dim italic">
                    {m.bye ? "Bye" : waitingFor(t.matches, m, i === 0 ? 0 : 1)}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <dl className="divide-y divide-line/8 rounded-xl border border-line/12 bg-court-deep/20 px-3 text-sm">
            <DetailRow label="Score">{m.match.score || "Not played yet"}</DetailRow>
            <DetailRow label="Court">{m.match.court ?? "Not assigned"}</DetailRow>
            <DetailRow label="Status">
              <span className="capitalize">{matchStatus}</span>
            </DetailRow>
          </dl>
          <MatchCourtPicker key={m.match.court_id ?? ""} tournament={t} match={m} />
        </div>
      </Sheet>

      <Sheet
        open={scoring}
        onClose={() => {
          setScoring(false);
          void queryClient.invalidateQueries({ queryKey: ["tournaments"] });
        }}
        title={`${m.round_name} · Match ${m.slot}`}
        description="Score this tournament match without leaving the tournament."
        wide
      >
        <MatchPanel matchId={m.match.id} embedded />
      </Sheet>
    </>
  );
}

function TournamentSkeleton() {
  return (
    <PortalPage>
      <Skeleton className="h-5 w-28 rounded-full" />
      <Skeleton className="mt-3 h-64 rounded-2xl sm:h-72" />
      <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
        <div>
          <Skeleton className="h-12 w-64 rounded-full" />
          <Skeleton className="mt-5 h-80 rounded-2xl" />
        </div>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-52 rounded-2xl" />
          <Skeleton className="h-44 rounded-2xl" />
        </div>
      </div>
    </PortalPage>
  );
}
