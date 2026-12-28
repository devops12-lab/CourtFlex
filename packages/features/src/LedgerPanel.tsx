import { useEffect, useState } from "react";
import type { LedgerEntry, HostType, LedgerKind } from "@courtflex/api";
import {
  formatDateShort,
  formatTime,
  paymentMethodLabels,
  shiftDate,
  todayIn,
  useLedger,
  useRevenue,
} from "@courtflex/api";
import { DataTable, EmptyState, ErrorState, PaginationBar, Segmented, Select, Skeleton } from "@courtflex/ui";
import { ledgerKindLabels, pesos } from "./labels";

const TZ = "Asia/Manila";
type Range = "today" | "7d" | "30d";
type Sort = "newest" | "oldest" | "amount_desc" | "amount_asc";

const SORTS: Array<{ value: Sort; label: string }> = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "amount_desc", label: "Amount, high to low" },
  { value: "amount_asc", label: "Amount, low to high" },
];

/** Debounce any text input so typing doesn't fire a request per letter. */
function useDebounced<T>(value: T, delay = 350): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/** Money received on site: one ledger for bookings, session fees, dues and court fees. */
export function LedgerPanel({ type, id, kinds }: { type: HostType; id: string; kinds: LedgerKind[] }) {
  const today = todayIn(TZ);
  const [range, setRange] = useState<Range>("7d");
  const [kind, setKind] = useState<LedgerKind | "">("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort>("newest");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(20);
  const debouncedSearch = useDebounced(search);

  const from = range === "today" ? today : shiftDate(today, range === "7d" ? -6 : -29);

  // Every filter change lands back on page 1; the search box waits for typing to settle.
  const jumpTo = (updater: () => void) => {
    updater();
    setPage(1);
  };

  const sortDirection = sort === "oldest" || sort === "amount_asc" ? "asc" : "desc";
  const sortBy = sort === "amount_desc" || sort === "amount_asc" ? "amount" : "received_at";

  const revenue = useRevenue(type, id, { from, to: today, kind });
  const ledger = useLedger(type, id, {
    from,
    to: today,
    kind,
    search: debouncedSearch,
    page,
    per_page: perPage,
    sort_by: sortBy,
    sort_direction: sortDirection,
  });
  const entries = ledger.data?.entries;

  return (
    <div className="flex flex-col gap-7 sm:gap-8">
      <div className="app-card flex flex-col gap-3 p-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:p-4">
        <Segmented
          label="Period"
          value={range}
          onChange={(r) => jumpTo(() => setRange(r))}
          options={[
            { value: "today", label: "Today" },
            { value: "7d", label: "7 days" },
            { value: "30d", label: "30 days" },
          ]}
        />
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-line-dim">
          Show
          <Select
            value={kind}
            onChange={(e) => jumpTo(() => setKind(e.target.value as LedgerKind | ""))}
            className="h-10 w-full sm:w-48"
          >
            <option value="">Everything</option>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {ledgerKindLabels[k]}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-line-dim">
          Sort
          <Select
            value={sort}
            onChange={(e) => jumpTo(() => setSort(e.target.value as Sort))}
            className="h-10 w-full sm:w-52"
          >
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </label>
        <label className="flex w-full flex-col gap-1.5 text-sm font-semibold text-line-dim sm:w-64">
          Search
          <span className="relative block">
            <input
              type="search"
              value={search}
              onChange={(e) => jumpTo(() => setSearch(e.target.value))}
              placeholder="Payer, description or reference"
              autoComplete="off"
              className="h-10 w-full rounded-lg border border-line/15 bg-court-deep/40 px-3 pr-8 text-sm text-line placeholder:text-line-dim/60 focus:border-ball/60 focus:ring-2 focus:ring-ball/20 focus:outline-none"
            />
            {search !== "" && (
              <button
                type="button"
                onClick={() => jumpTo(() => setSearch(""))}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 -translate-y-1/2 text-line-dim transition-colors hover:text-line"
              >
                &times;
              </button>
            )}
          </span>
        </label>
      </div>

      <section aria-labelledby="rev-h">
        <h2 id="rev-h" className="sr-only">
          Revenue
        </h2>
        {revenue.isPending && <Skeleton className="h-40 rounded-lg" />}
        {revenue.error && <ErrorState message={revenue.error.message} onRetry={() => revenue.refetch()} />}
        {revenue.data && (
          <div className="app-panel grid gap-5 p-5 sm:p-6 md:grid-cols-[minmax(15rem,0.75fr)_minmax(0,1.6fr)] md:gap-7">
            <div className="rounded-2xl border border-field/20 bg-field/6 p-5">
              <p className="text-2xs font-bold tracking-[0.14em] text-success/80 uppercase">
                Received, after refunds
              </p>
              <p className="mt-3 text-[2.5rem] leading-none font-extrabold font-condensed tracking-[-0.035em]">
                {pesos(revenue.data.total).replace("Free", "₱0")}
              </p>
              <p className="mt-2 text-sm text-line-dim">
                {Number(revenue.data.refunds) > 0 ? `${pesos(revenue.data.refunds)} refunded` : "No refunds"}
              </p>
              {revenue.data.pending && revenue.data.pending.count > 0 && (
                <p className="mt-1 text-sm text-signal-amber">
                  {pesos(revenue.data.pending.amount)} in {revenue.data.pending.count}{" "}
                  {revenue.data.pending.count === 1 ? "receipt" : "receipts"} still to check, not counted here
                </p>
              )}
            </div>
            {revenue.data.by_kind.length === 0 ? (
              <p className="self-center text-line-dim">Nothing received in this period.</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <Breakdown
                  title="By type"
                  rows={revenue.data.by_kind.map((k) => ({
                    key: k.kind,
                    label: `${ledgerKindLabels[k.kind]} (${k.count})`,
                    amount: k.amount,
                  }))}
                />
                <Breakdown
                  title="By payment method"
                  rows={revenue.data.by_method.map((m) => ({
                    key: m.method,
                    label: paymentMethodLabels[m.method],
                    amount: m.amount,
                  }))}
                />
              </div>
            )}
          </div>
        )}
      </section>

      <section aria-labelledby="led-h">
        <h2 id="led-h" className="mb-3 text-lg font-bold tracking-[-0.02em] sm:text-xl">
          Payments
        </h2>
        {ledger.error ? (
          <ErrorState message={ledger.error.message} onRetry={() => ledger.refetch()} />
        ) : (
          <>
            <DataTable<LedgerEntry>
              caption="Payments received"
              rows={entries}
              loading={ledger.isPending}
              rowKey={(e) => e.id}
              minWidth={560}
              empty={
                debouncedSearch !== "" ? (
                  <EmptyState
                    title="Nothing matches your search"
                    body="Try another payer, description or reference."
                  />
                ) : (
                  <EmptyState
                    title="No payments in this period"
                    body="Payments recorded at the venue show up here."
                  />
                )
              }
              columns={[
                {
                  key: "when",
                  header: "When",
                  cell: (e) => (
                    <span className="font-condensed">
                      {formatDateShort(e.received_at, TZ)}, {formatTime(e.received_at, TZ)}
                    </span>
                  ),
                },
                {
                  key: "what",
                  header: "For",
                  cell: (e) => (
                    <span>
                      <span className="block">{e.description}</span>
                      <span className="block text-xs text-line-dim">{ledgerKindLabels[e.kind]}</span>
                    </span>
                  ),
                },
                { key: "payer", header: "From", cell: (e) => e.payer, hideOnMobile: true },
                {
                  key: "method",
                  header: "Method",
                  cell: (e) => paymentMethodLabels[e.method],
                  hideOnMobile: true,
                },
                {
                  key: "amount",
                  header: "Amount",
                  numeric: true,
                  cell: (e) => (
                    <span>
                      <span className="block">{pesos(e.amount)}</span>
                      {Number(e.refunded) > 0 && (
                        <span className="block text-xs text-signal-amber">−{pesos(e.refunded)} refunded</span>
                      )}
                    </span>
                  ),
                },
              ]}
            />
            {ledger.data && ledger.data.meta.total > 0 && (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-line-dim tabular-nums">
                  {ledger.data.meta.summary.count} payments ·{" "}
                  <strong className="font-semibold text-line">
                    {pesos(ledger.data.meta.summary.total_amount)}
                  </strong>{" "}
                  in this view
                </p>
                <div className="flex items-center gap-2 text-xs font-semibold text-line-dim">
                  <Select
                    aria-label="Rows per page"
                    value={perPage}
                    onChange={(e) => jumpTo(() => setPerPage(Number(e.target.value)))}
                    className="h-9 w-20"
                  >
                    <option value={10}>10 rows</option>
                    <option value={20}>20 rows</option>
                    <option value={50}>50 rows</option>
                    <option value={100}>100 rows</option>
                  </Select>
                </div>
              </div>
            )}
            {ledger.data && ledger.data.meta.last_page > 1 && (
              <PaginationBar
                page={ledger.data.meta.current_page}
                totalItems={ledger.data.meta.total}
                pageSize={ledger.data.meta.per_page}
                onPageChange={setPage}
                itemLabel="payments"
              />
            )}
          </>
        )}
      </section>
    </div>
  );
}

function Breakdown({
  title,
  rows,
}: {
  title: string;
  rows: Array<{ key: string; label: string; amount: string }>;
}) {
  return (
    <div className="rounded-2xl border border-line/10 bg-court-deep/20 p-4">
      <h3 className="text-2xs font-bold tracking-[0.14em] text-line-dim uppercase">{title}</h3>
      <dl className="mt-2">
        {rows.map((r) => (
          <div
            key={r.key}
            className="flex justify-between gap-4 border-b border-line/10 py-2 text-sm last:border-0"
          >
            <dt className="text-line-dim">{r.label}</dt>
            <dd className="font-semibold font-condensed">{pesos(r.amount).replace("Free", "₱0")}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
