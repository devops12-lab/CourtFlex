import { useState } from "react";
import { ChevronDown, Wallet } from "lucide-react";
import type { EntryPayment } from "@courtflex/api";
import {
  ApiError,
  formatDateShort,
  formatTime,
  newPaymentKey,
  useDecideEntryPayment,
  useRecordEntryFee,
  useRefundEntryFee,
  useTournamentPayments,
} from "@courtflex/api";
import {
  Button,
  cn,
  ErrorState,
  Field,
  Input,
  Sheet,
  Skeleton,
  Textarea,
  useOnline,
  useToast,
  ConfirmSheet,
} from "@courtflex/ui";
import { FeeForm } from "./FeeForm";
import { payMethodLabel, pesos } from "./labels";
import { ReceiptImage } from "./ReceiptImage";

const TZ = "Asia/Manila";
const amountOf = (value: string) => pesos(value).replace("Free", "₱0");

const statusLabels: Record<EntryPayment["status"], string> = {
  free: "No fee",
  unpaid: "Not paid",
  pending: "Receipt to check",
  partially_paid: "Partly paid",
  paid: "Paid",
  refund_due: "Withdrew, money still held",
  refunded: "Refunded",
};

/**
 * Entry fees of one tournament: check receipts, record cash, refund. The money
 * belongs to the tournament's host, whoever records it.
 */
export function TournamentPaymentsPanel({ tournamentId }: { tournamentId: string }) {
  const payments = useTournamentPayments(tournamentId);
  const decide = useDecideEntryPayment(tournamentId);
  const online = useOnline();
  const toast = useToast();
  const [paying, setPaying] = useState<EntryPayment | null>(null);
  const [refunding, setRefunding] = useState<EntryPayment | null>(null);
  const [answering, setAnswering] = useState<{ entry: EntryPayment; decision: "confirm" | "reject" } | null>(
    null,
  );

  if (payments.isPending) return <Skeleton className="h-40 rounded-2xl" />;
  if (payments.error) {
    return <ErrorState message={payments.error.message} onRetry={() => payments.refetch()} />;
  }

  const { summary, entries, can_refund: canRefund } = payments.data;
  const answer = (entry: EntryPayment, decision: "confirm" | "reject") =>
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
        onSettled: () => setAnswering(null),
      },
    );

  return (
    <section className="app-panel overflow-hidden" aria-labelledby="entry-fees-h">
      <header className="flex items-center gap-3 border-b border-line/10 px-4 py-3.5 sm:px-5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-field/20 bg-field/8 text-success">
          <Wallet className="size-4" aria-hidden />
        </span>
        <h2 id="entry-fees-h" className="text-base font-bold tracking-[-0.02em]">
          Entry fees
        </h2>
      </header>

      <dl className="grid grid-cols-2 gap-px bg-line/10 sm:grid-cols-4">
        {[
          ["Expected", summary.expected],
          ["Received", summary.collected],
          ["Refunded", summary.refunded],
          ["Waiting for a check", summary.pending],
        ].map(([label, value]) => (
          <div key={label} className="bg-court-surface px-4 py-3">
            <dt className="text-xs text-line-dim">{label}</dt>
            <dd className="mt-0.5 text-lg font-bold font-condensed tabular-nums">{amountOf(value!)}</dd>
          </div>
        ))}
      </dl>

      {entries.length === 0 ? (
        <p className="p-4 text-sm text-line-dim sm:p-5">No one has entered yet.</p>
      ) : (
        <ul className="divide-y divide-line/10">
          {entries.map((entry) => (
            <li key={entry.id} className="flex flex-col gap-3 px-4 py-3.5 sm:px-5">
              <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                <p className="min-w-0 font-semibold [overflow-wrap:anywhere]">
                  {entry.name}
                  {entry.withdrawn && (
                    <span className="ml-2 text-xs font-normal text-line-dim">Withdrew</span>
                  )}
                </p>
                <p
                  className={cn(
                    "text-sm font-semibold",
                    entry.status === "paid" && "text-success",
                    (entry.status === "pending" || entry.status === "refund_due") && "text-signal-amber",
                    (entry.status === "free" || entry.status === "refunded") && "text-line-dim",
                  )}
                >
                  {statusLabels[entry.status]}
                  {Number(entry.paid) > 0 && ` · ${pesos(entry.paid)}`}
                  {Number(entry.balance) > 0 &&
                    entry.status !== "pending" &&
                    ` · owes ${pesos(entry.balance)}`}
                </p>
              </div>

              {entry.pending_payment && (
                <div className="flex flex-col gap-3 rounded-xl border border-signal-amber/30 bg-signal-amber/6 p-3 text-sm">
                  <p>
                    {pesos(entry.pending_payment.amount)} by {payMethodLabel(entry.pending_payment.method)}
                    {entry.pending_payment.reference ? `, reference ${entry.pending_payment.reference}` : ""}
                  </p>
                  {entry.pending_payment.receipt_url && (
                    <ReceiptImage
                      url={entry.pending_payment.receipt_url}
                      name={entry.name}
                      className="self-start"
                      imageClassName="max-h-56 w-auto max-w-full"
                    />
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="primary"
                      loading={decide.isPending}
                      disabled={!online}
                      onClick={() => setAnswering({ entry, decision: "confirm" })}
                    >
                      Confirm payment
                    </Button>
                    <Button
                      disabled={!online || decide.isPending}
                      onClick={() => setAnswering({ entry, decision: "reject" })}
                    >
                      {entry.withdrawn ? "Reject" : "Reject and withdraw entry"}
                    </Button>
                  </div>
                </div>
              )}

              {((!entry.pending_payment && Number(entry.balance) > 0) ||
                (canRefund && Number(entry.paid) > 0)) && (
                <div className="flex flex-wrap gap-2">
                  {!entry.pending_payment && Number(entry.balance) > 0 && (
                    <Button disabled={!online} onClick={() => setPaying(entry)}>
                      Record {pesos(entry.balance)}
                    </Button>
                  )}
                  {canRefund && Number(entry.paid) > 0 && (
                    <Button variant="ghost" disabled={!online} onClick={() => setRefunding(entry)}>
                      Refund
                    </Button>
                  )}
                </div>
              )}

              {entry.history.length > 0 && (
                <details className="group text-sm">
                  <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-line-dim hover:text-line">
                    Payment history
                    <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
                  </summary>
                  <ul className="mt-1 flex flex-col gap-2 border-l border-line/15 pl-3">
                    {entry.history.map((row) => (
                      <li key={row.id}>
                        <span className="font-semibold">
                          {row.type === "refund"
                            ? "Refunded"
                            : row.status === "rejected"
                              ? "Turned down"
                              : row.status === "pending"
                                ? "Sent"
                                : "Paid"}{" "}
                          {pesos(row.amount)}
                        </span>{" "}
                        <span className="text-line-dim">
                          {payMethodLabel(row.method)}, {formatDateShort(row.at, TZ)} {formatTime(row.at, TZ)}
                          {row.by ? `, recorded by ${row.by}` : ""}
                          {row.note ? ` (${row.note})` : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}

      {answering && (
        <ConfirmSheet
          open
          onClose={() => setAnswering(null)}
          title={answering.decision === "confirm" ? "Confirm this payment?" : "Turn down this payment?"}
          body={
            answering.decision === "confirm"
              ? `Check that the money from ${answering.entry.name} reached your account first. The entry is marked paid.`
              : answering.entry.withdrawn
                ? `The payment from ${answering.entry.name} is marked as not received.`
                : `The payment from ${answering.entry.name} is marked as not received, and the entry is withdrawn.`
          }
          confirmLabel={answering.decision === "confirm" ? "Confirm payment" : "Turn down payment"}
          danger={answering.decision === "reject"}
          pending={decide.isPending}
          onConfirm={() => answer(answering.entry, answering.decision)}
        />
      )}
      <RecordSheet tournamentId={tournamentId} entry={paying} onClose={() => setPaying(null)} />
      {refunding && (
        <RefundSheet tournamentId={tournamentId} entry={refunding} onClose={() => setRefunding(null)} />
      )}
    </section>
  );
}

function RecordSheet({
  tournamentId,
  entry,
  onClose,
}: {
  tournamentId: string;
  entry: EntryPayment | null;
  onClose: () => void;
}) {
  const record = useRecordEntryFee(tournamentId);
  const toast = useToast();
  const close = () => {
    record.reset();
    onClose();
  };
  return (
    <Sheet open={!!entry} onClose={close} title="Entry fee" description={entry?.name}>
      {entry && (
        <FeeForm
          key={entry.id}
          owed={Number(entry.balance)}
          payer={entry.name}
          what="the entry fee"
          pending={record.isPending}
          error={record.error}
          onCancel={close}
          onSubmit={(input) =>
            record.mutate(
              { entryId: entry.id, ...input },
              {
                onSuccess: () => {
                  toast({ tone: "success", message: `Recorded ${pesos(input.amount)} from ${entry.name}.` });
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
  tournamentId,
  entry,
  onClose,
}: {
  tournamentId: string;
  entry: EntryPayment;
  onClose: () => void;
}) {
  const refund = useRefundEntryFee(tournamentId);
  const toast = useToast();
  const online = useOnline();
  const [key] = useState(newPaymentKey);
  const [amount, setAmount] = useState(entry.paid);
  const [reason, setReason] = useState("");
  const err = (f: string) => (refund.error instanceof ApiError ? refund.error.field(f) : undefined);
  return (
    <Sheet open onClose={onClose} title="Refund entry fee" description={entry.name}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          refund.mutate(
            { entryId: entry.id, amount, reason, idempotency_key: key },
            {
              onSuccess: () => {
                toast({ tone: "success", message: `Refund recorded for ${entry.name}.` });
                onClose();
              },
            },
          );
        }}
      >
        <p className="text-line-dim">
          You hold {pesos(entry.paid)}. Give the money back first, then record it here. The original payment
          stays in the history.
        </p>
        <Field label="Amount" error={err("amount")}>
          {(p) => (
            <Input
              {...p}
              inputMode="decimal"
              className="font-condensed"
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
              placeholder="Withdrew before the draw"
            />
          )}
        </Field>
        {refund.error && !err("amount") && !err("reason") && (
          <p role="alert" className="text-sm text-signal-red">
            {refund.error.message}
          </p>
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
    </Sheet>
  );
}
