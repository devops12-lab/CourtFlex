import type { CSSProperties } from "react";
import { Link } from "react-router";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Banknote,
  Building2,
  CalendarCheck,
  ClipboardCheck,
  Images,
  Megaphone,
  Receipt,
  Scale,
  ScrollText,
  Settings,
  ShieldCheck,
  Sparkles,
  Swords,
  TrendingDown,
  TrendingUp,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import type { AdminDashboard, AdminRevenue, AuditEntry, ReviewItem } from "@courtflex/api";
import { formatMoney, useAdminDashboard, useAdminRevenue } from "@courtflex/api";
import { cn, EmptyState, ErrorState, PageHeader, SectionHeader, Skeleton } from "@courtflex/ui";
import { initials } from "../../shared/org";
import { ago, TZ } from "../../shared/time";

/** Ball gold is reserved for the one action that matters on the screen. */
const goldCta =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-linear-to-b from-ball-bright to-ball px-5 text-sm font-semibold whitespace-nowrap text-ball-ink shadow-[0_1px_0_rgb(255_255_255/0.4)_inset,0_10px_28px_-14px_rgb(5_150_105/0.6)] transition hover:brightness-105 active:scale-[0.98]";

const quietCta =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-line/20 bg-court-raised/35 px-4 text-sm font-semibold whitespace-nowrap text-line-dim transition hover:border-line/35 hover:bg-court-raised/60 hover:text-line";

const sectionLink =
  "inline-flex h-9 items-center gap-1.5 rounded-full border border-line/15 px-3.5 text-xs font-semibold text-line-dim transition hover:border-line/30 hover:text-line";

const weekdayShort = new Intl.DateTimeFormat("en-PH", { weekday: "short", timeZone: TZ });
const monthShort = new Intl.DateTimeFormat("en-PH", { month: "short", timeZone: TZ });
const dayNumber = new Intl.DateTimeFormat("en-PH", { day: "2-digit", timeZone: TZ });
const todayLong = new Intl.DateTimeFormat("en-PH", { dateStyle: "full", timeZone: TZ });

const reviewHref = (d: AdminDashboard) =>
  d.counts.venues_pending > 0 ? "/venues?status=pending_review" : "/clubs?status=pending_review";

/** The admin's opening screen: the revenue base, operating scale, and the decisions that need a leader. */
export function DashboardPage() {
  const q = useAdminDashboard();
  const revenue = useAdminRevenue();
  return (
    <div className="flex flex-col gap-7 sm:gap-9">
      <PageHeader
        eyebrow={
          // Two tidy lines on a phone; one line from sm up.
          <span className="block leading-[1.6]">
            <span className="block sm:inline">Executive briefing</span>
            <span className="hidden sm:inline"> · </span>
            <span className="block sm:inline">{todayLong.format(new Date())}</span>
          </span>
        }
        title="Admin dashboard"
        description="Revenue quality, operating scale, and the few decisions only you can make."
        actions={
          <>
            <Link to="/audit-log" className={quietCta}>
              <ScrollText className="size-4" aria-hidden />
              Audit log
            </Link>
            <Link to={q.data ? reviewHref(q.data) : "/venues?status=pending_review"} className={goldCta}>
              <ClipboardCheck className="size-4" aria-hidden />
              Review queue
            </Link>
          </>
        }
      />
      {q.isPending ? (
        <DashboardSkeleton />
      ) : q.error ? (
        <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
      ) : (
        <>
          <RevenueStage d={q.data} revenue={revenue.data} />
          <OperatingScale d={q.data} revenue={revenue.data} />
          <VenueLifecycle d={q.data} />
          <GrowthStage revenue={revenue} />
          <ReviewQueue
            items={q.data.review}
            total={q.data.counts.venues_pending + q.data.counts.clubs_pending}
          />
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-9">
            <TrialsEnding d={q.data} />
            <RecentActivity d={q.data} />
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Sketched at the same sizes as the real dashboard, so the page settles into
 * place instead of jumping when the numbers land.
 */
function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-7 sm:gap-9" aria-busy="true">
      <div className="admin-stage rounded-[26px] border border-ball/20 p-5 sm:p-7 lg:p-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.85fr)] lg:items-center lg:gap-10">
          <div className="flex flex-col gap-3">
            <Skeleton className="h-3 w-44 rounded-full" />
            <Skeleton className="h-11 w-56 rounded-xl" />
            <Skeleton className="h-3 w-full max-w-xs rounded-full" />
            <Skeleton className="mt-3 h-1.5 w-full max-w-xs rounded-full" />
          </div>
          <div className="flex flex-col divide-y divide-line/10 overflow-hidden rounded-2xl border border-line/10 bg-court-deep/30 px-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="py-3">
                <Skeleton className="h-3 w-36 rounded-full" />
                <Skeleton className="mt-2 h-2.5 w-24 rounded-full" />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-6 flex items-center gap-3 rounded-2xl border border-line/10 px-3.5 py-3">
          <Skeleton className="size-9 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1">
            <Skeleton className="h-3 w-40 rounded-full" />
            <Skeleton className="mt-2 h-2.5 w-24 rounded-full" />
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-5 w-44 rounded-full" />
        <Skeleton className="h-3 w-72 max-w-full rounded-full" />
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[7.75rem] rounded-2xl" />
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <Skeleton className="h-[22rem] rounded-md" />
        <Skeleton className="h-[22rem] rounded-md" />
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-5 w-48 rounded-full" />
        {[0, 1].map((i) => (
          <Skeleton key={i} className="h-[4.75rem] rounded-md" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <Skeleton className="h-44 rounded-md" />
        <Skeleton className="h-44 rounded-md" />
      </div>
    </div>
  );
}

function CourtLines({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 360 300"
      aria-hidden
      className={cn("pointer-events-none absolute", className)}
      fill="none"
    >
      <g stroke="var(--color-line)" strokeOpacity="0.12" strokeWidth="1">
        <path d="M30 20h240v260H30z" />
        <path d="M30 150h240M150 20v260" />
        <path d="M30 80h40v140H30zM230 80h40v140h-40z" />
        <circle cx="150" cy="150" r="42" />
      </g>
      <circle cx="282" cy="64" r="7" fill="var(--color-ball)" fillOpacity="0.4" />
    </svg>
  );
}

/** The company's revenue base, collection health, and the exceptions that need a decision. */
function RevenueStage({ d, revenue }: { d: AdminDashboard; revenue?: AdminRevenue }) {
  const r = d.revenue;
  const paid = Number(r.subscriptions_paid_this_month);
  const billed = Number(r.subscriptions_paid_this_month) + Number(r.subscriptions_unpaid);
  const collected = billed > 0 ? Math.round((paid / billed) * 100) : null;
  const unpaid = Number(r.subscriptions_unpaid);
  const overdue = revenue ? Number(revenue.overdue) : 0;

  const pendingVenues = d.counts.venues_pending;
  const pendingClubs = d.counts.clubs_pending;
  const pending = pendingVenues + pendingClubs;
  const oldest = d.review[0];

  return (
    <section
      aria-label="Company revenue and decisions at a glance"
      className="admin-stage rise relative overflow-hidden rounded-[26px] border border-ball/20 p-5 sm:p-7 lg:p-8"
      style={{ "--rise-delay": "40ms" } as CSSProperties}
    >
      <CourtLines className="-top-10 -right-24 h-[26rem] w-[30rem] opacity-70" />
      <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.85fr)] lg:items-center lg:gap-10">
        <div className="min-w-0">
          <p className="app-eyebrow">
            <Banknote className="size-3.5" aria-hidden />
            Earned this month
          </p>
          <p className="mt-3 text-[clamp(2.6rem,8vw,4rem)] leading-[0.92] font-extrabold font-condensed tracking-[-0.045em] text-accent tabular-nums">
            {formatMoney(r.subscriptions_paid_this_month)}
          </p>
          <p className="mt-2.5 max-w-sm text-sm leading-relaxed text-line-dim">
            Subscription payments collected from venue plans this month. This is CourtFlex&rsquo;s own income;
            venue bookings are collected for the venues.
          </p>

          {collected !== null && (
            <div className="mt-5 max-w-sm">
              <div className="flex items-baseline justify-between gap-3 text-2xs font-semibold">
                <span className="text-line-dim">Subscription invoices this month</span>
                <span className="shrink-0 font-condensed text-line tabular-nums">{collected}% collected</span>
              </div>
              <div
                className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-court-raised/70"
                role="img"
                aria-label={`${collected}% of this month's subscription invoices collected`}
              >
                <span className="h-full rounded-full bg-field" style={{ width: `${collected}%` }} />
                {unpaid > 0 && <span className="h-full flex-1 bg-signal-amber/70" />}
              </div>
              <p className="mt-2 text-2xs text-line-dim">
                {unpaid > 0
                  ? "Green is collected. The amber share is still to collect."
                  : "Every subscription invoice this month is paid."}
              </p>
            </div>
          )}
        </div>

        <dl className="divide-y divide-line/10 overflow-hidden rounded-2xl border border-line/10 bg-court-deep/30 backdrop-blur-sm">
          <MoneyRow
            icon={Receipt}
            label="Still to collect"
            note="Issued or overdue, not yet paid"
            value={formatMoney(r.subscriptions_unpaid)}
            tone={unpaid > 0 ? "amber" : "dim"}
          />
          <MoneyRow
            icon={Building2}
            label="Venue bookings, this month"
            note="After refunds — paid to the venues"
            value={formatMoney(r.bookings_paid_this_month)}
          />
        </dl>
      </div>

      <Attention
        d={d}
        pending={pending}
        pendingVenues={pendingVenues}
        pendingClubs={pendingClubs}
        oldest={oldest}
        overdue={overdue}
      />
    </section>
  );
}

function MoneyRow({
  icon: Icon,
  label,
  note,
  value,
  tone = "default",
}: {
  icon: LucideIcon;
  label: string;
  note: string;
  value: string;
  tone?: "default" | "field" | "amber" | "dim";
}) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <dt className="min-w-0">
        <span className="flex items-center gap-1.5 text-[0.72rem] font-semibold text-line">
          <Icon className="size-3.5 shrink-0 text-line-dim" aria-hidden />
          {label}
        </span>
        <span className="mt-0.5 block text-2xs leading-snug text-line-dim">{note}</span>
      </dt>
      <dd
        className={cn(
          "shrink-0 text-right text-[1.05rem] font-extrabold font-condensed tabular-nums",
          tone === "field" && "text-success",
          tone === "amber" && "text-signal-amber",
          tone === "dim" && "text-line-dim",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function Attention({
  d,
  pending,
  pendingVenues,
  pendingClubs,
  oldest,
  overdue,
}: {
  d: AdminDashboard;
  pending: number;
  pendingVenues: number;
  pendingClubs: number;
  oldest: ReviewItem | undefined;
  overdue: number;
}) {
  const disputes = d.counts.disputes;
  const trials = d.trials_ending.length;
  if (pending === 0 && disputes === 0 && overdue === 0 && trials === 0) {
    return (
      <div className="relative mt-6 flex items-center gap-3 rounded-2xl border border-field/20 bg-field/6 px-3.5 py-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full border border-field/25 bg-field/12 text-success">
          <BadgeCheck className="size-4" aria-hidden />
        </span>
        <p className="min-w-0 text-sm">
          <span className="font-semibold text-success">All clear.</span>{" "}
          <span className="text-line-dim">
            No sign-ups, disputes, or overdue invoices are waiting on you.
          </span>
        </p>
      </div>
    );
  }

  const mix = [
    pendingVenues > 0 && `${pendingVenues} venue${pendingVenues === 1 ? "" : "s"}`,
    pendingClubs > 0 && `${pendingClubs} club${pendingClubs === 1 ? "" : "s"}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="relative mt-6 flex flex-col gap-2">
      {pending > 0 && (
        <Link
          to={reviewHref(d)}
          className="group flex items-center gap-3 rounded-2xl border border-signal-amber/25 bg-signal-amber/8 px-3.5 py-3 transition-colors hover:border-signal-amber/45 hover:bg-signal-amber/12"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full border border-signal-amber/30 bg-signal-amber/12 text-signal-amber">
            <ClipboardCheck className="size-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">
              {pending} sign-{pending === 1 ? "up" : "ups"} waiting for review
            </span>
            <span className="block truncate text-xs text-line-dim">
              {mix}
              {oldest && ` — oldest sent ${ago(oldest.submitted_at)}`}
            </span>
          </span>
          <span className="hidden shrink-0 text-xs font-semibold text-signal-amber sm:inline">Review</span>
          <ArrowRight
            className="size-4 shrink-0 text-signal-amber transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>
      )}
      {overdue > 0 && (
        <Link
          to="/billing?tab=invoices"
          className="group flex items-center gap-3 rounded-2xl border border-signal-amber/25 bg-signal-amber/8 px-3.5 py-3 transition-colors hover:border-signal-amber/45 hover:bg-signal-amber/12"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full border border-signal-amber/30 bg-signal-amber/12 text-signal-amber">
            <Receipt className="size-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">
              {formatMoney(String(overdue))} in subscription invoices past due
            </span>
            <span className="block truncate text-xs text-line-dim">
              Collection risk — chase it from invoices.
            </span>
          </span>
          <span className="hidden shrink-0 text-xs font-semibold text-signal-amber sm:inline">Collect</span>
          <ArrowRight
            className="size-4 shrink-0 text-signal-amber transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>
      )}
      {trials > 0 && (
        <Link
          to="/billing?tab=subscriptions"
          className="group flex items-center gap-3 rounded-2xl border border-signal-amber/25 bg-signal-amber/8 px-3.5 py-3 transition-colors hover:border-signal-amber/45 hover:bg-signal-amber/12"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full border border-signal-amber/30 bg-signal-amber/12 text-signal-amber">
            <CalendarCheck className="size-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">
              {trials} venue trial{trials === 1 ? "" : "s"} ending this week
            </span>
            <span className="block truncate text-xs text-line-dim">
              Decide whether to extend or convert in billing.
            </span>
          </span>
          <span className="hidden shrink-0 text-xs font-semibold text-signal-amber sm:inline">Review</span>
          <ArrowRight
            className="size-4 shrink-0 text-signal-amber transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>
      )}
      {disputes > 0 && (
        <Link
          to="/competition"
          className="group flex items-center gap-3 rounded-2xl border border-signal-amber/25 bg-signal-amber/8 px-3.5 py-3 transition-colors hover:border-signal-amber/45 hover:bg-signal-amber/12"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full border border-signal-amber/30 bg-signal-amber/12 text-signal-amber">
            <Scale className="size-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">
              {disputes} disputed {disputes === 1 ? "result" : "results"} waiting for a decision
            </span>
            <span className="block truncate text-xs text-line-dim">
              Players are waiting on the final score.
            </span>
          </span>
          <span className="hidden shrink-0 text-xs font-semibold text-signal-amber sm:inline">Settle</span>
          <ArrowRight
            className="size-4 shrink-0 text-signal-amber transition-transform group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>
      )}
    </div>
  );
}

function OperatingScale({ d, revenue }: { d: AdminDashboard; revenue?: AdminRevenue }) {
  const c = d.counts;
  const venuesNote =
    [
      c.venues_pending > 0 && `${c.venues_pending} waiting`,
      c.venues_suspended > 0 && `${c.venues_suspended} suspended`,
    ]
      .filter(Boolean)
      .join(" · ") || "All reviewed";
  const trials = revenue?.trialing_venues;
  const tiles: Array<{
    label: string;
    value: number | null;
    icon: LucideIcon;
    note: string;
    tone?: "gold" | "field" | "amber";
  }> = [
    {
      label: "Paying venues",
      value: revenue?.paying_venues ?? null,
      icon: Wallet,
      note:
        trials === undefined
          ? "The subscription base"
          : `${trials} ${trials === 1 ? "venue" : "venues"} on trial`,
      tone: "field",
    },
    {
      label: "Venues live",
      value: c.venues_active,
      icon: Building2,
      note: venuesNote,
      tone: c.venues_pending > 0 ? "amber" : "field",
    },
    {
      label: "Players",
      value: c.players,
      icon: UserRound,
      note:
        c.clubs_active === 0
          ? "No active clubs yet"
          : `Across ${c.clubs_active} active club${c.clubs_active === 1 ? "" : "s"}`,
    },
    {
      label: "Next 7 days",
      value: c.bookings_next_7_days,
      icon: CalendarCheck,
      note: `${c.sessions_next_7_days} open play session${c.sessions_next_7_days === 1 ? "" : "s"}`,
    },
  ];

  return (
    <section aria-labelledby="scale-h" className="rise" style={{ "--rise-delay": "160ms" } as CSSProperties}>
      <SectionHeader
        id="scale-h"
        title="Operating scale"
        description="The paying base, venues live, and the demand already on the calendar."
        action={
          <Link to="/billing" className={sectionLink}>
            Revenue base
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        }
      />
      <dl className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        {tiles.map(({ label, value, icon: Icon, note, tone }) => (
          <div key={label} className="admin-tile flex flex-col rounded-2xl border border-line/12 p-4">
            <dt className="flex items-center gap-2">
              <span
                className={cn(
                  "grid size-7 shrink-0 place-items-center rounded-lg border bg-court-deep/40",
                  tone === "amber"
                    ? "border-signal-amber/25 text-signal-amber"
                    : tone === "field"
                      ? "border-field/25 text-success"
                      : "border-line/10 text-accent",
                )}
              >
                <Icon className="size-3.5" aria-hidden />
              </span>
              <span className="text-2xs font-bold tracking-[0.13em] text-line-dim uppercase">
                {label}
              </span>
            </dt>
            <dd className="mt-3 text-[1.9rem] leading-none font-extrabold font-condensed tabular-nums">
              {value === null ? "—" : value.toLocaleString("en-PH")}
            </dd>
            <dd
              className={cn(
                "mt-1.5 text-[0.72rem] leading-snug",
                tone === "amber" ? "text-signal-amber" : "text-line-dim",
              )}
            >
              {note}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/**
 * Where every venue stands on billing today. The tiles above count doors; this counts
 * money: who is paying, who is still on trial, and who has already lapsed.
 */
function VenueLifecycle({ d }: { d: AdminDashboard }) {
  const c = d.counts;
  const rows = [
    { label: "Paying", value: c.venues_paying, tone: "field" },
    { label: "On trial", value: c.venues_trialing, tone: "ball" },
    { label: "Past due", value: c.venues_past_due, tone: "amber" },
    { label: "Expired", value: c.venues_expired, tone: "red" },
    { label: "Suspended", value: c.venues_suspended, tone: "red" },
    { label: "In review", value: c.venues_pending, tone: "amber" },
    { label: "Rejected", value: c.venues_rejected, tone: "dim" },
  ] as const;
  const onBilling = c.venues_paying + c.venues_trialing + c.venues_past_due + c.venues_expired;
  const share = onBilling > 0 ? Math.round((c.venues_paying / onBilling) * 100) : null;

  return (
    <section
      aria-labelledby="lifecycle-h"
      className="rise"
      style={{ "--rise-delay": "120ms" } as CSSProperties}
    >
      <SectionHeader
        id="lifecycle-h"
        title="Venue subscriptions"
        description={
          share === null
            ? "Where every venue stands on billing right now."
            : `${share}% of ${onBilling} billed venue${onBilling === 1 ? "" : "s"} are paying. Past due includes the grace period; expired venues have no running subscription.`
        }
        action={
          <Link to="/billing?tab=subscriptions" className={sectionLink}>
            Subscriptions
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        }
      />
      <dl className="grid grid-cols-2 gap-2.5 rounded-2xl border border-line/12 bg-court-raised/20 p-3 sm:grid-cols-4 sm:gap-3 sm:p-4 xl:grid-cols-7">
        {rows.map((row) => (
          <div key={row.label} className="rounded-xl bg-court-deep/25 px-3 py-2.5">
            <dt className="flex items-center gap-1.5 text-2xs font-bold tracking-[0.1em] text-line-dim uppercase">
              <span
                className={cn(
                  "size-1.5 shrink-0 rounded-full",
                  row.tone === "field" && "bg-field",
                  row.tone === "ball" && "bg-ball",
                  row.tone === "amber" && "bg-signal-amber",
                  row.tone === "red" && "bg-signal-red",
                  row.tone === "dim" && "bg-line-dim/50",
                )}
                aria-hidden
              />
              {row.label}
            </dt>
            <dd
              className={cn(
                "mt-1.5 text-[1.4rem] leading-none font-extrabold font-condensed tabular-nums",
                row.tone === "amber" && "text-signal-amber",
                row.tone === "red" && "text-signal-red",
                row.tone === "dim" && "text-line-dim",
              )}
            >
              {row.value.toLocaleString("en-PH")}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/**
 * Six months of income and the few numbers that explain it. The bars are plain
 * divs so the chart stays crisp on phones and the admin bundle stays light.
 */
function GrowthStage({ revenue }: { revenue: ReturnType<typeof useAdminRevenue> }) {
  return (
    <section aria-labelledby="growth-h" className="rise" style={{ "--rise-delay": "110ms" } as CSSProperties}>
      <SectionHeader
        id="growth-h"
        title="Revenue trajectory"
        description="Six months of CourtFlex subscriptions against venue booking volume. Only the gold is our income."
        action={
          <Link to="/billing" className={sectionLink}>
            Billing
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        }
      />
      {revenue.isPending ? (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <Skeleton className="h-[22rem] rounded-md" />
          <Skeleton className="h-[22rem] rounded-md" />
        </div>
      ) : revenue.error ? (
        <div className="app-card p-5">
          <ErrorState message={revenue.error.message} onRetry={() => revenue.refetch()} />
        </div>
      ) : revenue.data.by_month.length === 0 ? (
        <p className="app-card p-5 text-sm text-line-dim">
          No revenue history yet. Once a subscription invoice is paid, the months fill in here.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <RevenueChart r={revenue.data} />
          <Insights r={revenue.data} />
        </div>
      )}
    </section>
  );
}

function RevenueChart({ r }: { r: AdminRevenue }) {
  const months = r.by_month;
  const latest = months.at(-1);
  if (!latest) return null;
  const previous = months.at(-2);
  const latestSub = Number(latest.subscriptions_paid);
  const previousSub = previous ? Number(previous.subscriptions_paid) : 0;
  const delta =
    previous && previousSub > 0 ? Math.round(((latestSub - previousSub) / previousSub) * 1000) / 10 : null;
  const total = months.reduce((sum, m) => sum + Number(m.subscriptions_paid), 0);
  const bookings = months.reduce((sum, m) => sum + Number(m.bookings_paid), 0);
  const peak = months.reduce((best, m) =>
    Number(m.subscriptions_paid) > Number(best.subscriptions_paid) ? m : best,
  );
  const max = Math.max(
    1,
    ...months.map((m) => Number(m.subscriptions_paid)),
    ...months.map((m) => Number(m.bookings_paid)),
  );
  const height = (n: number) => (n > 0 ? `${Math.max((n / max) * 100, 2)}%` : "0%");

  return (
    <div className="app-card flex flex-col gap-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="app-kicker">Subscription revenue</p>
          <p className="mt-1 text-lg font-bold tracking-[-0.01em]">Six months, oldest to newest</p>
        </div>
        {delta !== null && (
          <span
            className={cn(
              "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-bold font-condensed tabular-nums",
              delta >= 0
                ? "border-field/25 bg-field/8 text-success"
                : "border-signal-amber/25 bg-signal-amber/8 text-signal-amber",
            )}
          >
            {delta >= 0 ? (
              <TrendingUp className="size-3.5" aria-hidden />
            ) : (
              <TrendingDown className="size-3.5" aria-hidden />
            )}
            {delta > 0 ? "+" : ""}
            {delta}% vs last month
          </span>
        )}
      </div>

      <div aria-hidden className="flex items-end justify-between gap-2 sm:gap-3">
        {months.map((m) => (
          <div key={m.month} className="flex min-w-0 flex-1 flex-col items-center gap-2">
            <div className="flex h-32 w-full items-end justify-center gap-1 sm:h-40">
              <span
                className="w-3 rounded-t-[3px] bg-linear-to-t from-ball/55 to-ball sm:w-4"
                style={{ height: height(Number(m.subscriptions_paid)) }}
                title={`${m.label} subscriptions: ${formatMoney(m.subscriptions_paid)}`}
              />
              <span
                className="w-3 rounded-t-[3px] bg-line/25 sm:w-4"
                style={{ height: height(Number(m.bookings_paid)) }}
                title={`${m.label} venue bookings: ${formatMoney(m.bookings_paid)}`}
              />
            </div>
            <span
              className={cn(
                "text-2xs font-semibold",
                m.month === latest.month ? "text-accent" : "text-line-dim",
              )}
            >
              {m.label.split(" ")[0]}
            </span>
          </div>
        ))}
      </div>

      <ul className="sr-only">
        {months.map((m) => (
          <li key={m.month}>
            {m.label}: subscriptions {formatMoney(m.subscriptions_paid)}, venue bookings{" "}
            {formatMoney(m.bookings_paid)}.
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-2xs text-line-dim">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-[2px] bg-ball" aria-hidden />
          Subscriptions
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-[2px] bg-line/30" aria-hidden />
          Venue bookings
        </span>
        <span className="text-line-dim">This month is still running.</span>
      </div>

      <dl className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-4 border-t border-line/10 pt-4 sm:grid-cols-3">
        <div>
          <dt className="text-2xs font-bold tracking-[0.12em] text-line-dim uppercase">6-month total</dt>{" "}
          <dd className="mt-1 text-lg font-extrabold font-condensed tabular-nums">
            {formatMoney(String(total))}
          </dd>
        </div>
        <div>
          <dt className="text-2xs font-bold tracking-[0.12em] text-line-dim uppercase">Peak month</dt>
          <dd className="mt-1 text-sm font-semibold">
            <span className="text-lg font-extrabold font-condensed tabular-nums">
              {formatMoney(peak.subscriptions_paid)}
            </span>{" "}
            <span className="text-line-dim">{peak.label.split(" ")[0]}</span>
          </dd>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <dt className="text-2xs font-bold tracking-[0.12em] text-line-dim uppercase">
            Venue bookings
          </dt>
          <dd className="mt-1 text-lg font-extrabold font-condensed text-line-dim tabular-nums">
            {formatMoney(String(bookings))}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function Insights({ r }: { r: AdminRevenue }) {
  const arpu = r.paying_venues > 0 ? Number(r.mrr) / r.paying_venues : 0;
  const pipeline = Math.round(r.trialing_venues * arpu);
  const overdue = Number(r.overdue);

  return (
    <div className="app-card flex flex-col gap-4 p-5">
      <h3 className="text-sm font-semibold">Board metrics</h3>
      <ul className="flex flex-col divide-y divide-line/10">
        <InsightRow
          icon={Building2}
          label="Per paying venue"
          value={formatMoney(String(Math.round(arpu)))}
          note={`${r.paying_venues} paying · ${r.trialing_venues} on trial`}
        />
        <InsightRow
          icon={Receipt}
          label="Overdue"
          value={formatMoney(String(overdue))}
          note={overdue > 0 ? "Past due — chase it from invoices" : "Nothing past due"}
        />
        <InsightRow
          icon={Sparkles}
          label="Trial pipeline"
          value={formatMoney(String(pipeline))}
          note={
            r.trialing_venues > 0
              ? `${r.trialing_venues} ${r.trialing_venues === 1 ? "venue" : "venues"} could add this a month`
              : "No trials running"
          }
        />
      </ul>
      {r.by_plan.length > 0 && (
        <div className="border-t border-line/10 pt-4">
          <p className="text-2xs font-bold tracking-[0.12em] text-line-dim uppercase">Plan mix</p>
          <ul className="mt-2.5 flex flex-col gap-2.5">
            {r.by_plan.map((p) => {
              const share = Number(r.mrr) > 0 ? Math.round((Number(p.mrr) / Number(r.mrr)) * 100) : 0;
              return (
                <li key={p.code}>
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="truncate font-semibold">{p.name}</span>
                    <span className="shrink-0 font-condensed text-line-dim tabular-nums">
                      {p.venues} · {formatMoney(p.mrr)}
                    </span>
                  </div>
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-court-raised/70" aria-hidden>
                    <span className="block h-full rounded-full bg-ball/70" style={{ width: `${share}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function InsightRow({
  icon: Icon,
  label,
  value,
  note,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  note: string;
}) {
  return (
    <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-line/10 bg-court-deep/35 text-line-dim">
        <Icon className="size-3.5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[0.72rem] font-semibold">{label}</p>
        <p className="mt-0.5 text-2xs leading-snug text-line-dim">{note}</p>
      </div>
      <p className="shrink-0 text-right text-base font-extrabold font-condensed tabular-nums">{value}</p>
    </li>
  );
}

function ReviewQueue({ items, total }: { items: ReviewItem[]; total: number }) {
  return (
    <section aria-labelledby="review-h" className="rise" style={{ "--rise-delay": "220ms" } as CSSProperties}>
      <SectionHeader
        id="review-h"
        title={
          <span className="flex flex-wrap items-center gap-2">
            Needs review
            {total > 0 && (
              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full border border-signal-amber/30 bg-signal-amber/12 px-2 text-xs font-bold font-condensed text-signal-amber tabular-nums">
                {total}
              </span>
            )}
          </span>
        }
        description="New venues and clubs sit here until you approve or decline them. Oldest first."
        action={
          total > 0 ? (
            <Link to="/venues?status=pending_review" className={sectionLink}>
              All sign-ups
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <EmptyState
          title="Nothing waiting"
          body="Every venue and club has been reviewed. New sign-ups land here with who sent them and when."
        />
      ) : (
        <ul className="app-card divide-y divide-line/10 overflow-hidden">
          {items.map((r) => {
            const kind = r.kind === "venue" ? "Venue" : "Club";
            return (
              <li key={`${r.kind}-${r.id}`}>
                <Link
                  to={`/${r.kind === "venue" ? "venues" : "clubs"}/${r.id}`}
                  className="group flex items-center gap-3.5 px-4 py-4 transition-colors hover:bg-court-raised/25 sm:px-5"
                >
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-11 shrink-0 place-items-center rounded-2xl border text-sm font-bold",
                      r.kind === "venue"
                        ? "border-field/25 bg-field/10 text-success"
                        : "border-ball/25 bg-ball/10 text-accent",
                    )}
                  >
                    {initials(r.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="truncate font-semibold transition-colors group-hover:text-accent">
                        {r.name}
                      </span>
                      <span className="shrink-0 rounded-full border border-signal-amber/25 bg-signal-amber/10 px-2 py-0.5 text-2xs font-bold tracking-[0.1em] text-signal-amber uppercase">
                        New {kind}
                      </span>
                    </span>
                    <span className="mt-1 block truncate text-xs text-line-dim">
                      {r.city}, {r.province} · {r.submitted_by.name} · sent {ago(r.submitted_at)}
                    </span>
                  </span>
                  <span className="hidden h-9 shrink-0 items-center gap-1.5 rounded-full border border-line/20 bg-court-raised/40 px-3.5 text-xs font-semibold transition-colors group-hover:border-ball/40 group-hover:text-accent sm:inline-flex">
                    Review
                    <ArrowRight className="size-3.5" aria-hidden />
                  </span>
                  <ArrowRight
                    className="size-4 shrink-0 text-line-dim transition-colors group-hover:text-accent sm:hidden"
                    aria-hidden
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function TrialsEnding({ d }: { d: AdminDashboard }) {
  return (
    <section
      aria-labelledby="trials-h"
      className="rise flex flex-col"
      style={{ "--rise-delay": "280ms" } as CSSProperties}
    >
      <SectionHeader
        id="trials-h"
        title="Trials ending"
        description="Venue trials that run out in the next 7 days."
      />
      {d.trials_ending.length === 0 ? (
        <p className="app-card p-5 text-sm text-line-dim">
          No venue trials end this week. Anything ending shows up here with the days left.
        </p>
      ) : (
        <ul className="app-card divide-y divide-line/10 overflow-hidden">
          {d.trials_ending.map((t) => {
            const ends = new Date(t.ends_at);
            const urgent = t.days_left <= 2;
            return (
              <li key={t.club_id}>
                <Link
                  to="/billing"
                  className="group flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-court-raised/25 sm:px-5"
                  aria-label={`${t.club_name}: ${t.days_left === 0 ? "trial ends today" : `trial ends in ${t.days_left} ${t.days_left === 1 ? "day" : "days"}`}. Extend it in billing.`}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "grid w-11 shrink-0 place-items-center rounded-xl border bg-court-deep/35 py-1.5",
                      urgent ? "border-signal-amber/30" : "border-line/12",
                    )}
                  >
                    <span className="text-2xs font-bold tracking-[0.12em] text-accent uppercase">
                      {weekdayShort.format(ends)}
                    </span>
                    <span className="text-base leading-tight font-extrabold font-condensed">
                      {dayNumber.format(ends)}
                    </span>
                    <span className="text-2xs font-semibold tracking-[0.1em] text-line-dim uppercase">
                      {monthShort.format(ends)}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{t.club_name}</span>
                    <span className={cn("block text-xs", urgent ? "text-signal-amber" : "text-line-dim")}>
                      {t.days_left === 0
                        ? "Ends today"
                        : `${t.days_left} ${t.days_left === 1 ? "day" : "days"} left`}
                      <span className="text-line-dim"> · extend in billing</span>
                    </span>
                  </span>
                  <ArrowUpRight
                    className="size-4 shrink-0 text-line-dim transition-colors group-hover:text-accent"
                    aria-hidden
                  />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const auditIcons: Record<AuditEntry["target"]["type"], LucideIcon> = {
  venue: Building2,
  club: Users,
  user: UserRound,
  plan: Sparkles,
  subscription: Receipt,
  announcement: Megaphone,
  advertisement: Images,
  settings: Settings,
  match: Swords,
  organizer: ClipboardCheck,
  access: ShieldCheck,
};

function RecentActivity({ d }: { d: AdminDashboard }) {
  return (
    <section
      aria-labelledby="activity-h"
      className="rise flex flex-col"
      style={{ "--rise-delay": "340ms" } as CSSProperties}
    >
      <SectionHeader
        id="activity-h"
        title="Recent activity"
        description="Every decision an admin makes is recorded."
        action={
          <Link to="/audit-log" className={sectionLink}>
            Full log
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        }
      />
      {d.recent_activity.length === 0 ? (
        <EmptyState
          title="No admin activity yet"
          body="Approvals, suspensions and setting changes appear here."
        />
      ) : (
        <ul className="app-card divide-y divide-line/10 overflow-hidden">
          {d.recent_activity.map((a) => {
            const Icon = auditIcons[a.target.type] ?? Sparkles;
            return (
              <li key={a.id} className="flex items-start gap-3 px-4 py-3.5 sm:px-5">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-line/10 bg-court-deep/35 text-line-dim">
                  <Icon className="size-3.5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-snug font-semibold">{a.summary}</p>
                  <p className="mt-0.5 text-xs text-line-dim">
                    {a.actor.name} · {ago(a.at)}
                  </p>
                  {a.reason && (
                    <p className="mt-1 border-l border-line/15 pl-2.5 text-xs leading-snug text-line-dim">
                      {a.reason}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
