import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router";
import { PageBack } from "../../components/PageBack";
import {
  ArrowRight,
  CalendarDays,
  ChevronLeft,
  CircleAlert,
  CircleCheck,
  Clock3,
  Hourglass,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  TimerReset,
  Wallet,
} from "lucide-react";
import type { GuestAccess, PlayerBooking } from "@courtflex/api";
import {
  ApiError,
  formatDateLong,
  formatMoney,
  formatTime,
  formatTimeRange,
  todayIn,
  useCancelPlayerBooking,
  useGuestCancel,
  usePlayerBooking,
  formatPlace,
  pagePath,
} from "@courtflex/api";
import {
  BookingStatusBadge,
  Button,
  ErrorState,
  Field,
  PageHeader,
  PaymentStatusBadge,
  Sheet,
  Skeleton,
  Textarea,
  cn,
  useOnline,
  useToast,
} from "@courtflex/ui";
import { pesos, shortDay, usePageRecord } from "@courtflex/features";
import { NotFound } from "../NotFound";
import { BookingTicket } from "./BookingTicket";
import { WalletPayment } from "./WalletPayment";
import { TZ, cancelDeadline } from "./booking-labels";

export function BookingPage() {
  const bookingId = usePageRecord("bookings", useParams().bookingId);
  const [params] = useSearchParams();
  const booking = usePlayerBooking(bookingId);

  if (booking.isPending) {
    return (
      <div className="mx-auto flex max-w-6xl flex-col gap-4">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-28 rounded-[28px]" />
        <Skeleton className="h-56 rounded-[28px]" />
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_23rem]">
          <Skeleton className="h-96 rounded-[24px]" />
          <Skeleton className="h-80 rounded-[26px]" />
        </div>
      </div>
    );
  }

  if (booking.error) {
    return booking.error instanceof ApiError && booking.error.status === 404 ? (
      <NotFound message="This booking isn't on your account." />
    ) : (
      <ErrorState message={booking.error.message} onRetry={() => booking.refetch()} />
    );
  }

  return <BookingView booking={booking.data} justBooked={params.get("new") === "1"} />;
}

/** One booking, for its player or (with `guest`) for a guest who opened it with its code and email. */
export function BookingView({
  booking: b,
  justBooked,
  guest,
  onForget,
}: {
  booking: PlayerBooking;
  justBooked: boolean;
  guest?: GuestAccess;
  /** Guests: leave this booking and look up another. */
  onForget?: () => void;
}) {
  const [cancelling, setCancelling] = useState(false);
  const upcoming = b.status === "pending" || b.status === "confirmed";
  const wallet = b.payment_method === "gcash" || b.payment_method === "maya";
  const awaitingPayment = wallet && b.status === "pending";
  const waiting = awaitingPayment && b.receipt?.status === "in_review";
  const countdown = useHoldCountdown(awaitingPayment && !waiting ? b.hold_expires_at : null, b.id, !!guest);
  const playDate = formatDateLong(todayIn(TZ, new Date(b.starts_at)), TZ);
  const playTime = formatTimeRange(b.starts_at, b.ends_at, TZ);

  const eyebrow = waiting
    ? "Payment in review"
    : awaitingPayment
      ? "Payment required"
      : b.status === "confirmed"
        ? "Booking confirmed"
        : b.status === "cancelled"
          ? "Booking cancelled"
          : b.status === "expired"
            ? "Hold expired"
            : b.status === "no_show"
              ? "Booking update"
              : "Your booking";

  const title =
    justBooked && awaitingPayment && !waiting
      ? "Court held. Pay to confirm."
      : justBooked && waiting
        ? "Payment sent."
        : justBooked && upcoming
          ? "You're booked"
          : `${b.court.name}, ${shortDay(b.starts_at)}`;

  return (
    <div className="mx-auto max-w-6xl pb-8">
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-3">
        {guest ? (
          <button
            type="button"
            onClick={onForget}
            className="tap inline-flex items-center gap-1 text-sm font-semibold text-line-dim transition-colors hover:text-line"
          >
            <ChevronLeft className="size-4" aria-hidden />
            Find another booking
          </button>
        ) : (
          <PageBack to="/bookings" className="mb-0">
            My bookings
          </PageBack>
        )}

        <span className="hidden items-center gap-1.5 text-xs font-semibold text-line-dim sm:inline-flex">
          <ShieldCheck className="size-3.5 text-success" aria-hidden />
          Secure booking
        </span>
      </div>

      <PageHeader
        className="mt-4 mb-6"
        eyebrow={
          <>
            <Sparkles className="size-3.5" aria-hidden /> {eyebrow}
          </>
        }
        title={title}
        description={`${b.venue.name} · ${playDate} · ${playTime}`}
      >
        <div className="mt-3 flex flex-wrap items-center gap-2.5">
          <BookingStatusBadge status={b.status} />
          <PaymentStatusBadge status={b.payment_status} />
        </div>
      </PageHeader>

      {awaitingPayment ? (
        <>
          <HoldHero booking={b} waiting={waiting} countdown={countdown} />

          <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start">
            <div className="min-w-0">
              <WalletPayment booking={b} guest={guest} />
            </div>

            <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-8">
              <BookingTicket booking={b} />
              <VenueCard booking={b} upcoming={upcoming} />
            </aside>
          </div>

          <div className="mt-5">
            <Cancellation booking={b} upcoming={upcoming} onCancel={() => setCancelling(true)} />
          </div>
        </>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start">
          <div className="flex min-w-0 flex-col gap-4">
            {justBooked && upcoming && (
              <Notice tone="success" title="Show this pass at the front desk">
                {guest
                  ? `To open this booking again, use View Bookings with the code and ${guest.email}.`
                  : "It's also saved in My bookings, whenever you need the code again."}
              </Notice>
            )}

            <PaymentSummary booking={b} />
            <VenueCard booking={b} upcoming={upcoming} />
            <Cancellation booking={b} upcoming={upcoming} onCancel={() => setCancelling(true)} />

            {b.status === "cancelled" && (
              <Notice tone="neutral" title="This booking was cancelled">
                {b.cancellation
                  ? b.cancellation.by_player
                    ? `You cancelled this on ${shortDay(b.cancellation.cancelled_at)}.`
                    : `${b.venue.name} cancelled this on ${shortDay(b.cancellation.cancelled_at)}. Call them if you have questions.`
                  : "This booking is no longer active."}
              </Notice>
            )}

            {b.status === "expired" && wallet && (
              <Notice
                tone="warn"
                title="The hold ended before payment was confirmed"
                action={
                  <Link
                    to={`/venues/${b.venue.slug}/book`}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line/20 px-4 text-sm font-semibold transition hover:border-line/35 hover:bg-court-raised/40"
                  >
                    Book again
                    <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                }
              >
                The hold ran out, so the court was released. Nothing was charged.
              </Notice>
            )}

            {b.status === "no_show" && (
              <Notice tone="danger" title="The venue marked this as a no-show">
                If that is wrong, call {b.venue.name} at {b.venue.contact_phone}.
              </Notice>
            )}
          </div>

          <aside className="min-w-0 lg:sticky lg:top-8">
            <BookingTicket booking={b} />
          </aside>
        </div>
      )}

      {upcoming && (
        <CancelSheet booking={b} guest={guest} open={cancelling} onClose={() => setCancelling(false)} />
      )}
    </div>
  );
}

/**
 * The hold itself is the most important information on this screen: how much
 * time is left, what to send, and what happens when the clock hits zero.
 */
function HoldHero({
  booking: b,
  waiting,
  countdown,
}: {
  booking: PlayerBooking;
  waiting: boolean;
  countdown: { text: string; percent: number; left: number };
}) {
  const method = b.payment_method === "maya" ? "Maya" : "GCash";
  const holdEnds = b.hold_expires_at ? formatTime(b.hold_expires_at, TZ) : null;
  const submitted = b.receipt ? formatTime(b.receipt.submitted_at, TZ) : null;

  return (
    <section aria-labelledby="hold-h" className="app-hero overflow-hidden">
      <CourtSketch />
      <div className="relative z-10 p-5 sm:p-7">
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
          <div className="flex min-w-0 items-start gap-4">
            <span className="relative grid size-12 shrink-0 place-items-center rounded-2xl border border-ball/25 bg-ball/[0.09] text-accent sm:size-14">
              {waiting ? (
                <CircleCheck className="size-6 sm:size-7" aria-hidden />
              ) : (
                <TimerReset className="size-6 sm:size-7" aria-hidden />
              )}
              <span className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-court-deep">
                <span
                  className={cn(
                    "size-2 rounded-full",
                    waiting ? "bg-field" : "animate-pulse bg-signal-amber",
                  )}
                  aria-hidden
                />
              </span>
            </span>

            <div className="min-w-0">
              <p className="app-eyebrow">{waiting ? "Payment in review" : "Your court is secured"}</p>
              <h2
                id="hold-h"
                className="mt-2 max-w-2xl text-2xl leading-[1.08] font-extrabold tracking-[-0.035em] sm:text-3xl"
              >
                {waiting ? "Receipt sent. The venue is checking it." : "Your court is on hold."}
              </h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-line/70">
                {waiting
                  ? `${b.venue.name} is matching your ${method} payment to this booking. The court stays held while they check.`
                  : `Send ${pesos(b.total)} by ${method} and upload the receipt before the hold ends. If it expires, the court is released.`}
              </p>
            </div>
          </div>

          {waiting ? (
            <div className="flex items-center gap-3 rounded-2xl border border-field/25 bg-court-deep/45 px-4 py-3 backdrop-blur sm:min-w-56">
              <span className="grid size-10 place-items-center rounded-xl bg-field/10 text-success">
                <Hourglass className="size-5" aria-hidden />
              </span>
              <div>
                <p className="text-2xs font-bold tracking-[0.14em] text-line-dim uppercase">Receipt sent</p>
                <p className="mt-0.5 text-xl font-extrabold font-condensed text-success">{submitted}</p>
                <p className="text-2xs text-line-dim">Waiting for approval</p>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-4 rounded-2xl border border-ball/25 bg-court-deep/50 px-4 py-3 backdrop-blur sm:min-w-64">
              <div>
                <p className="text-2xs font-bold tracking-[0.14em] text-line-dim uppercase">Time left</p>
                <p
                  className="mt-0.5 text-3xl leading-none font-extrabold font-condensed text-accent tabular-nums"
                  aria-label={`${countdown.text} left on the hold`}
                >
                  {countdown.text}
                </p>
              </div>
              <span className="h-10 w-px bg-line/15" aria-hidden />
              <div>
                <p className="text-2xs font-bold tracking-[0.14em] text-line-dim uppercase">Hold ends</p>
                <p className="mt-0.5 text-lg leading-none font-bold font-condensed">{holdEnds}</p>
                <p className="mt-1 text-2xs text-line-dim">Philippine time</p>
              </div>
            </div>
          )}
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-line/10 pt-5 sm:grid-cols-4">
          <HeroFact label="Amount due" value={pesos(b.total)} tone="gold" />
          <HeroFact label="Pay with" value={method} />
          <HeroFact label="Court" value={b.court.name} />
          <HeroFact
            label="Play time"
            value={`${shortDay(b.starts_at)} · ${formatTimeRange(b.starts_at, b.ends_at, TZ)}`}
          />
        </dl>

        {!waiting && (
          <div className="mt-5">
            <div className="flex items-center justify-between gap-3 text-2xs font-semibold text-line-dim">
              <span>Hold expires at {holdEnds}</span>
              <span>{Math.round(countdown.percent)}% left</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line/10">
              <div
                className="h-full rounded-full bg-linear-to-r from-signal-amber via-ball to-field transition-[width] duration-500"
                style={{ width: `${countdown.percent}%` }}
              />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function HeroFact({ label, value, tone }: { label: string; value: string; tone?: "gold" }) {
  return (
    <div className="min-w-0">
      <dt className="text-2xs font-bold tracking-[0.14em] text-line-dim uppercase">{label}</dt>
      <dd
        className={cn(
          "mt-0.5 text-sm leading-snug font-semibold [overflow-wrap:anywhere]",
          tone === "gold" && "text-accent",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function CourtSketch() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 60 30"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 size-full text-line/[0.07]"
    >
      <rect x="1" y="1" width="58" height="28" fill="none" stroke="currentColor" strokeWidth="1" />
      <line x1="19" y1="1" x2="19" y2="29" stroke="currentColor" strokeWidth="1" />
      <line x1="41" y1="1" x2="41" y2="29" stroke="currentColor" strokeWidth="1" />
      <line x1="1" y1="15" x2="19" y2="15" stroke="currentColor" strokeWidth="1" />
      <line x1="41" y1="15" x2="59" y2="15" stroke="currentColor" strokeWidth="1" />
      <line x1="30" y1="0" x2="30" y2="30" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

function PaymentSummary({ booking: b }: { booking: PlayerBooking }) {
  const wallet = b.payment_method === "gcash" || b.payment_method === "maya";
  return (
    <section className="app-card p-5 sm:p-6" aria-labelledby="pay-summary-h">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="app-eyebrow">The money</p>
          <h2 id="pay-summary-h" className="mt-1.5 text-lg font-bold tracking-[-0.02em]">
            Payment details
          </h2>
        </div>
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-line/10 bg-court-raised/30 text-line-dim">
          <Wallet className="size-4" aria-hidden />
        </span>
      </div>

      <dl className="mt-4">
        <Line label="Court fee" value={pesos(b.total)} />
        <Line
          label={wallet ? `Paid by ${b.payment_method === "maya" ? "Maya" : "GCash"}` : "Paid at the venue"}
          value={formatMoney(b.amount_paid)}
        />
        {b.status !== "cancelled" && <Line label="Still to pay" value={formatMoney(b.balance_due)} strong />}
      </dl>

      {wallet && b.receipt?.status === "approved" && (
        <p className="mt-3 text-sm text-success">
          Receipt approved by the venue. Reference {b.receipt.reference_number}.
        </p>
      )}
      {!wallet && b.status !== "cancelled" && (
        <div className="mt-4 rounded-xl border border-line/10 bg-court-deep/25 p-3.5">
          <p className="text-sm leading-relaxed text-line/80">{b.payment_instructions}</p>
          <p className="mt-1 text-xs text-line-dim">Nothing is charged in the app.</p>
        </div>
      )}
    </section>
  );
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b court-line py-2.5 last:border-b-0">
      <dt className={strong ? "text-sm font-semibold" : "text-sm text-line-dim"}>{label}</dt>
      <dd
        className={cn(
          "text-right font-condensed tabular-nums",
          strong ? "text-xl font-extrabold text-accent" : "text-sm",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function VenueCard({ booking: b, upcoming }: { booking: PlayerBooking; upcoming: boolean }) {
  const tel = b.venue.contact_phone.replace(/\s/g, "");
  return (
    <section className="app-card p-4 sm:p-5" aria-labelledby="where-h">
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-field/20 bg-field/[0.06] text-success">
          <MapPin className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="app-eyebrow">Where you're playing</p>
          <h2 id="where-h" className="mt-1.5 text-base leading-tight font-bold [overflow-wrap:anywhere]">
            {b.venue.name}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-line-dim">
            {formatPlace(b.venue.address, b.venue.city, b.venue.province)}
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-line/10 bg-court-deep/30 px-3.5 py-3">
        <p className="text-sm font-semibold [overflow-wrap:anywhere]">{b.court.name}</p>
        <p className="mt-0.5 text-xs text-line-dim capitalize">
          {b.court.indoor_outdoor} · {b.court.surface_type.toLowerCase()}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <a
          href={`tel:${tel}`}
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line/20 px-3.5 text-xs font-semibold transition hover:border-line/35 hover:bg-court-raised/40"
        >
          <Phone className="size-3.5 text-success" aria-hidden />
          Call venue
        </a>
        <Link
          to={pagePath("courts", b.court.id)}
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line/20 px-3.5 text-xs font-semibold transition hover:border-line/35 hover:bg-court-raised/40"
        >
          {upcoming ? "Court page" : "Book again"}
          <ArrowRight className="size-3.5 text-line-dim" aria-hidden />
        </Link>
      </div>

      {b.notes && <p className="mt-3 text-xs text-line-dim">Your note: {b.notes}</p>}
    </section>
  );
}

function Cancellation({
  booking: b,
  upcoming,
  onCancel,
}: {
  booking: PlayerBooking;
  upcoming: boolean;
  onCancel: () => void;
}) {
  if (!upcoming) return null;
  return (
    <section
      className="app-card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-5"
      aria-labelledby="cancel-h"
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-line/10 bg-court-raised/30 text-line-dim">
          <CalendarDays className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="app-eyebrow">Plan changed?</p>
          <h2 id="cancel-h" className="mt-1 text-base font-bold tracking-[-0.02em]">
            Cancellation
          </h2>
          <p className="mt-1 text-sm font-semibold">{cancelDeadline(b.cancel_until, b.starts_at)}</p>
          <p className="mt-0.5 max-w-prose text-xs leading-relaxed text-line-dim">{b.cancellation_policy}</p>
          {!b.can_cancel && b.cancel_blocked_reason && (
            <p className="mt-2 border-l-2 border-signal-amber pl-3 text-sm">{b.cancel_blocked_reason}</p>
          )}
        </div>
      </div>
      {b.can_cancel && (
        <Button variant="danger" size="sm" className="w-full shrink-0 sm:w-auto" onClick={onCancel}>
          Cancel booking
        </Button>
      )}
    </section>
  );
}

function Notice({
  tone,
  title,
  children,
  action,
}: {
  tone: "success" | "warn" | "danger" | "neutral";
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  const styles = {
    success: "border-field/25 bg-field/[0.055] text-success",
    warn: "border-signal-amber/25 bg-signal-amber/[0.06] text-signal-amber",
    danger: "border-signal-red/25 bg-signal-red/[0.05] text-signal-red",
    neutral: "border-line/15 bg-court-deep/25 text-line-dim",
  };
  const Icon = tone === "success" ? CircleCheck : tone === "neutral" ? Clock3 : CircleAlert;
  return (
    <section className={cn("rounded-2xl border p-4 sm:p-5", styles[tone])}>
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
        <div className="min-w-0">
          <h2 className="text-sm font-bold tracking-[-0.01em] text-line">{title}</h2>
          <div className="mt-0.5 text-sm leading-relaxed text-line-dim">{children}</div>
          {action && <div className="mt-3">{action}</div>}
        </div>
      </div>
    </section>
  );
}

function useHoldCountdown(until: string | null, bookingId: string, guest: boolean) {
  const qc = useQueryClient();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!until) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [until]);

  const left = until ? Math.max(0, new Date(until).getTime() - now) : 0;

  useEffect(() => {
    if (until && left === 0) {
      void qc.invalidateQueries({
        queryKey: guest ? ["guest", "booking"] : ["player", "booking", bookingId],
      });
    }
  }, [until, left, qc, guest, bookingId]);

  const m = Math.floor(left / 60_000);
  const s = Math.floor((left % 60_000) / 1000);

  return {
    left,
    text: `${m}:${String(s).padStart(2, "0")}`,
    percent: until ? Math.max(0, Math.min(100, (left / (30 * 60_000)) * 100)) : 0,
  };
}

function CancelSheet({
  booking: b,
  guest,
  open,
  onClose,
}: {
  booking: PlayerBooking;
  guest?: GuestAccess;
  open: boolean;
  onClose: () => void;
}) {
  const asPlayer = useCancelPlayerBooking(b.id);
  const asGuest = useGuestCancel(guest ?? null);
  const cancel = guest ? asGuest : asPlayer;
  const toast = useToast();
  const online = useOnline();
  const [reason, setReason] = useState("");
  const error = cancel.error instanceof ApiError ? cancel.error : null;
  const close = () => {
    cancel.reset();
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={close}
      title="Cancel this booking?"
      description={`${b.court.name} at ${b.venue.name}, ${shortDay(b.starts_at)} at ${formatTime(b.starts_at, TZ)}.`}
      footer={
        <div className="flex gap-3">
          <Button
            variant="danger"
            className="flex-1"
            loading={cancel.isPending}
            disabled={!online}
            onClick={() =>
              cancel.mutate(
                { reason: reason.trim() || undefined },
                {
                  onSuccess: () => {
                    toast({ tone: "success", message: "Booking cancelled." });
                    onClose();
                  },
                },
              )
            }
          >
            Cancel booking
          </Button>
          <Button onClick={close}>Keep it</Button>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        <div>
          <p className="font-semibold">{cancelDeadline(b.cancel_until, b.starts_at)}</p>
          <p className="mt-1 text-sm text-line-dim">{b.cancellation_policy}</p>
        </div>
        <Field label="Reason (optional)" hint="The venue sees this." error={error?.field("reason")}>
          {(p) => (
            <Textarea {...p} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} />
          )}
        </Field>
        {error && !error.field("reason") && (
          <p role="alert" className="border-l-2 border-signal-red pl-3 text-sm">
            {error.message}
          </p>
        )}
      </div>
    </Sheet>
  );
}
