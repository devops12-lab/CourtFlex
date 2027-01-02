import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { ArrowRight, Banknote, CheckCheck, Landmark, QrCode, Search, Smartphone, Wallet } from "lucide-react";
import type { AdminInvoiceRow, InvoicePaymentMethod } from "@courtflex/api";
import {
  formatDateShort,
  formatMoney,
  useAdminInvoices,
  useAdminRevenue,
  usePlatformPaymentChannels,
} from "@courtflex/api";
import { Button, ErrorState, Input, Sheet, Skeleton } from "@courtflex/ui";
import { HeroStat } from "../../shared/detail";
import { ListSkeleton } from "../../shared/rows";
import { TZ } from "../../shared/time";
import { InvoicePanel, methodLabels } from "./BillingPage";

const methodIcon: Record<InvoicePaymentMethod, typeof Wallet> = {
  gcash: Smartphone,
  maya: Smartphone,
  cash: Banknote,
  bank_transfer: Landmark,
  qrph: QrCode,
  other: Wallet,
};

/** A quiet link that looks like a secondary button. */
function QuietLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link
      to={to}
      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-line/25 bg-court-raised/45 px-3.5 text-sm font-semibold text-line transition-[background-color,border-color] duration-200 hover:border-line/40 hover:bg-court-raised"
    >
      {children}
    </Link>
  );
}

function SectionHead({
  title,
  description,
  count,
  action,
}: {
  title: string;
  description: string;
  count?: number;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-[-0.02em]">
          {title}
          {typeof count === "number" && count > 0 && (
            <span className="rounded-full border border-field/25 bg-field/10 px-2 py-0.5 text-2xs font-bold text-success tabular-nums">
              {count}
            </span>
          )}
        </h2>
        <p className="mt-1 text-sm text-line-dim">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function SubscriptionPaymentsPage() {
  const invoices = useAdminInvoices({ q: "", status: "" });
  const revenue = useAdminRevenue();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<AdminInvoiceRow | null>(null);
  const term = q.trim().toLowerCase();

  const rows = invoices.data ?? [];
  const unpaid = rows.filter(
    (inv) =>
      (inv.status === "issued" || inv.status === "overdue") &&
      (!term ||
        inv.club_name.toLowerCase().includes(term) ||
        inv.invoice_number.toLowerCase().includes(term) ||
        (inv.payment_reference ?? "").toLowerCase().includes(term)),
  );
  const submitted = unpaid.filter((inv) => inv.payment_method);
  const waiting = unpaid.filter((inv) => !inv.payment_method);
  const toConfirm = submitted.reduce((sum, inv) => sum + Number(inv.amount), 0);
  const channels = usePlatformPaymentChannels();
  const current = open && (rows.find((inv) => inv.id === open.id) ?? open);
  const noMatches = term.length > 0 && unpaid.length === 0;
  const active = (channels.data ?? []).filter((c) => c.is_active);

  return (
    <div className="flex flex-col gap-6">
      <section className="app-hero rise p-5 sm:p-7">
        <div className="relative z-10 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
            <div className="min-w-0">
              <p className="app-eyebrow">
                <Wallet className="size-3.5" aria-hidden />
                Money in
              </p>
              <h1 className="app-page-title mt-2">Subscription payments</h1>
              <p className="mt-1.5 max-w-xl text-sm text-line-dim">
                Every GCash, Maya and cash payment owners send for their plan. Check the reference, confirm
                the money, and their venue starts right away.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <QuietLink to="/billing?tab=invoices">
                All invoices
                <ArrowRight className="size-3.5" aria-hidden />
              </QuietLink>
              <QuietLink to="/payment-channels">
                Payment channels
                <ArrowRight className="size-3.5" aria-hidden />
              </QuietLink>
            </div>
          </div>
          <dl className="grid max-w-xl grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
            <HeroStat label="Owner says paid" value={submitted.length} />
            <HeroStat label="To confirm" value={formatMoney(toConfirm.toFixed(2))} />
            <HeroStat label="Still unpaid" value={revenue.data ? formatMoney(revenue.data.unpaid) : "—"} />
          </dl>
        </div>
      </section>
      <section className="app-card p-4 sm:p-5">
        <SectionHead
          title="Where owners pay"
          description="The channels owners see on their Plan & billing page. Edit them under Payment channels."
          action={
            <QuietLink to="/payment-channels">
              Manage channels
              <ArrowRight className="size-3.5" aria-hidden />
            </QuietLink>
          }
        />
        {channels.isPending ? (
          <Skeleton className="h-20" />
        ) : channels.isError ? (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line/10 bg-court-deep/30 px-4 py-3 text-sm text-line-dim">
            Couldn't load the payment channels.
            <Button variant="secondary" size="sm" onClick={() => channels.refetch()}>
              Retry
            </Button>
          </div>
        ) : active.length === 0 ? (
          <p className="rounded-2xl border border-line/10 bg-court-deep/30 px-4 py-3 text-sm text-line-dim">
            No channel is on yet. Owners can choose a plan but can&apos;t pay for it until you add one under{" "}
            <Link to="/payment-channels" className="font-semibold text-accent underline underline-offset-4">
              Payment channels
            </Link>
            .
          </p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {active.map((c) => {
              const Icon = methodIcon[c.type] ?? Wallet;
              return (
                <li
                  key={c.id}
                  className="flex items-center gap-3 rounded-2xl border border-line/12 bg-court-deep/40 px-4 py-3"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-field/20 bg-field/10 text-success">
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{c.name}</p>
                    <p className="mt-0.5 truncate text-xs text-line-dim">
                      {[c.account_name, c.account_number].filter(Boolean).join(" · ") ||
                        (c.qr_image_url ? "Owners scan the QR code" : c.type_label)}
                    </p>
                  </div>
                  {c.qr_image_url && (
                    <img
                      src={c.qr_image_url}
                      alt={`${c.name} QR code`}
                      className="size-10 shrink-0 rounded-lg border border-line/10 bg-white object-contain p-0.5"
                    />
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <div className="mt-3 flex items-start gap-3 rounded-2xl border border-line/10 bg-court-deep/30 px-4 py-3">
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-signal-amber/25 bg-signal-amber/10 text-signal-amber">
            <Banknote className="size-4" aria-hidden />
          </span>
          <p className="text-xs leading-relaxed text-line-dim">
            <span className="font-semibold text-line">Cash</span> is always offered. Owners bring the invoice
            number and pay at the venue; record it here once you have the money.
          </p>
        </div>
      </section>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative sm:w-80">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
            aria-hidden
          />
          <Input
            type="search"
            aria-label="Search subscription payments"
            className="pl-9"
            placeholder="Venue, invoice or reference"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        {invoices.data && (
          <p aria-live="polite" className="text-xs text-line-dim">
            {unpaid.length} {unpaid.length === 1 ? "payment" : "payments"} in this view
          </p>
        )}
      </div>
      {invoices.error ? (
        <ErrorState message={invoices.error.message} onRetry={() => invoices.refetch()} />
      ) : invoices.isPending ? (
        <ListSkeleton />
      ) : noMatches ? (
        <div className="app-card flex flex-col items-center px-5 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-2xl border border-line/15 bg-court-raised/40 text-line-dim">
            <Search className="size-5" aria-hidden />
          </span>
          <p className="mt-4 text-base font-bold">No payments match</p>
          <p className="mt-1 max-w-sm text-sm text-line-dim">
            Try a venue name, invoice number or the reference on the owner&apos;s receipt.
          </p>
          <Button variant="secondary" className="mt-4" onClick={() => setQ("")}>
            Clear search
          </Button>
        </div>
      ) : unpaid.length === 0 ? (
        <div className="app-card flex flex-col items-center px-5 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-2xl border border-field/25 bg-field/10 text-success">
            <CheckCheck className="size-5" aria-hidden />
          </span>
          <p className="mt-4 text-base font-bold">Everything is paid</p>
          <p className="mt-1 max-w-sm text-sm text-line-dim">
            No venue is waiting on a plan payment. New owner payments appear here as soon as they choose a
            plan.
          </p>
        </div>
      ) : (
        <>
          {submitted.length > 0 && (
            <section>
              <SectionHead
                title="Owner payments to check"
                description="They say they paid by GCash, Maya or cash. Match the reference, then record it."
                count={submitted.length}
              />
              <ul className="grid gap-3 sm:grid-cols-2">
                {submitted.map((inv) => {
                  const method = inv.payment_method as InvoicePaymentMethod;
                  const Icon = methodIcon[method] ?? Wallet;
                  return (
                    <li key={inv.id}>
                      <article className="app-card relative h-full overflow-hidden p-4">
                        <div
                          aria-hidden
                          className="pointer-events-none absolute -top-10 -right-10 size-28 rounded-full bg-signal-amber/10 blur-2xl"
                        />
                        <div className="relative flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-2xs font-semibold tracking-[0.1em] text-line-dim uppercase">
                              {inv.invoice_number}
                            </p>
                            <h3 className="mt-1 truncate text-base font-bold">{inv.club_name}</h3>
                          </div>
                          <p className="shrink-0 text-right text-lg font-extrabold font-condensed tabular-nums">
                            {formatMoney(inv.amount)}
                          </p>
                        </div>
                        <div className="relative mt-3 flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-signal-amber/30 bg-signal-amber/10 px-2.5 py-1 text-xs font-semibold text-signal-amber">
                            <Icon className="size-3.5" aria-hidden />
                            {methodLabels[method] ?? inv.payment_method}
                          </span>
                          <span className="max-w-full truncate rounded-full border border-line/12 bg-court-raised/40 px-2.5 py-1 font-mono text-[0.7rem] text-line-dim">
                            {inv.payment_reference ?? "No reference"}
                          </span>
                        </div>
                        <div className="relative mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line/10 pt-3">
                          <p className="text-xs text-line-dim">
                            {inv.status === "overdue" ? "Overdue" : "Awaiting confirmation"} · issued{" "}
                            {formatDateShort(inv.issued_at, TZ)}
                          </p>
                          <Button size="sm" variant="primary" onClick={() => setOpen(inv)}>
                            Review
                          </Button>
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {waiting.length > 0 && (
            <section>
              <SectionHead
                title="Other unpaid invoices"
                description="No payment sent yet. Record one here if the owner pays in person."
                count={waiting.length}
              />
              <ul className="app-card divide-y divide-line/10 overflow-hidden">
                {waiting.map((inv) => (
                  <li key={inv.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{inv.club_name}</p>
                      <p className="mt-0.5 text-xs text-line-dim">
                        {inv.invoice_number} · due {formatDateShort(inv.due_at, TZ)}
                        {inv.status === "overdue" && <span className="text-signal-amber"> · overdue</span>}
                      </p>
                    </div>
                    <p className="text-base font-bold font-condensed tabular-nums">
                      {formatMoney(inv.amount)}
                    </p>
                    <Button size="sm" variant="secondary" onClick={() => setOpen(inv)}>
                      Record
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}{" "}
      <Sheet
        open={!!current}
        onClose={() => setOpen(null)}
        title={current ? current.invoice_number : ""}
        guide="Invoice"
      >
        {current && <InvoicePanel inv={current} onChanged={setOpen} />}
      </Sheet>
    </div>
  );
}
