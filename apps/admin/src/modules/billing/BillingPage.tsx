import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  ArrowLeft,
  Building2,
  CalendarClock,
  Check,
  CreditCard,
  Flag,
  Minus,
  Plus,
  Receipt,
  Search,
  Wallet,
  X,
} from "lucide-react";
import type {
  AdminInvoiceRow,
  AdminPlan,
  AdminSubscriptionRow,
  InvoicePaymentMethod,
  SubscriptionPlanInput,
  SubscriptionStatus,
} from "@courtflex/api";
import {
  ApiError,
  formatDateShort,
  formatMoney,
  useAdminInvoices,
  useAdminPlans,
  useAdminRevenue,
  useAdminSubscriptions,
  useChangePlan,
  useDeleteSubscriptionPlan,
  useEndTrial,
  useExtendTrial,
  useMarkInvoicePaid,
  usePlatformPaymentChannels,
  useSaveSubscriptionPlan,
  useVoidInvoice,
} from "@courtflex/api";
import {
  Button,
  cn,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Segmented,
  Select,
  Sheet,
  Skeleton,
  SubscriptionStatusBadge,
  Tabs,
  Textarea,
  useToast,
} from "@courtflex/ui";
import { HeroStat } from "../../shared/detail";
import { Pager, paginate, usePageParam } from "../../shared/pagination";
import { ListRow, ListSkeleton, RowAside } from "../../shared/rows";
import { TZ } from "../../shared/time";

type Tab = "subscriptions" | "invoices" | "plans";

export function BillingPage() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get("tab") ?? "subscriptions") as Tab;
  const revenue = useAdminRevenue();
  const rev = revenue.data;
  return (
    <div className="flex flex-col gap-6">
      <section className="app-hero rise p-5 sm:p-7">
        <div className="relative z-10 flex flex-col gap-5">
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
            <div className="min-w-0">
              <p className="app-eyebrow">
                <Receipt className="size-3.5" aria-hidden />
                Revenue engine
              </p>
              <h1 className="app-page-title mt-2">Billing</h1>
              <p className="mt-1.5 text-sm text-line-dim">
                What every venue pays CourtFlex: their plan, trial, invoices and payments.
              </p>
            </div>
            <div className="flex flex-col items-start gap-2 sm:items-end">
              {rev && (
                <p className="app-kicker">
                  <Building2 className="size-3.5" aria-hidden />
                  {rev.paying_venues} paying · {rev.trialing_venues} on trial
                </p>
              )}
              <Link
                to="/subscription-payments"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-line/25 bg-court-raised/45 px-3.5 text-sm font-semibold text-line transition-[background-color,border-color] duration-200 hover:border-line/40 hover:bg-court-raised"
              >
                <Wallet className="size-3.5" aria-hidden />
                Check owner payments
              </Link>
            </div>
          </div>
          <dl className="grid max-w-md grid-cols-3 gap-2 sm:gap-3">
            <HeroStat label="Monthly revenue" value={rev ? formatMoney(rev.mrr) : "—"} />
            <HeroStat label="Unpaid" value={rev ? formatMoney(rev.unpaid) : "—"} />
            <HeroStat label="Overdue" value={rev ? formatMoney(rev.overdue) : "—"} />
          </dl>
        </div>
      </section>
      <Tabs<Tab>
        label="Billing"
        value={tab}
        onChange={(t) => setParams({ tab: t })}
        items={[
          { value: "subscriptions", label: "Subscriptions" },
          { value: "invoices", label: "Invoices" },
          { value: "plans", label: "Plans" },
        ]}
      >
        {(t) =>
          t === "subscriptions" ? <SubscriptionsTab /> : t === "invoices" ? <InvoicesTab /> : <PlansTab />
        }
      </Tabs>
    </div>
  );
}

/** Search box whose text is kept in the address (?q=), debounced. */
function useSearch() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [search, setSearch] = useState(q.trim());
  useEffect(() => {
    const t = setTimeout(() => setSearch(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const current = params.get("q") ?? "";
  useEffect(() => {
    if (search === current) return;
    setParams(
      () => {
        // From the address as it is now, so quick changes in a row don't undo each other.
        const p = new URLSearchParams(window.location.search);
        if (search) p.set("q", search);
        else p.delete("q");
        p.delete("page");
        return p;
      },
      { replace: true },
    );
  }, [search, current, setParams]);
  const status = params.get("status") ?? "";
  const setStatus = (s: string) =>
    setParams(() => {
      // From the address as it is now, so quick changes in a row don't undo each other.
      const p = new URLSearchParams(window.location.search);
      if (s) p.set("status", s);
      else p.delete("status");
      p.delete("page");
      return p;
    });
  /** Clears the search and status, but keeps the open tab. */
  const clear = () => {
    setQ("");
    setSearch("");
    setParams(
      () => {
        const p = new URLSearchParams(window.location.search);
        p.delete("q");
        p.delete("status");
        p.delete("page");
        return p;
      },
      { replace: true },
    );
  };
  return { q, setQ, search, status, setStatus, clear };
}

function SearchBox({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="relative sm:w-80">
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
        aria-hidden
      />
      <Input
        type="search"
        aria-label={label}
        className="pl-9"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

// ── Subscriptions ─────────────────────────────────────────

/** Counts per status, for the filter's own labels while a filter is on. */
function tallyBy<T extends { status: string }>(rows: T[], keys: readonly string[]) {
  const counts: Record<string, number> = { "": rows.length };
  for (const k of keys) if (k) counts[k] = 0;
  for (const r of rows) counts[r.status] = (counts[r.status] ?? 0) + 1;
  return counts;
}

const subscriptionFilters = [
  { value: "", label: "All" },
  { value: "trialing", label: "Trial" },
  { value: "active", label: "Active" },
  { value: "past_due", label: "Past due" },
  { value: "expired", label: "Expired" },
] as const;
const subscriptionFilterValues = subscriptionFilters.map((o) => o.value);

/** Filter value to how it reads after a dash on the results line. */
const termWords = (term: "month" | "year") => (term === "year" ? "a year" : "a month");

const statusWords: Record<string, string> = {
  trialing: "on trial",
  active: "active",
  past_due: "past due",
  grace_period: "in grace",
  suspended: "suspended",
  cancelled: "cancelled",
  expired: "expired",
};

/** A venue's monogram takes the colour of where its subscription stands. */
const subscriptionTone: Record<SubscriptionStatus, string> = {
  active: "border-field/25 bg-field/10 text-success",
  trialing: "border-signal-amber/30 bg-signal-amber/10 text-signal-amber",
  past_due: "border-signal-red/25 bg-signal-red/8 text-signal-red",
  grace_period: "border-signal-amber/30 bg-signal-amber/10 text-signal-amber",
  suspended: "border-signal-red/25 bg-signal-red/8 text-signal-red",
  cancelled: "border-line/15 bg-court-raised/40 text-line-dim",
  expired: "border-line/15 bg-court-raised/40 text-line-dim",
};

function ClearFilters({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="tap inline-flex items-center gap-1.5 rounded-full border border-line/15 px-3 py-1 text-xs font-semibold text-line-dim transition hover:border-line/30 hover:text-line"
    >
      <X className="size-3.5" aria-hidden />
      Clear filters
    </button>
  );
}

function SubscriptionRow({
  sub,
  onOpen,
}: {
  sub: AdminSubscriptionRow;
  onOpen: (s: AdminSubscriptionRow) => void;
}) {
  const due = Number(sub.amount_due) > 0;
  return (
    <ListRow
      onClick={() => onOpen(sub)}
      actionLabel={`Manage ${sub.club_name}'s subscription`}
      name={sub.club_name}
      tone={subscriptionTone[sub.status]}
      badge={<SubscriptionStatusBadge status={sub.status} />}
      rail={sub.overdue}
      meta={
        <>
          {sub.plan.name} · {formatMoney(sub.plan.price)} {termWords(sub.billing_interval)}
        </>
      }
      sub={periodText(sub)}
      aside={
        <RowAside label={sub.overdue ? "Overdue" : "Owed"}>
          {due ? formatMoney(sub.amount_due) : "Nothing"}
        </RowAside>
      }
    />
  );
}

function SubscriptionsTab() {
  const f = useSearch();
  const list = useAdminSubscriptions({ q: f.search, status: f.status });
  // A second, unfiltered read keeps the filter's counts true while a filter is on.
  const all = useAdminSubscriptions({ q: "", status: "" });
  const counts = useMemo(() => (all.data ? tallyBy(all.data, subscriptionFilterValues) : null), [all.data]);
  const statusOptions = subscriptionFilters.map((o) => ({
    ...o,
    label: counts ? `${o.label} (${counts[o.value] ?? 0})` : o.label,
  }));
  const [open, setOpen] = useState<AdminSubscriptionRow | null>(null);
  // Keep the open panel in step with the list after a change.
  // Stay open after a change, even if the change moves it out of a filtered list.
  const current = open && (list.data?.find((s) => s.id === open.id) ?? open);
  const shown = list.data?.length ?? 0;
  const filtered = Boolean(f.status || f.search);
  const { page, setPage } = usePageParam();
  const paged = paginate(list.data ?? [], page);
  return (
    <div className="mt-6 flex flex-col gap-5">
      <div className="app-card flex flex-col gap-4 p-4 sm:flex-row sm:items-end">
        <SearchBox
          label="Search subscriptions"
          placeholder="Venue or owner email"
          value={f.q}
          onChange={f.setQ}
        />
        <Field label="Status" className="sm:w-56">
          {(p) => (
            <Select {...p} value={f.status} onChange={(e) => f.setStatus(e.target.value)}>
              {statusOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="text-xs text-line-dim">
          {list.error
            ? ""
            : list.isPending
              ? "Loading subscriptions…"
              : `${shown} ${shown === 1 ? "subscription" : "subscriptions"}${
                  f.status ? ` · ${statusWords[f.status] ?? f.status}` : ""
                }`}
        </p>
        {filtered && <ClearFilters onClick={f.clear} />}
      </div>

      {list.error ? (
        <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
      ) : list.isPending ? (
        <ListSkeleton />
      ) : shown === 0 ? (
        <EmptyState
          title="No subscriptions match"
          body={
            filtered
              ? "Nothing matches this search and status. Clear the filters to see every venue."
              : "No venue has a subscription yet."
          }
          action={
            filtered ? (
              <Button variant="secondary" onClick={f.clear}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <ul className="app-card divide-y divide-line/10 overflow-hidden">
            {paged.visible.map((s) => (
              <SubscriptionRow key={s.id} sub={s} onOpen={setOpen} />
            ))}
          </ul>
          <Pager
            page={paged.page}
            pages={paged.pages}
            total={shown}
            from={paged.from}
            to={paged.to}
            unit="subscriptions"
            onPage={setPage}
            label="Subscription pages"
          />
        </>
      )}

      <Sheet
        open={!!current}
        onClose={() => setOpen(null)}
        title={current ? `${current.club_name}: subscription` : ""}
        guide="Subscription"
      >
        {current && <SubscriptionPanel key={current.id} sub={current} onChanged={setOpen} />}
      </Sheet>
    </div>
  );
}

function periodText(r: AdminSubscriptionRow) {
  if (r.status === "trialing")
    return r.trial_ends_at
      ? `Trial ends ${formatDateShort(r.trial_ends_at, TZ)} (${r.trial_days_left} ${r.trial_days_left === 1 ? "day" : "days"} left)`
      : "Trial starts when the venue is approved";
  if (r.current_period_ends_at)
    return r.status === "active"
      ? `Renews ${formatDateShort(r.current_period_ends_at, TZ)}`
      : `Ended ${formatDateShort(r.current_period_ends_at, TZ)}`;
  return "None";
}

function SubscriptionPanel({
  sub,
  onChanged,
}: {
  sub: AdminSubscriptionRow;
  onChanged: (s: AdminSubscriptionRow) => void;
}) {
  const toast = useToast();
  const plans = useAdminPlans();
  const extend = useExtendTrial(sub.id);
  const change = useChangePlan(sub.id);
  const end = useEndTrial(sub.id);
  const [view, setView] = useState<"details" | "extend" | "plan" | "end">("details");
  const [days, setDays] = useState("7");
  const [reason, setReason] = useState("");
  const [plan, setPlan] = useState("");
  const [planReason, setPlanReason] = useState("");
  const [planMissing, setPlanMissing] = useState(false);
  const [endReason, setEndReason] = useState("");
  const extendErr = extend.error instanceof ApiError ? extend.error : null;
  const changeErr = change.error instanceof ApiError ? change.error : null;
  const endErr = end.error instanceof ApiError ? end.error : null;
  const canExtend = sub.status === "trialing" && !!sub.trial_ends_at;
  const canEnd = canExtend;
  const planError = planMissing ? "Choose a new plan first." : changeErr?.field("plan_code");
  const back = (
    <button
      type="button"
      onClick={() => setView("details")}
      className="inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-line-dim transition-colors hover:text-line"
    >
      <ArrowLeft className="size-3.5" aria-hidden />
      Subscription details
    </button>
  );
  return (
    <div className="flex flex-col gap-6">
      {view === "details" ? (
        <>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-line-dim">Plan</dt>
              <dd className="mt-0.5 font-semibold">
                {sub.plan.name}, {formatMoney(sub.plan.price)} {termWords(sub.billing_interval)}
              </dd>
            </div>
            <div>
              <dt className="text-line-dim">Status</dt>
              <dd className="mt-0.5">
                <SubscriptionStatusBadge status={sub.status} />
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-line-dim">Trial or period</dt>
              <dd className="mt-0.5">{periodText(sub)}</dd>
            </div>
            <div className="col-span-2">
              <dt className="text-line-dim">Owner</dt>
              <dd className="mt-0.5 break-all">
                {sub.owner ? (
                  <>
                    {sub.owner.name} <span className="text-line-dim">· {sub.owner.email}</span>
                  </>
                ) : (
                  "No owner linked"
                )}
              </dd>
            </div>
          </dl>
          <Link
            to={`/venues/${sub.club_id}`}
            className="-mt-4 w-fit text-sm font-semibold text-accent underline underline-offset-4"
          >
            Open the venue
          </Link>

          <div className="border-t border-line/10 pt-5">
            <p className="app-kicker">Actions</p>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setView("plan")}
                className="app-card flex flex-col p-4 text-left transition-colors hover:border-ball/35"
              >
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <CreditCard className="size-4 text-accent" aria-hidden />
                  Change plan
                </span>
                <span className="mt-1.5 text-xs leading-relaxed text-line-dim">
                  {sub.status === "trialing"
                    ? "Pick the plan to bill this venue on. Its free trial ends now and billing starts today."
                    : "Move this venue to another plan. The new limits apply now; the price applies from the next invoice."}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setView("extend")}
                disabled={!canExtend}
                className="app-card flex flex-col p-4 text-left transition-colors hover:border-ball/35 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:border-line/10"
              >
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <CalendarClock className="size-4 text-signal-amber" aria-hidden />
                  Extend trial
                </span>
                <span className="mt-1.5 text-xs leading-relaxed text-line-dim">
                  {canExtend
                    ? `${sub.trial_days_left} ${sub.trial_days_left === 1 ? "day" : "days"} left. Add more time before the trial ends.`
                    : "Only venues on an active trial can have it extended."}
                </span>
              </button>
              {sub.status === "trialing" && (
                <button
                  type="button"
                  onClick={() => setView("end")}
                  disabled={!canEnd}
                  className="app-card flex flex-col p-4 text-left transition-colors hover:border-signal-red/40 disabled:cursor-not-allowed disabled:opacity-55 disabled:hover:border-line/10"
                >
                  <span className="flex items-center gap-2 text-sm font-semibold">
                    <Flag className="size-4 text-signal-red" aria-hidden />
                    End trial now
                  </span>
                  <span className="mt-1.5 text-xs leading-relaxed text-line-dim">
                    {canEnd
                      ? "Stop the trial today. The venue becomes read-only until its owner chooses a plan."
                      : "The trial starts when the venue is approved."}
                  </span>
                </button>
              )}
            </div>
          </div>
        </>
      ) : view === "extend" ? (
        <div className="flex flex-col gap-4">
          {back}
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              extend.mutate(
                { days: Number(days), reason: reason.trim() },
                {
                  onSuccess: (r) => {
                    onChanged(r);
                    toast({ tone: "success", message: `Extended ${sub.club_name}'s trial by ${days} days.` });
                    setReason("");
                    setView("details");
                  },
                },
              );
            }}
          >
            <h3 className="text-lg font-expanded">Extend the trial</h3>
            {canExtend ? (
              <>
                <Field label="Extend by" error={extendErr?.field("days")}>
                  {(p) => (
                    <Select {...p} value={days} onChange={(e) => setDays(e.target.value)}>
                      {[3, 7, 14, 30].map((d) => (
                        <option key={d} value={d}>
                          {d} days
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <Field
                  label="Reason"
                  hint="At least 10 characters. Recorded in the audit log."
                  error={extendErr?.field("reason")}
                >
                  {(p) => (
                    <Textarea {...p} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />
                  )}
                </Field>
                {extendErr && !extendErr.field("days") && !extendErr.field("reason") && (
                  <p role="alert" className="text-sm text-signal-red">
                    {extendErr.message}
                  </p>
                )}
                <Button type="submit" variant="primary" className="w-fit" loading={extend.isPending}>
                  Extend trial
                </Button>
              </>
            ) : (
              <p className="text-sm text-line-dim">
                {sub.status === "trialing"
                  ? "The trial starts when the venue is approved."
                  : "Only venues on a trial can have it extended."}
              </p>
            )}
          </form>
        </div>
      ) : view === "end" ? (
        <div className="flex flex-col gap-4">
          {back}
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              end.mutate(
                { reason: endReason.trim() || undefined },
                {
                  onSuccess: (r) => {
                    onChanged(r);
                    toast({
                      tone: "success",
                      message: `Ended ${sub.club_name}'s trial. The venue is read-only until a plan is paid.`,
                    });
                    setEndReason("");
                    setView("details");
                  },
                },
              );
            }}
          >
            <h3 className="text-lg font-expanded">End the trial now</h3>
            <p className="rounded-2xl border border-signal-amber/40 bg-signal-amber/10 p-4 text-sm leading-relaxed">
              {sub.club_name}&apos;s free trial ends today. The venue becomes read-only: bookings and records
              stay visible, and nothing is billed. The owner chooses and pays for a plan on their Plan &
              billing page, and it starts once you record the payment.
            </p>
            <Field label="Reason (optional)" hint="Recorded in the audit log.">
              {(p) => <Input {...p} value={endReason} onChange={(e) => setEndReason(e.target.value)} />}
            </Field>
            {endErr && (
              <p role="alert" className="text-sm text-signal-red">
                {endErr.message}
              </p>
            )}
            <Button type="submit" variant="danger" className="w-fit" loading={end.isPending}>
              End trial now
            </Button>
          </form>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {back}
          <form
            noValidate
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!plan) {
                setPlanMissing(true);
                return;
              }
              change.mutate(
                { plan_code: plan, reason: planReason.trim() || undefined },
                {
                  onSuccess: (r) => {
                    onChanged(r);
                    toast({
                      tone: "success",
                      message:
                        sub.status === "trialing"
                          ? `Moved ${sub.club_name} to ${r.plan.name}. The trial ended and its first invoice is ready.`
                          : `Moved ${sub.club_name} to ${r.plan.name}.`,
                    });
                    setPlan("");
                    setPlanReason("");
                    setView("details");
                  },
                },
              );
            }}
          >
            <h3 className="text-lg font-expanded">Change plan</h3>
            <Field label="New plan" error={planError}>
              {(p) => (
                <Select
                  {...p}
                  value={plan}
                  onChange={(e) => {
                    setPlan(e.target.value);
                    setPlanMissing(false);
                  }}
                >
                  <option value="">Choose a plan</option>
                  {plans.data
                    ?.filter((x) => x.offered && (x.code !== sub.plan.code || sub.status === "trialing"))
                    .map((x) => (
                      <option key={x.code} value={x.code}>
                        {x.name}, {formatMoney(x.price)} {termWords(x.billing_interval)}
                      </option>
                    ))}
                </Select>
              )}
            </Field>
            <Field label="Reason (optional)">
              {(p) => <Input {...p} value={planReason} onChange={(e) => setPlanReason(e.target.value)} />}
            </Field>
            {changeErr && !changeErr.field("plan_code") && (
              <p role="alert" className="text-sm text-signal-red">
                {changeErr.message}
              </p>
            )}
            <p className="text-xs text-line-dim">
              {sub.status === "trialing"
                ? `This ends the free trial. The venue becomes Active and its first invoice covers ${sub.billing_interval === "year" ? "one year" : "one month"} from today.`
                : "The new plan's limits apply now. Its price applies from the next invoice."}
            </p>
            <Button type="submit" className="w-fit" loading={change.isPending}>
              Change plan
            </Button>
          </form>
        </div>
      )}
    </div>
  );
}

// ── Invoices ──────────────────────────────────────────────

const invoiceTone: Record<string, string> = {
  paid: "border-field/60 text-success",
  issued: "border-line/60 text-line",
  overdue: "border-dashed border-signal-amber text-signal-amber",
  void: "border-line-faint text-line-dim",
  draft: "border-line-faint text-line-dim",
};
const invoiceLabel: Record<string, string> = {
  paid: "Paid",
  issued: "Unpaid",
  overdue: "Overdue",
  void: "Void",
  draft: "Draft",
};
export const methodLabels: Record<InvoicePaymentMethod, string> = {
  gcash: "GCash",
  maya: "Maya",
  bank_transfer: "Bank transfer",
  cash: "Cash",
  qrph: "QR Ph",
  other: "Other",
};

function InvoiceBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-full border px-2.5 text-xs font-semibold",
        invoiceTone[status],
      )}
    >
      {invoiceLabel[status] ?? status}
    </span>
  );
}

/** A monogram's tint for an invoice: green when paid, amber when it waits on money. */
const invoiceFill: Record<string, string> = {
  paid: "border-field/25 bg-field/10 text-success",
  issued: "border-line/20 bg-court-raised/40 text-line",
  overdue: "border-signal-amber/30 bg-signal-amber/10 text-signal-amber",
  void: "border-line/15 bg-court-raised/40 text-line-dim",
  draft: "border-line/15 bg-court-raised/40 text-line-dim",
};

const invoiceFilters = [
  { value: "", label: "All" },
  { value: "overdue", label: "Overdue" },
  { value: "issued", label: "Unpaid" },
  { value: "paid", label: "Paid" },
  { value: "void", label: "Void" },
] as const;
const invoiceFilterValues = invoiceFilters.map((o) => o.value);

function InvoiceRow({ inv, onOpen }: { inv: AdminInvoiceRow; onOpen: (i: AdminInvoiceRow) => void }) {
  return (
    <ListRow
      onClick={() => onOpen(inv)}
      actionLabel={`Open ${inv.invoice_number}`}
      name={inv.invoice_number}
      tone={invoiceFill[inv.status] ?? "border-line/20 bg-court-raised/40 text-line"}
      badge={<InvoiceBadge status={inv.status} />}
      rail={inv.status === "overdue"}
      meta={inv.club_name}
      sub={
        <>
          Issued {formatDateShort(inv.issued_at, TZ)} · due {formatDateShort(inv.due_at, TZ)}
          {inv.paid_at && <> · paid {formatDateShort(inv.paid_at, TZ)}</>}
        </>
      }
      aside={<RowAside label="Amount">{formatMoney(inv.amount)}</RowAside>}
    />
  );
}

function InvoicesTab() {
  const f = useSearch();
  const list = useAdminInvoices({ q: f.search, status: f.status });
  // A second, unfiltered read keeps the filter's counts true while a filter is on.
  const all = useAdminInvoices({ q: "", status: "" });
  const counts = useMemo(() => (all.data ? tallyBy(all.data, invoiceFilterValues) : null), [all.data]);
  const statusOptions = invoiceFilters.map((o) => ({
    ...o,
    label: counts ? `${o.label} (${counts[o.value] ?? 0})` : o.label,
  }));
  const [open, setOpen] = useState<AdminInvoiceRow | null>(null);
  const current = open && (list.data?.find((i) => i.id === open.id) ?? open);
  const shown = list.data?.length ?? 0;
  const filtered = Boolean(f.status || f.search);
  const { page, setPage } = usePageParam();
  const paged = paginate(list.data ?? [], page);
  return (
    <div className="mt-6 flex flex-col gap-5">
      <div className="app-card flex flex-col gap-4 p-4 sm:flex-row sm:items-end">
        <SearchBox
          label="Search invoices"
          placeholder="Venue or invoice number"
          value={f.q}
          onChange={f.setQ}
        />
        <Field label="Status" className="sm:w-56">
          {(p) => (
            <Select {...p} value={f.status} onChange={(e) => f.setStatus(e.target.value)}>
              {statusOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>

      <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="text-xs text-line-dim">
          {list.error
            ? ""
            : list.isPending
              ? "Loading invoices…"
              : `${shown} ${shown === 1 ? "invoice" : "invoices"}${
                  f.status ? ` · ${(invoiceLabel[f.status] ?? f.status).toLowerCase()}` : ""
                }`}
        </p>
        {filtered && <ClearFilters onClick={f.clear} />}
      </div>

      {list.error ? (
        <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
      ) : list.isPending ? (
        <ListSkeleton />
      ) : shown === 0 ? (
        <EmptyState
          title="No invoices match"
          body={
            filtered
              ? "Nothing matches this search and status. Clear the filters to see every invoice."
              : "No invoices have been issued yet. They appear here when a trial ends."
          }
          action={
            filtered ? (
              <Button variant="secondary" onClick={f.clear}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <ul className="app-card divide-y divide-line/10 overflow-hidden">
            {paged.visible.map((i) => (
              <InvoiceRow key={i.id} inv={i} onOpen={setOpen} />
            ))}
          </ul>
          <Pager
            page={paged.page}
            pages={paged.pages}
            total={shown}
            from={paged.from}
            to={paged.to}
            unit="invoices"
            onPage={setPage}
            label="Invoice pages"
          />
        </>
      )}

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

export function InvoicePanel({
  inv,
  onChanged,
}: {
  inv: AdminInvoiceRow;
  onChanged: (i: AdminInvoiceRow) => void;
}) {
  const toast = useToast();
  const pay = useMarkInvoicePaid(inv.id);
  const voidIt = useVoidInvoice(inv.id);
  // Only the channels the Super Admin has turned on can be recorded against an invoice.
  const channels = usePlatformPaymentChannels();
  const offered = (channels.data ?? []).filter((c) => c.is_active);
  const submitted = (inv.payment_method ?? "") as InvoicePaymentMethod;
  const [chosen, setChosen] = useState<InvoicePaymentMethod | null>(null);
  const preferred = offered.some((c) => c.type === submitted) ? submitted : (offered[0]?.type ?? null);
  const method = chosen && offered.some((c) => c.type === chosen) ? chosen : preferred;
  const [reference, setReference] = useState(inv.payment_reference ?? "");
  const [reason, setReason] = useState("");
  const payErr = pay.error instanceof ApiError ? pay.error : null;
  const voidErr = voidIt.error instanceof ApiError ? voidIt.error : null;
  const unpaid = inv.status === "issued" || inv.status === "overdue";
  return (
    <div className="flex flex-col gap-8">
      <dl className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <dt className="text-line-dim">Venue</dt>
          <dd className="mt-0.5 font-semibold">{inv.club_name}</dd>
        </div>
        <div>
          <dt className="text-line-dim">Amount</dt>
          <dd className="mt-0.5 text-lg font-condensed">
            {formatMoney(inv.amount)}
            {inv.billing_interval && (
              <span className="ml-1 text-xs font-normal text-line-dim">
                /{inv.billing_interval === "year" ? "year" : "month"}
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-line-dim">Issued</dt>
          <dd className="mt-0.5">{formatDateShort(inv.issued_at, TZ)}</dd>
        </div>
        <div>
          <dt className="text-line-dim">Due</dt>
          <dd className="mt-0.5">{formatDateShort(inv.due_at, TZ)}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-line-dim">Status</dt>
          <dd className="mt-0.5">
            <InvoiceBadge status={inv.status} />
            {inv.status === "paid" && inv.paid_at && (
              <span className="mt-1 block">
                Paid {formatDateShort(inv.paid_at, TZ)}
                {inv.payment_method &&
                  ` by ${methodLabels[inv.payment_method as InvoicePaymentMethod] ?? inv.payment_method}`}
                {inv.payment_reference && `, reference ${inv.payment_reference}`}
              </span>
            )}
            {inv.status === "void" && inv.void_reason && (
              <span className="mt-1 block">Reason: {inv.void_reason}</span>
            )}
            {unpaid && inv.payment_method && (
              <span className="mt-1 block">
                The owner paid by {methodLabels[submitted] ?? inv.payment_method}
                {inv.payment_reference && `, reference ${inv.payment_reference}`}. Check it, then record the
                payment.
              </span>
            )}
          </dd>
        </div>
      </dl>

      {unpaid && (
        <form
          noValidate
          className="flex flex-col gap-4 border-t court-line pt-6"
          onSubmit={(e) => {
            e.preventDefault();
            if (method === null) return;
            pay.mutate(
              { method, reference: reference.trim() || undefined },
              {
                onSuccess: (r) => {
                  onChanged(r);
                  toast({ tone: "success", message: `Recorded payment for ${inv.invoice_number}.` });
                },
              },
            );
          }}
        >
          <h3 className="text-lg font-expanded">Record payment</h3>
          {method === null ? (
            <div className="rounded-2xl border border-signal-amber/30 bg-signal-amber/[0.06] px-4 py-3 text-sm">
              No payment channel is active, so this payment can&apos;t be recorded yet.{" "}
              <Link to="/payment-channels" className="font-semibold text-accent underline underline-offset-4">
                Add a payment channel
              </Link>
              .
            </div>
          ) : (
            <>
              <Segmented<InvoicePaymentMethod>
                label="Paid by"
                value={method}
                onChange={setChosen}
                options={offered.map((c) => ({ value: c.type, label: c.name }))}
              />
              {method !== "cash" && (
                <Field label="Reference number" error={payErr?.field("reference")}>
                  {(p) => <Input {...p} value={reference} onChange={(e) => setReference(e.target.value)} />}
                </Field>
              )}
              {payErr && !payErr.field("reference") && !payErr.field("method") && (
                <p role="alert" className="text-sm text-signal-red">
                  {payErr.message}
                </p>
              )}
              <Button type="submit" variant="primary" className="w-fit" loading={pay.isPending}>
                Record {formatMoney(inv.amount)} payment
              </Button>
            </>
          )}
        </form>
      )}

      {unpaid && (
        <form
          noValidate
          className="flex flex-col gap-4 border-t court-line pt-6"
          onSubmit={(e) => {
            e.preventDefault();
            voidIt.mutate(
              { reason: reason.trim() },
              {
                onSuccess: (r) => {
                  onChanged(r);
                  toast({ tone: "success", message: `Voided ${inv.invoice_number}.` });
                },
              },
            );
          }}
        >
          <h3 className="text-lg font-expanded">Void this invoice</h3>
          <p className="-mt-2 text-sm text-line-dim">
            For a bill sent by mistake. It stays on record, marked void.
          </p>
          <Field label="Reason" hint="At least 10 characters." error={voidErr?.field("reason")}>
            {(p) => <Textarea {...p} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />}
          </Field>
          {voidErr && !voidErr.field("reason") && (
            <p role="alert" className="text-sm text-signal-red">
              {voidErr.message}
            </p>
          )}
          <Button type="submit" variant="danger" className="w-fit" loading={voidIt.isPending}>
            Void invoice
          </Button>
        </form>
      )}
    </div>
  );
}

// ── Plans ─────────────────────────────────────────────────

const emptyPlan: SubscriptionPlanInput = {
  name: "",
  price: "",
  limits: { courts: 3, staff: 3 },
  features: { open_play: true, tournaments: false, reports: false },
  offered: true,
};

const planFeatures: Array<{ key: keyof SubscriptionPlanInput["features"]; label: string }> = [
  { key: "open_play", label: "Open play sessions" },
  { key: "tournaments", label: "Tournaments" },
  { key: "reports", label: "Advanced reports" },
];

function PlansTab() {
  const plans = useAdminPlans();
  const [editing, setEditing] = useState<AdminPlan | "new" | null>(null);
  const [deleting, setDeleting] = useState<AdminPlan | null>(null);
  if (plans.isPending)
    return (
      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-busy="true">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-72 rounded-md" />
        ))}
      </div>
    );
  if (plans.error) return <ErrorState message={plans.error.message} onRetry={() => plans.refetch()} />;
  return (
    <div className="mt-6 flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-line-dim">
          Limits apply to venues on the plan right away. A new price applies from each venue's next invoice.
        </p>
        <Button onClick={() => setEditing("new")}>
          <Plus className="size-4" aria-hidden />
          New plan
        </Button>
      </div>
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {plans.data.map((p) => (
          <li
            key={p.code}
            className={cn("app-card flex flex-col p-5", !p.offered && "border-dashed border-line-faint/80")}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-lg font-bold tracking-[-0.02em]">{p.name}</h3>
                <p className="mt-1.5 text-2xl leading-none font-condensed tabular-nums">
                  {formatMoney(p.price)}
                  <span className="ml-1 text-xs font-normal text-line-dim">
                    {termWords(p.billing_interval)}
                  </span>
                </p>
              </div>
              <span className={cn("app-kicker", !p.offered && "text-line-dim")}>
                {p.offered ? "Offered" : "Retired"}
              </span>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-2">
              {(
                [
                  ["Courts", p.limits.courts],
                  ["Staff accounts", p.limits.staff],
                ] as const
              ).map(([label, value]) => (
                <div key={label} className="rounded-xl border border-line/10 bg-court-deep/40 px-3 py-2">
                  <dt className="text-2xs font-semibold tracking-[0.09em] text-line-dim uppercase">
                    {label}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold tabular-nums">{value ?? "No limit"}</dd>
                </div>
              ))}
            </dl>

            <ul className="mt-4 flex flex-1 flex-col gap-1.5 text-sm">
              {planFeatures.map((f) => {
                const included = p.features[f.key];
                return (
                  <li key={f.key} className={cn("flex items-center gap-2", !included && "text-line-dim")}>
                    {included ? (
                      <Check className="size-4 shrink-0 text-success" aria-hidden />
                    ) : (
                      <Minus className="size-4 shrink-0 text-line-faint" aria-hidden />
                    )}
                    {f.label}
                    <span className="sr-only">{included ? "included" : "not included"}</span>
                  </li>
                );
              })}
            </ul>

            <div className="mt-4 flex items-center justify-between gap-3 border-t border-line/10 pt-4">
              <p className="text-xs text-line-dim">
                {p.venues} {p.venues === 1 ? "venue" : "venues"} on this plan
              </p>
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="ghost"
                  aria-label={`Delete ${p.name}`}
                  onClick={() => setDeleting(p)}
                >
                  Delete
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label={`Edit ${p.name}`}
                  onClick={() => setEditing(p)}
                >
                  Edit
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <Sheet
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing === "new" ? "New plan" : editing ? `Edit ${editing.name}` : ""}
        guide="Plan"
      >
        {editing && (
          <PlanForm
            key={editing === "new" ? "new" : editing.code}
            plan={editing === "new" ? undefined : editing}
            onDone={() => setEditing(null)}
          />
        )}
      </Sheet>
      <Sheet
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title={deleting ? `Delete the ${deleting.name} plan?` : ""}
      >
        {deleting && <DeletePlanForm key={deleting.code} plan={deleting} onDone={() => setDeleting(null)} />}
      </Sheet>
    </div>
  );
}

/** Deletes a plan no venue has used. A reason stays in the audit log. */
function DeletePlanForm({ plan, onDone }: { plan: AdminPlan; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const remove = useDeleteSubscriptionPlan(plan.code);
  const toast = useToast();
  const reasonError = remove.error instanceof ApiError ? remove.error.field("reason") : undefined;
  const otherError = remove.error && !reasonError ? remove.error.message : null;
  const close = () => {
    remove.reset();
    onDone();
  };
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        remove.mutate(
          { reason: reason.trim() },
          {
            onSuccess: () => {
              toast({ tone: "success", message: `Deleted the ${plan.name} plan.` });
              close();
            },
          },
        );
      }}
    >
      <p className="text-sm text-line-dim">
        Removes {plan.name} from the plan list for good. A plan any venue has been on can't be deleted: retire
        it instead, so its subscriptions and invoices keep their history.
      </p>
      {plan.venues > 0 && (
        <p className="rounded-xl border border-signal-amber/30 bg-signal-amber/10 px-3 py-2 text-sm">
          {plan.venues} {plan.venues === 1 ? "venue has" : "venues have"} been on this plan, so retiring it is
          the way to take it off the list.
        </p>
      )}
      <Field label="Reason" hint="At least 10 characters. It stays in the audit log." error={reasonError}>
        {(p) => <Textarea {...p} rows={4} value={reason} onChange={(e) => setReason(e.target.value)} />}
      </Field>
      {otherError && (
        <p role="alert" className="border-l-2 border-signal-red pl-3 text-sm">
          {otherError}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button onClick={close}>Keep plan</Button>
        <Button
          type="submit"
          variant="danger"
          loading={remove.isPending}
          disabled={reason.trim().length < 10}
        >
          Delete plan
        </Button>
      </div>
    </form>
  );
}

function PlanForm({ plan, onDone }: { plan?: AdminPlan; onDone: () => void }) {
  const save = useSaveSubscriptionPlan(plan?.code);
  const toast = useToast();
  const [v, setV] = useState<SubscriptionPlanInput>(
    plan
      ? {
          name: plan.name,
          price: plan.price,
          limits: { ...plan.limits },
          features: { ...plan.features },
          offered: plan.offered,
        }
      : emptyPlan,
  );
  const err = save.error instanceof ApiError ? save.error : null;
  const limit = (k: "courts" | "staff", label: string) => (
    <Field label={label} hint="Leave empty for no limit." error={err?.field(`limits.${k}`)}>
      {(p) => (
        <Input
          {...p}
          inputMode="numeric"
          value={v.limits[k] ?? ""}
          onChange={(e) => {
            const raw = e.target.value.replace(/\D/g, "");
            setV({ ...v, limits: { ...v.limits, [k]: raw === "" ? null : Number(raw) } });
          }}
        />
      )}
    </Field>
  );
  const feature = (k: keyof SubscriptionPlanInput["features"], label: string) => (
    <label className="flex min-h-11 items-center gap-3">
      <input
        type="checkbox"
        className="size-5 accent-[var(--color-ball)]"
        checked={v.features[k]}
        onChange={(e) => setV({ ...v, features: { ...v.features, [k]: e.target.checked } })}
      />
      {label}
    </label>
  );
  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate(v, {
          onSuccess: (p) => {
            toast({
              tone: "success",
              message: plan ? `Saved the ${p.name} plan.` : `Created the ${p.name} plan.`,
            });
            onDone();
          },
        });
      }}
    >
      <Field label="Name" error={err?.field("name")}>
        {(p) => <Input {...p} value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />}
      </Field>
      <Field label="Monthly price (₱)" error={err?.field("price")}>
        {(p) => (
          <Input
            {...p}
            inputMode="decimal"
            className="font-condensed"
            value={v.price}
            onChange={(e) => setV({ ...v, price: e.target.value })}
          />
        )}
      </Field>
      <div className="grid grid-cols-2 gap-4">
        {limit("courts", "Courts")}
        {limit("staff", "Staff accounts")}
      </div>
      <fieldset className="flex flex-col">
        <legend className="mb-1 text-sm font-medium">Included</legend>
        {feature("open_play", "Open play sessions")}
        {feature("tournaments", "Tournaments")}
        {feature("reports", "Advanced reports")}
      </fieldset>
      <label className="flex min-h-11 items-center gap-3">
        <input
          type="checkbox"
          className="size-5 accent-[var(--color-ball)]"
          checked={v.offered}
          onChange={(e) => setV({ ...v, offered: e.target.checked })}
        />
        Offered to venues
      </label>
      {plan && !v.offered && plan.offered && (
        <p className="-mt-3 text-sm text-line-dim">
          Retiring keeps its {plan.venues} venues on it; no one new can choose it.
        </p>
      )}
      {err && !err.field("name") && !err.field("price") && (
        <p role="alert" className="text-sm text-signal-red">
          {err.message}
        </p>
      )}
      <div className="flex gap-2">
        <Button type="submit" variant="primary" loading={save.isPending}>
          {plan ? "Save plan" : "Create plan"}
        </Button>
        <Button onClick={onDone}>Cancel</Button>
      </div>
    </form>
  );
}
