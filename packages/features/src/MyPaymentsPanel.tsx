import { useState } from "react";
import { Link } from "react-router";
import type { LedgerKind } from "@courtflex/api";
import { formatDateShort, useMyPayments } from "@courtflex/api";
import { cn, EmptyState, ErrorState, PaginationBar, Select, Skeleton } from "@courtflex/ui";
import { ledgerKindLabels, payMethodLabel, pesos } from "./labels";

const TZ = "Asia/Manila";
const kinds: LedgerKind[] = [
  "court_booking",
  "session_fee",
  "tournament_fee",
  "membership_dues",
  "court_fee",
];
const statusLabels = { pending: "Waiting for a check", paid: "Paid", rejected: "Turned down" } as const;

/** Everything the signed-in person paid, and who they paid. */
export function MyPaymentsPanel() {
  const [kind, setKind] = useState<LedgerKind | "">("");
  const [page, setPage] = useState(1);
  const payments = useMyPayments({ kind, page });

  if (payments.isPending) return <Skeleton className="h-64 rounded-2xl" />;
  if (payments.error) {
    return <ErrorState message={payments.error.message} onRetry={() => payments.refetch()} />;
  }

  const { entries, meta } = payments.data;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-sm text-line-dim">
          Paid, after refunds{" "}
          <strong className="block text-2xl font-bold font-condensed text-line">
            {pesos(meta.summary.total_amount).replace("Free", "₱0")}
          </strong>
        </p>
        <label className="flex w-full flex-col gap-1.5 text-sm font-semibold text-line-dim sm:w-56">
          Show
          <Select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as LedgerKind | "");
              setPage(1);
            }}
          >
            <option value="">Everything</option>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {ledgerKindLabels[k]}
              </option>
            ))}
          </Select>
        </label>
      </div>

      {entries.length === 0 ? (
        <EmptyState
          title="No payments yet"
          body="What you pay for courts, open play and tournaments shows up here."
        />
      ) : (
        <ul className="app-panel divide-y divide-line/10 overflow-hidden">
          {entries.map((entry) => (
            <li key={entry.id} className="flex items-start justify-between gap-4 px-4 py-3.5 sm:px-5">
              <div className="min-w-0 text-sm">
                <p className="font-semibold [overflow-wrap:anywhere]">
                  {entry.link ? (
                    <Link to={entry.link} className="underline-offset-4 hover:underline">
                      {entry.description}
                    </Link>
                  ) : (
                    entry.description
                  )}
                </p>
                <p className="mt-0.5 [overflow-wrap:anywhere] text-line-dim">To {entry.paid_to}</p>
                <p className="mt-0.5 text-xs text-line-dim">
                  {formatDateShort(entry.paid_at, TZ)}, {payMethodLabel(entry.method)}
                  {entry.reference_number ? `, ${entry.reference_number}` : ""}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className="font-semibold font-condensed tabular-nums">{pesos(entry.amount)}</p>
                <p
                  className={cn(
                    "text-xs",
                    entry.status === "paid" ? "text-success" : "text-line-dim",
                    entry.status === "pending" && "text-signal-amber",
                  )}
                >
                  {statusLabels[entry.status]}
                </p>
                {Number(entry.refunded) > 0 && (
                  <p className="text-xs text-line-dim">{pesos(entry.refunded)} refunded</p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {meta.last_page > 1 && (
        <PaginationBar
          page={meta.current_page}
          totalItems={meta.total}
          pageSize={meta.per_page}
          onPageChange={setPage}
          itemLabel="payments"
        />
      )}
    </div>
  );
}
