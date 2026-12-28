import { useDeferredValue, useState } from "react";
import { Download, Search } from "lucide-react";
import type { SessionDetail, SessionPaymentFilters } from "@courtflex/api";
import { formatDateShort, formatTime, sessionPaymentsExportUrl, useSessionPayments } from "@courtflex/api";
import { Button, EmptyState, ErrorState, Input, Select, Sheet, Skeleton } from "@courtflex/ui";
import { pesos } from "./labels";
import { ReceiptImage } from "./ReceiptImage";

const statusLabels: Record<string, string> = {
  pending: "Waiting for you",
  confirmed: "Confirmed",
  rejected: "Turned down",
};

/** Every payment for the session, with search, a filter and a spreadsheet. */
export function SessionPaymentsSheet({ session, onClose }: { session: SessionDetail; onClose: () => void }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<SessionPaymentFilters["status"]>("");
  const [page, setPage] = useState(1);
  const [receipt, setReceipt] = useState<string | null>(null);
  const filters = { search: useDeferredValue(search.trim()), status, page };
  const payments = useSessionPayments(session.id, filters);
  const meta = payments.data?.meta;

  return (
    <Sheet
      open
      onClose={onClose}
      title="Payments"
      description="What players sent you for this session. CourtFlex keeps the record, not the money."
    >
      <div className="flex flex-col gap-4">
        {meta && (
          <dl className="grid grid-cols-3 gap-2 text-sm">
            {[
              ["Collected", meta.summary.collected],
              ["To check", meta.summary.waiting],
              ["Refunded", meta.summary.refunded],
            ].map(([label, amount]) => (
              <div key={label} className="rounded-xl border border-line/10 bg-court-deep/25 p-3">
                <dt className="text-xs text-line-dim">{label}</dt>
                <dd className="mt-0.5 font-semibold font-condensed tabular-nums">
                  {Number(amount) === 0 ? "₱0" : pesos(amount!)}
                </dd>
              </div>
            ))}
          </dl>
        )}
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-0 flex-1 basis-44">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
              aria-hidden
            />
            <Input
              aria-label="Find a payment"
              placeholder="Name or reference"
              className="pl-9"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <Select
            aria-label="Payment status"
            className="w-auto"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as SessionPaymentFilters["status"]);
              setPage(1);
            }}
          >
            <option value="">All payments</option>
            <option value="pending">Waiting for you</option>
            <option value="confirmed">Confirmed</option>
            <option value="rejected">Turned down</option>
            <option value="refunded">Refunded</option>
          </Select>
        </div>

        {payments.isPending ? (
          <Skeleton className="h-40" />
        ) : payments.isError ? (
          <ErrorState message={payments.error.message} onRetry={() => void payments.refetch()} />
        ) : payments.data.data.length === 0 ? (
          <EmptyState title={search || status ? "No payments match" : "No payments yet"} />
        ) : (
          <ul className="border-t court-line">
            {payments.data.data.map((p) => (
              <li key={p.id} className="flex flex-col gap-2 border-b court-line py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold break-words">{p.player_name}</p>
                    <p className="text-sm text-line-dim">
                      {p.method_label}
                      {p.reference ? ` · ${p.reference}` : ""} · {formatDateShort(p.at, "Asia/Manila")},{" "}
                      {formatTime(p.at, "Asia/Manila")}
                    </p>
                    {p.paid_by && p.paid_by !== p.player_name && (
                      <p className="text-sm text-line-dim">Paid by {p.paid_by}</p>
                    )}
                    {p.rejection_reason && <p className="text-sm text-line-dim">{p.rejection_reason}</p>}
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-semibold font-condensed tabular-nums">{pesos(p.amount)}</p>
                    <p className="text-xs text-line-dim">
                      {Number(p.refunded) > 0
                        ? `${pesos(p.refunded)} refunded`
                        : (statusLabels[p.status] ?? p.status)}
                    </p>
                  </div>
                </div>
                {p.receipt_url && (
                  <Button
                    size="sm"
                    variant="ghost"
                    className="self-start"
                    onClick={() => setReceipt(receipt === p.id ? null : p.id)}
                  >
                    {receipt === p.id ? "Hide receipt" : "View receipt"}
                  </Button>
                )}
                {p.receipt_url && receipt === p.id && (
                  <ReceiptImage url={p.receipt_url} name={p.player_name} />
                )}
              </li>
            ))}
          </ul>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          {meta && meta.last_page > 1 ? (
            <div className="flex items-center gap-2 text-sm text-line-dim">
              <Button size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Newer
              </Button>
              Page {meta.current_page} of {meta.last_page}
              <Button size="sm" disabled={page >= meta.last_page} onClick={() => setPage(page + 1)}>
                Older
              </Button>
            </div>
          ) : (
            <span />
          )}
          {meta && meta.total > 0 && (
            <a
              href={sessionPaymentsExportUrl(session.id, filters)}
              download
              className="inline-flex h-10 items-center gap-2 rounded-full border border-line/20 px-4 text-sm font-semibold hover:border-line/35"
            >
              <Download className="size-4" aria-hidden />
              Download spreadsheet
            </a>
          )}
        </div>
      </div>
    </Sheet>
  );
}
