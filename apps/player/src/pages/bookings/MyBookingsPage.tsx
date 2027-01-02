import { Link, useSearchParams } from "react-router";
import { ArrowRight, CalendarCheck, CalendarDays, MapPin, Ticket } from "lucide-react";
import type { PlayerBooking, PlayerBookingTab } from "@courtflex/api";
import { formatTimeRange, usePlayerBookings, pagePath } from "@courtflex/api";
import {
  BookingStatusBadge,
  EmptyState,
  ErrorState,
  PageHeader,
  PaymentDot,
  Skeleton,
  Tabs,
  cn,
  paymentStatusLabels,
} from "@courtflex/ui";
import { pesos } from "@courtflex/features";
import { TZ } from "./booking-labels";

const tabs: Array<{ value: PlayerBookingTab; label: string }> = [
  { value: "upcoming", label: "Upcoming" },
  { value: "past", label: "Past" },
  { value: "cancelled", label: "Cancelled" },
];

const empty: Record<PlayerBookingTab, { title: string; body: string }> = {
  upcoming: { title: "No courts booked", body: "Find a court near you and pick a time." },
  past: { title: "No past bookings yet", body: "Games you've played show up here." },
  cancelled: { title: "Nothing cancelled", body: "Bookings you or a venue cancel show up here." },
};

/** Court bookings, split by what's coming, what's done and what was called off. */
export function MyBookingsPage() {
  const [params, setParams] = useSearchParams();
  const tab = tabs.find((t) => t.value === params.get("tab"))?.value ?? "upcoming";

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        eyebrow={
          <>
            <Ticket className="size-3.5" aria-hidden /> Your court time
          </>
        }
        title="My bookings"
        description="Every court you've reserved, with the pass and code you'll need at the door."
        actions={
          <Link
            to="/courts"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-linear-to-b from-ball-bright to-ball px-5 text-sm font-semibold text-ball-ink shadow-[0_10px_28px_-14px_rgb(5_150_105/0.6)] transition hover:brightness-105"
          >
            <CalendarCheck className="size-4" aria-hidden />
            Book a court
          </Link>
        }
      />

      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-line/10 bg-court-surface/45 px-4 py-3 text-xs text-line-dim">
        <span className="inline-flex items-center gap-1.5 font-semibold text-line">
          <span className="size-1.5 rounded-full bg-field" aria-hidden />
          Your court passes
        </span>
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="size-3.5 text-accent" aria-hidden />
          Upcoming, past and cancelled
        </span>
        <span className="inline-flex items-center gap-1.5">
          <MapPin className="size-3.5 text-success" aria-hidden />
          Venue details at a glance
        </span>
        <Link
          to="/me/payments"
          className="inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4 sm:ml-auto"
        >
          My payments
        </Link>
      </div>

      <Tabs
        className="mt-7"
        label="Bookings"
        value={tab}
        onChange={(t) => setParams(t === "upcoming" ? {} : { tab: t }, { replace: true })}
        items={tabs}
      >
        {(t) => <BookingList tab={t} />}
      </Tabs>
    </div>
  );
}

function BookingList({ tab }: { tab: PlayerBookingTab }) {
  const list = usePlayerBookings(tab);
  if (list.isPending) {
    return (
      <div className="flex flex-col gap-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-32 rounded-[22px]" />
        ))}
      </div>
    );
  }
  if (list.error) return <ErrorState message={list.error.message} onRetry={() => list.refetch()} />;
  if (list.data.length === 0) {
    return (
      <EmptyState
        title={empty[tab].title}
        body={empty[tab].body}
        action={
          tab === "upcoming" ? (
            <Link
              to="/courts"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ball px-4 text-sm font-semibold text-ball-ink transition hover:bg-ball-bright"
            >
              Find a court
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          ) : undefined
        }
      />
    );
  }
  return (
    <ul className="flex flex-col gap-3">
      {list.data.map((b) => (
        <li key={b.id}>
          <BookingRow booking={b} />
        </li>
      ))}
    </ul>
  );
}

function BookingRow({ booking: b }: { booking: PlayerBooking }) {
  const start = new Date(b.starts_at);
  const part = (o: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-PH", { ...o, timeZone: TZ }).format(start);
  const off = b.status === "cancelled" || b.status === "expired";
  const awaiting = b.status === "pending" && b.payment_status === "unpaid";
  const waiting = b.receipt?.status === "in_review";

  return (
    <Link
      to={pagePath("bookings", b.id)}
      aria-label={`${b.court.name} at ${b.venue.name}, ${formatTimeRange(b.starts_at, b.ends_at, TZ)}. Open booking.`}
      className={cn(
        "app-card app-card-hover group relative grid grid-cols-[3.8rem_minmax(0,1fr)] gap-4 overflow-hidden p-4 sm:grid-cols-[4.2rem_minmax(0,1fr)_auto] sm:items-center sm:p-5",
        off && "opacity-75",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute inset-y-4 left-0 w-0.5 rounded-full",
          off ? "bg-line/15" : awaiting ? "bg-signal-amber" : waiting ? "bg-ball" : "bg-field",
        )}
      />

      {/* Date block: weekday over the day number, like a scoreboard date. */}
      <span
        className={cn(
          "flex h-[4.6rem] flex-col items-center justify-center rounded-2xl border bg-court-deep/35",
          off
            ? "border-line-faint text-line-dim"
            : "border-ball/25 text-line shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]",
        )}
      >
        <span className="text-2xs font-semibold tracking-[0.08em] text-line-dim uppercase">
          {part({ weekday: "short" })}
        </span>
        <span className="text-2xl leading-none font-extrabold font-condensed">
          {part({ day: "numeric" })}
        </span>
        <span className="text-2xs text-line-dim">{part({ month: "short" })}</span>
      </span>

      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span
            className={cn(
              "text-base leading-snug font-bold tracking-[-0.02em] transition-colors group-hover:text-accent sm:text-lg",
              off && "text-line-dim line-through",
            )}
          >
            {formatTimeRange(b.starts_at, b.ends_at, TZ)}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-line/15 bg-court-raised/35 px-2 py-0.5 text-2xs font-semibold tracking-[0.06em] text-line-dim">
            <Ticket className="size-2.5 text-accent" aria-hidden />
            {b.booking_code}
          </span>
        </span>
        <span className="mt-1 flex min-w-0 items-center gap-1.5 text-sm text-line-dim">
          <MapPin className="size-3.5 shrink-0 text-success" aria-hidden />
          <span className="truncate">{b.venue.name}</span>
        </span>
        <span className="mt-0.5 block truncate text-xs text-line-dim">
          {b.court.name} · {b.duration_minutes} min
        </span>
        <span className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 sm:hidden">
          <Badges booking={b} />
        </span>
      </span>

      <span className="col-span-2 flex items-center justify-between gap-3 border-t border-line/10 pt-3 sm:col-span-1 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
        <span className="text-sm font-semibold font-condensed">{pesos(b.total)}</span>
        <span className="hidden flex-wrap items-center justify-end gap-2 sm:flex">
          <Badges booking={b} />
        </span>
        <span className="flex items-center gap-1.5 text-xs font-semibold text-line-dim transition-colors group-hover:text-accent">
          {awaiting ? "Pay now" : "View pass"}
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      </span>
    </Link>
  );
}

/** Booking status and payment status are separate facts, so they get separate badges. */
function Badges({ booking: b }: { booking: PlayerBooking }) {
  return (
    <>
      <BookingStatusBadge status={b.status} />
      {b.status !== "cancelled" && (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
          <PaymentDot status={b.payment_status} />
          {paymentStatusLabels[b.payment_status]}
        </span>
      )}
    </>
  );
}
