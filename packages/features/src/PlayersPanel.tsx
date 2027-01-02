import { useCanCheckInOffline } from "./offline/useRunsSessionOffline";
import { canCheckIn, LifecycleButton } from "./SessionLifecycle";
import { useMemo, useState } from "react";
import { Check, Plus, Search, UserPlus, Wallet } from "lucide-react";
import { PlayerAvatar } from "./avatar/PlayerAvatar";
import type {
  ParticipantAction,
  ParticipantStatus,
  RegistrationStep,
  SessionDetail,
  SessionParticipant,
} from "@courtflex/api";
import {
  ApiError,
  formatDateShort,
  formatTime,
  newPaymentKey,
  useAddParticipant,
  useCheckInAll,
  useParticipantAction,
  usePlayerDirectory,
  useRecordSessionFee,
  useRefundSessionFee,
  useRegistrationStep,
} from "@courtflex/api";
import {
  Button,
  cn,
  EmptyState,
  Field,
  Input,
  Sheet,
  Tabs,
  Textarea,
  useOnline,
  useToast,
  ConfirmSheet,
} from "@courtflex/ui";
import { FeeForm } from "./FeeForm";
import { PlayerGroupSheet } from "./PlayerGroupSheet";
import { payMethodLabel, pesos, skillLabels } from "./labels";
import {
  AddGuestSheet,
  DeclineSheet,
  PaymentAnswerSheet,
  PlayerDetailsSheet,
  ReplaceSheet,
} from "./PlayerSheets";
import { ReceiptImage } from "./ReceiptImage";
import { SessionPaymentsSheet } from "./SessionPaymentsSheet";

type Tab = "requests" | "confirmed" | "waitlist" | "here" | "no_show" | "out";

const tabOf: Record<ParticipantStatus, Tab> = {
  requested: "requests",
  registered: "confirmed",
  waitlisted: "waitlist",
  checked_in: "here",
  completed: "here",
  no_show: "no_show",
  cancelled: "out",
  declined: "out",
};

const emptyText: Record<Tab, { title: string; body?: string }> = {
  requests: { title: "No requests waiting", body: "Players who ask to join show up here for your answer." },
  confirmed: { title: "No one left to check in" },
  waitlist: { title: "No one is waiting" },
  here: { title: "No one has checked in yet" },
  no_show: { title: "No no-shows" },
  out: { title: "No one has cancelled" },
};

const queueLabels = { waiting: "In line", playing: "On court", resting: "Sitting out" } as const;

type Dialog =
  | {
      kind: "pay" | "refund" | "receipt" | "group" | "details" | "decline" | "replace" | "remove";
      id: string;
    }
  | { kind: "answer"; id: string; decision: "confirm" | "reject" }
  | { kind: "add" | "guest" | "payments" };

/**
 * The host's list for a session: answer requests, check players in as they arrive, take fees,
 * run the waitlist and handle no-shows. Big tap targets for a phone or tablet at the gate.
 */
export function PlayersPanel({ session, canRefund }: { session: SessionDetail; canRefund: boolean }) {
  const action = useParticipantAction(session.id);
  const step = useRegistrationStep(session.id);
  const checkInAll = useCheckInAll(session.id);
  const toast = useToast();
  const online = useOnline();
  // Check-in also works offline: on the device running the session, and at the desk.
  const checkInOffline = useCanCheckInOffline(session.id);
  const [tab, setTab] = useState<Tab>("confirmed");
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const skillGroups = session.skill_groups?.groups ?? [];
  // Older payloads don't say, and then the server decides.
  const handlesMoney = session.can_handle_payments !== false;
  const open = session.status === "published" || session.status === "live";
  const checksIn = canCheckIn(session);

  const byTab = useMemo(() => {
    const lists: Record<Tab, SessionParticipant[]> = {
      requests: [],
      confirmed: [],
      waitlist: [],
      here: [],
      no_show: [],
      out: [],
    };
    for (const p of session.participants) lists[tabOf[p.status]].push(p);
    return lists;
  }, [session.participants]);

  const visible = byTab[tab]
    .filter((p) => !query || p.player.name.toLowerCase().includes(query.toLowerCase()))
    .sort(
      (a, b) =>
        (a.waitlist_position ?? 0) - (b.waitlist_position ?? 0) ||
        (tab === "requests" ? (a.requested_at ?? "").localeCompare(b.requested_at ?? "") : 0) ||
        a.player.name.localeCompare(b.player.name),
    );

  // Read from the session each time, so an open sheet follows changes made elsewhere.
  const chosen =
    dialog && "id" in dialog ? (session.participants.find((p) => p.id === dialog.id) ?? null) : null;
  const close = () => setDialog(null);
  const shown = (kind: Dialog["kind"]) => (dialog?.kind === kind ? chosen : null);

  const say = (message: string) => ({
    onSuccess: () => toast({ tone: "success", message }),
    onError: (e: Error) => toast({ tone: "error", message: e.message }),
  });
  const run = (p: SessionParticipant, act: ParticipantAction, done: string) =>
    action.mutate({ participantId: p.id, action: act }, say(done));
  const move = (p: SessionParticipant, change: RegistrationStep, done: string) =>
    step.mutate({ participantId: p.id, ...change }, say(done));
  const busy = action.isPending || checkInAll.isPending || step.isPending;
  const waiting = (p: SessionParticipant, name: string) =>
    (step.isPending && step.variables?.participantId === p.id && step.variables.step === name) ||
    (action.isPending && action.variables?.participantId === p.id && action.variables.action === name);

  const owes = (p: SessionParticipant) =>
    handlesMoney && p.fee_status === "unpaid" && tabOf[p.status] !== "waitlist" && isIn(p);

  return (
    <div className="flex flex-col gap-4">
      <div data-guide="player tools" className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-0 flex-1 basis-52">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
            aria-hidden
          />
          <Input
            aria-label="Find a player"
            placeholder="Find a player"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-9"
          />
        </div>
        {open && checksIn && tab === "confirmed" && byTab.confirmed.length > 0 && (
          <Button
            variant="primary"
            loading={checkInAll.isPending}
            onClick={() => {
              const count = byTab.confirmed.length;
              checkInAll.mutate(
                undefined,
                say(`${count} player${count === 1 ? "" : "s"} checked in and added to the line.`),
              );
            }}
            disabled={!online || busy}
          >
            <Check className="size-4" aria-hidden />
            Check in all ({byTab.confirmed.length})
          </Button>
        )}
        {open && (
          <>
            <Button onClick={() => setDialog({ kind: "add" })} disabled={!online}>
              <Plus className="size-4" aria-hidden />
              Add player
            </Button>
            <Button onClick={() => setDialog({ kind: "guest" })} disabled={!online}>
              <UserPlus className="size-4" aria-hidden />
              Add guest
            </Button>
          </>
        )}
        {handlesMoney && session.join_rules && (
          <Button variant="ghost" onClick={() => setDialog({ kind: "payments" })} disabled={!online}>
            <Wallet className="size-4" aria-hidden />
            Payments
          </Button>
        )}
      </div>

      {open && !checksIn && byTab.confirmed.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line/12 p-3.5 text-sm">
          <p className="min-w-0 flex-1 basis-56 text-line-dim">
            Open check-in when players start to arrive. Then you can check them in here.
          </p>
          <LifecycleButton session={session} action="open_check_in" variant="secondary" />
        </div>
      )}

      <Tabs
        label="Players"
        value={tab}
        onChange={setTab}
        items={[
          { value: "requests", label: "Requests", count: byTab.requests.length },
          { value: "confirmed", label: "Confirmed", count: byTab.confirmed.length },
          { value: "waitlist", label: "Waitlist", count: byTab.waitlist.length },
          { value: "here", label: "Checked in", count: byTab.here.length },
          { value: "no_show", label: "No-show", count: byTab.no_show.length },
          { value: "out", label: "Cancelled", count: byTab.out.length },
        ]}
      >
        {() =>
          visible.length === 0 ? (
            <EmptyState
              title={
                query
                  ? "No one by that name here"
                  : session.participants.length === 0
                    ? "No one has registered yet"
                    : emptyText[tab].title
              }
              body={
                query
                  ? undefined
                  : session.participants.length === 0
                    ? "Players who register show up in this list."
                    : emptyText[tab].body
              }
            />
          ) : (
            <ul data-guide="player list" className="border-t court-line">
              {visible.map((p) => (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center gap-x-3.5 gap-y-2 border-b court-line py-3"
                >
                  <PlayerAvatar
                    name={p.player.name}
                    src={p.player.avatar_url}
                    style={p.player.avatar_style}
                    frame={p.player.avatar_frame}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1 basis-48">
                    <p className="flex flex-wrap items-center gap-x-2 font-semibold">
                      {p.waitlist_position ? (
                        <span className="font-condensed text-line-dim">#{p.waitlist_position}</span>
                      ) : null}
                      <span className="min-w-0 break-words">{p.player.name}</span>
                      {p.is_guest && (
                        <span className="rounded-full border border-line/15 px-2 py-0.5 text-2xs font-semibold text-line-dim">
                          Guest
                        </span>
                      )}
                    </p>
                    <p className="flex flex-wrap gap-x-3 text-sm text-line-dim">
                      <span>
                        {p.is_guest && !p.level
                          ? "Level not set"
                          : skillLabels[p.level ?? p.player.skill_level]}
                      </span>
                      {p.rating != null && <span>Rating {p.rating.toFixed(2)}</span>}
                      {skillGroups.length > 0 && isIn(p) && (
                        <span className={cn(!p.group_id && "font-semibold text-signal-amber")}>
                          {skillGroups.find((g) => g.id === p.group_id)?.name ?? "No group yet"}
                        </span>
                      )}
                      {p.invited_by && <span>Brought by {p.invited_by}</span>}
                      {p.is_member && <span>Member</span>}
                      {p.queue_state && (
                        <span className="text-line">
                          {queueLabels[p.queue_state]}
                          {p.court_name ? `, ${p.court_name}` : ""}
                        </span>
                      )}
                      {p.checked_in_at && tab === "here" && (
                        <span>In at {formatTime(p.checked_in_at, "Asia/Manila")}</span>
                      )}
                      {p.games_played > 0 && <span>{p.games_played} games</span>}
                      {p.status === "declined" && <span>Declined</span>}
                      {p.offer_expires_at && p.status === "waitlisted" && (
                        <span className="font-semibold text-signal-amber">
                          Spot held until {formatTime(p.offer_expires_at, "Asia/Manila")}
                        </span>
                      )}
                      {p.payment_due_at && p.fee_status === "unpaid" && isIn(p) && (
                        <span className="text-signal-amber">
                          Pays by {formatDateShort(p.payment_due_at, "Asia/Manila")},{" "}
                          {formatTime(p.payment_due_at, "Asia/Manila")}
                        </span>
                      )}
                      {p.fee_status === "pending" && p.payment_reference && (
                        <span className="font-condensed">
                          {methodName(p)} · {p.payment_reference}
                        </span>
                      )}
                    </p>
                    {tab === "out" && p.decision_reason && (
                      <p className="text-sm text-line-dim">{p.decision_reason}</p>
                    )}
                  </div>
                  {!owes(p) && p.status !== "requested" && <FeeBadge p={p} />}
                  <div className="flex flex-wrap gap-2">
                    {(p.status === "requested" || p.status === "declined") && open && (
                      <Button
                        size={p.status === "requested" ? "md" : "sm"}
                        variant={p.status === "requested" ? "primary" : "ghost"}
                        loading={waiting(p, "approve")}
                        disabled={!online || busy}
                        onClick={() => move(p, { step: "approve" }, `${p.player.name} is approved.`)}
                      >
                        {p.status === "requested" ? "Approve" : "Approve after all"}
                      </Button>
                    )}
                    {p.status === "requested" && open && (
                      <Button
                        variant="ghost"
                        disabled={!online || busy}
                        onClick={() => setDialog({ kind: "decline", id: p.id })}
                      >
                        Decline
                      </Button>
                    )}
                    {p.status === "waitlisted" && open && (
                      <>
                        <Button
                          size="sm"
                          variant="primary"
                          loading={waiting(p, "promote")}
                          disabled={!online || busy || (session.open_spots === 0 && !p.offer_expires_at)}
                          onClick={() => move(p, { step: "promote" }, `${p.player.name} has a spot now.`)}
                        >
                          Give spot
                        </Button>
                        {session.open_spots !== undefined && !p.offer_expires_at && (
                          <Button
                            size="sm"
                            loading={waiting(p, "offer")}
                            disabled={!online || busy || session.open_spots === 0}
                            onClick={() => move(p, { step: "offer" }, `Spot offered to ${p.player.name}.`)}
                          >
                            Offer spot
                          </Button>
                        )}
                      </>
                    )}
                    {handlesMoney && p.fee_status === "pending" && isIn(p) && (
                      <>
                        {p.receipt_url && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setDialog({ kind: "receipt", id: p.id })}
                          >
                            View receipt
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="primary"
                          disabled={!online}
                          onClick={() => setDialog({ kind: "answer", id: p.id, decision: "confirm" })}
                        >
                          Confirm {pesos(Number(p.fee_due))}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={!online}
                          onClick={() => setDialog({ kind: "answer", id: p.id, decision: "reject" })}
                        >
                          Reject
                        </Button>
                      </>
                    )}
                    {owes(p) && (
                      <Button
                        size="sm"
                        onClick={() => setDialog({ kind: "pay", id: p.id })}
                        disabled={!online}
                      >
                        Take {pesos(Number(p.fee_due) - Number(p.fee_paid))}
                      </Button>
                    )}
                    {p.status === "registered" && open && checksIn && (
                      <Button
                        size="md"
                        variant="primary"
                        loading={waiting(p, "check-in")}
                        onClick={() =>
                          run(p, "check-in", `${p.player.name} checked in and added to the line.`)
                        }
                        disabled={!(online || checkInOffline) || busy}
                      >
                        <Check className="size-4" aria-hidden />
                        Check in
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`More for ${p.player.name}`}
                      onClick={() => setDialog({ kind: "details", id: p.id })}
                    >
                      More
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )
        }
      </Tabs>

      <PlayerDetailsSheet
        session={session}
        participant={shown("details")}
        canRefund={canRefund}
        busy={busy}
        lineLength={byTab.waitlist.length}
        onClose={close}
        onAction={(p, act, done) => {
          close();
          run(p, act, done);
        }}
        onMove={(p, position) =>
          move(p, { step: "waitlist-position", position }, `${p.player.name} is now number ${position}.`)
        }
        onOpen={(kind, p) => setDialog({ kind, id: p.id })}
      />
      <PaymentAnswerSheet
        session={session}
        participant={shown("answer")}
        decision={dialog?.kind === "answer" ? dialog.decision : "confirm"}
        onClose={close}
      />
      <DeclineSheet session={session} participant={shown("decline")} onClose={close} />
      <ReplaceSheet session={session} participant={shown("replace")} onClose={close} />
      {shown("remove") && (
        <ConfirmSheet
          open
          onClose={close}
          title={`Remove ${chosen!.player.name}?`}
          body={`They lose their ${chosen!.status === "waitlisted" ? "place in line" : "spot, and it goes to the next player waiting"}. Guests they brought leave too.${Number(chosen!.fee_paid) > 0 ? " Give their money back yourself, then record the refund here." : ""}`}
          confirmLabel="Remove player"
          pending={action.isPending}
          onConfirm={() => {
            run(chosen!, "remove", `${chosen!.player.name} removed from the session.`);
            close();
          }}
        />
      )}
      <PayFeeSheet session={session} participant={shown("pay")} onClose={close} />
      <RefundSheet session={session} participant={shown("refund")} onClose={close} />
      <PlayerGroupSheet session={session} participant={shown("group")} onClose={close} />
      <ReceiptSheet participant={shown("receipt")} onClose={close} />
      <AddPlayerSheet session={session} open={dialog?.kind === "add"} onClose={close} />
      <AddGuestSheet session={session} open={dialog?.kind === "guest"} onClose={close} />
      {dialog?.kind === "payments" && <SessionPaymentsSheet session={session} onClose={close} />}
    </div>
  );
}

/** Has a spot now, or had one and played. */
const isIn = (p: SessionParticipant) =>
  p.status === "registered" || p.status === "checked_in" || p.status === "completed";

const methodName = (p: SessionParticipant) =>
  p.payment_method_label ?? payMethodLabel(p.payment_method ?? "");

function ReceiptSheet({
  participant,
  onClose,
}: {
  participant: SessionParticipant | null;
  onClose: () => void;
}) {
  return (
    <Sheet
      open={!!participant}
      onClose={onClose}
      title="Payment receipt"
      description={
        participant
          ? `${participant.player.name} · ${pesos(Number(participant.fee_due))} via ${methodName(participant)}`
          : undefined
      }
    >
      {participant && (
        <div className="flex flex-col gap-4">
          {participant.receipt_url ? (
            <ReceiptImage
              key={participant.receipt_url}
              url={participant.receipt_url}
              name={participant.player.name}
            />
          ) : (
            <p className="rounded-2xl border border-line/15 bg-court-deep/40 p-4 text-sm text-line-dim">
              No screenshot was attached to this payment.
            </p>
          )}
          <dl className="divide-y divide-line/10 rounded-2xl border border-line/15 bg-court-deep/40 px-4 text-sm">
            <div className="flex items-baseline justify-between gap-3 py-3">
              <dt className="text-line-dim">Reference</dt>
              <dd className="font-semibold font-condensed tabular-nums">
                {participant.payment_reference ?? "None"}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-3 py-3">
              <dt className="text-line-dim">Amount sent</dt>
              <dd className="font-semibold font-condensed tabular-nums">
                {pesos(Number(participant.fee_due))}
              </dd>
            </div>
          </dl>
          <p className="text-xs leading-relaxed text-line-dim">
            Match the amount and reference to your account before you confirm. Confirming marks the fee paid;
            turning it down leaves the player owing the fee.
          </p>
        </div>
      )}
    </Sheet>
  );
}

function FeeBadge({ p }: { p: SessionParticipant }) {
  if (p.status === "waitlisted" || p.status === "declined") return null;
  const tone =
    p.fee_status === "paid"
      ? "text-success"
      : p.fee_status === "pending"
        ? "text-signal-amber"
        : p.fee_status === "unpaid"
          ? "text-line"
          : "text-line-dim";
  const label =
    p.fee_status === "free"
      ? "No fee"
      : p.fee_status === "paid"
        ? `Paid ${pesos(p.fee_paid)}`
        : p.fee_status === "pending"
          ? `Payment sent ${pesos(Number(p.fee_due))}`
          : p.fee_status === "refunded"
            ? "Refunded"
            : `Owes ${pesos(Number(p.fee_due) - Number(p.fee_paid))}`;
  return <span className={cn("text-sm font-semibold font-condensed", tone)}>{label}</span>;
}

function PayFeeSheet({
  session,
  participant,
  onClose,
}: {
  session: SessionDetail;
  participant: SessionParticipant | null;
  onClose: () => void;
}) {
  const record = useRecordSessionFee(session.id);
  const toast = useToast();
  const close = () => {
    record.reset();
    onClose();
  };
  return (
    <Sheet
      open={!!participant}
      onClose={close}
      title="Session fee"
      description={participant ? `${participant.player.name}, ${session.title}` : undefined}
    >
      {participant && (
        <FeeForm
          key={participant.id}
          owed={Number(participant.fee_due) - Number(participant.fee_paid)}
          payer={participant.player.name}
          what={session.title}
          cashOnly={session.cash_only}
          pending={record.isPending}
          error={record.error}
          onCancel={close}
          onSubmit={(input) =>
            record.mutate(
              { participantId: participant.id, ...input },
              {
                onSuccess: () => {
                  toast({
                    tone: "success",
                    message: `Fee recorded: ${pesos(input.amount)} from ${participant.player.name}.`,
                  });
                  close();
                },
              },
            )
          }
        />
      )}
    </Sheet>
  );
}

function RefundSheet({
  session,
  participant,
  onClose,
}: {
  session: SessionDetail;
  participant: SessionParticipant | null;
  onClose: () => void;
}) {
  const refund = useRefundSessionFee(session.id);
  const toast = useToast();
  const online = useOnline();
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [key, setKey] = useState(newPaymentKey);
  const close = () => {
    refund.reset();
    setKey(newPaymentKey());
    setAmount("");
    setReason("");
    onClose();
  };
  const err = (f: string) => (refund.error instanceof ApiError ? refund.error.field(f) : undefined);
  return (
    <Sheet
      open={!!participant}
      onClose={close}
      title="Refund session fee"
      description={participant?.player.name}
    >
      {participant && (
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            refund.mutate(
              {
                participantId: participant.id,
                amount: amount || participant.fee_paid,
                reason,
                idempotency_key: key,
              },
              {
                onSuccess: () => {
                  toast({ tone: "success", message: `Refund recorded for ${participant.player.name}.` });
                  close();
                },
              },
            );
          }}
        >
          <p className="text-line-dim">
            {pesos(participant.fee_paid)} was collected. Give the money back first, then record it here. The
            original payment stays in the history.
          </p>
          <Field label="Amount" error={err("amount")}>
            {(p) => (
              <Input
                {...p}
                inputMode="decimal"
                className="font-condensed"
                placeholder={participant.fee_paid}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            )}
          </Field>
          <Field label="Reason" error={err("reason")}>
            {(p) => (
              <Textarea
                {...p}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Session moved, player couldn't make it"
              />
            )}
          </Field>
          {refund.error && !err("amount") && !err("reason") && (
            <p className="text-sm text-signal-red">{refund.error.message}</p>
          )}
          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={refund.isPending}
            disabled={!online || !reason.trim()}
          >
            Record refund
          </Button>
        </form>
      )}
    </Sheet>
  );
}

function AddPlayerSheet({
  session,
  open,
  onClose,
}: {
  session: SessionDetail;
  open: boolean;
  onClose: () => void;
}) {
  const add = useAddParticipant(session.id);
  const online = useOnline();
  const toast = useToast();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<Record<string, string>>({});
  const players = usePlayerDirectory(query);
  const selectedIds = Object.keys(selected);
  const close = () => {
    add.reset();
    setQuery("");
    setSelected({});
    onClose();
  };
  const onList = new Set(
    session.participants
      .filter((p) => p.status !== "cancelled" && p.status !== "declined")
      .map((p) => p.player.id),
  );
  const toggle = (player: { id: string; name: string }) =>
    setSelected((prev) => {
      const next = { ...prev };
      if (next[player.id]) {
        delete next[player.id];
      } else {
        next[player.id] = player.name;
      }
      return next;
    });
  const submit = () => {
    if (selectedIds.length === 0) return;
    add.mutate(
      { player_ids: selectedIds },
      {
        onSuccess: () => {
          toast({
            tone: "success",
            message: `${selectedIds.length} player${selectedIds.length === 1 ? "" : "s"} added. Check them in when they're ready.`,
          });
          close();
        },
      },
    );
  };
  return (
    <Sheet
      open={open}
      onClose={close}
      title="Add players"
      description="Pick one or more players who turn up without registering. Capacity still applies."
      footer={
        <div className="flex flex-col gap-2">
          {selectedIds.length > 0 && (
            <p className="text-xs text-line-dim">Selected: {Object.values(selected).join(", ")}</p>
          )}
          <div className="flex justify-end gap-2">
            <Button onClick={close}>Cancel</Button>
            <Button
              variant="primary"
              disabled={!online || selectedIds.length === 0}
              loading={add.isPending}
              onClick={submit}
            >
              {selectedIds.length === 0
                ? "Add players"
                : `Add ${selectedIds.length} player${selectedIds.length === 1 ? "" : "s"}`}
            </Button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <Field label="Player's name or email">
          {(p) => (
            <Input
              {...p}
              type="search"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="At least 2 letters of name or email"
            />
          )}
        </Field>
        {add.error && (
          <p className="text-sm text-signal-red">
            {(add.error instanceof ApiError &&
              (add.error.field("player_ids") || add.error.field("player_id"))) ||
              add.error.message}
          </p>
        )}
        {players.data?.length === 0 && (
          <p className="text-sm text-line-dim">
            No player found with that name or email. They need a CourtFlex account first.
          </p>
        )}
        <ul className="border-t court-line">
          {players.data?.map((pl) => (
            <li key={pl.id} className="flex items-center justify-between gap-3 border-b court-line py-3">
              <span>
                <span className="block font-semibold">{pl.name}</span>
                <span className="block text-sm text-line-dim">{pl.home_city}</span>
              </span>
              {onList.has(pl.id) ? (
                <span className="text-sm text-line-dim">On the list</span>
              ) : (
                <Button
                  size="sm"
                  variant={selected[pl.id] ? "primary" : "secondary"}
                  onClick={() => toggle(pl)}
                >
                  {selected[pl.id] ? "Selected" : "Select"}
                </Button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </Sheet>
  );
}
