import { CalendarDays, Clock3, MapPin, ScanLine } from "lucide-react";
import { formatDateLong, formatTimeRange, todayIn, type PlayerBooking } from "@courtflex/api";
import { QrCode } from "@courtflex/features";
import { cn } from "@courtflex/ui";
import { TZ } from "./booking-labels";

/**
 * The booking as a court pass. The code is the one thing front-desk staff need
 * to read from a phone held at arm's length, so it gets its own line and can
 * wrap instead of being squeezed into a narrow ticket column.
 */
export function BookingTicket({ booking: b, className }: { booking: PlayerBooking; className?: string }) {
  const off = b.status === "cancelled" || b.status === "expired";
  const inReview = b.receipt?.status === "in_review";
  const date = todayIn(TZ, new Date(b.starts_at));
  const playTime = formatTimeRange(b.starts_at, b.ends_at, TZ);

  return (
    <section
      aria-label={`Court pass ${b.booking_code}`}
      className={cn(
        "relative overflow-hidden rounded-[26px] border shadow-[0_24px_70px_-40px_rgb(0_0_0/0.95)]",
        off ? "border-line/10 bg-court-raised text-line-dim" : "border-line/15 bg-court-outer text-line",
        className,
      )}
    >
      <CourtLines dashed={off} />

      <div className="relative flex items-center justify-between gap-3 px-5 pt-4 pb-2">
        <span className="app-eyebrow text-[0.62rem] text-accent/90">Court pass</span>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.6rem] font-semibold",
            off
              ? "border-line/15 text-line-dim"
              : inReview
                ? "border-signal-amber/30 bg-signal-amber/[0.07] text-signal-amber"
                : "border-line/20 bg-court-deep/25 text-line/80",
          )}
        >
          <span
            className={cn(
              "size-1.5 rounded-full",
              off
                ? "bg-line-dim"
                : inReview
                  ? "bg-signal-amber"
                  : b.status === "pending"
                    ? "bg-ball"
                    : "bg-field",
            )}
            aria-hidden
          />
          {off
            ? "Inactive"
            : inReview
              ? "Receipt in review"
              : b.status === "pending"
                ? "Awaiting payment"
                : "Ready to play"}
        </span>
      </div>

      <div className="relative px-5 pt-1 pb-5">
        <p className="text-[0.62rem] font-bold tracking-[0.18em] text-line/55 uppercase">Booking code</p>
        <p
          data-testid="booking-code"
          className={cn(
            "mt-1 text-[clamp(1.6rem,7vw,2.5rem)] leading-[1.06] font-expanded tracking-[0.015em] break-all",
            off ? "text-line-dim line-through decoration-line-dim/50" : "text-accent",
          )}
        >
          {b.booking_code}
        </p>

        {!off && (
          <div className="mt-4 flex items-center gap-4 rounded-2xl border border-line/10 bg-court-deep/25 p-3">
            <QrCode
              value={b.booking_code}
              alt={`Scan QR code for booking ${b.booking_code}`}
              data-testid="booking-qr"
              className="size-[6.75rem]"
            />
            <div className="min-w-0">
              <p className="text-[0.6rem] font-bold tracking-[0.14em] text-line/60 uppercase">
                Scan at the front desk
              </p>
              <p className="mt-1 text-xs leading-relaxed text-line-dim">
                Staff can scan this QR with the camera instead of typing the code.
              </p>
            </div>
          </div>
        )}

        <dl className="mt-5 grid gap-x-4 gap-y-4 border-t border-dashed border-line/25 pt-4 sm:grid-cols-2">
          <Fact icon={CalendarDays} label="Date" value={formatDateLong(date, TZ)} />
          <Fact icon={Clock3} label="Time" value={playTime} />
          <Fact icon={MapPin} label="Court" value={b.court.name} />
          <Fact icon={MapPin} label="Venue" value={b.venue.name} />
        </dl>
      </div>

      <div className="relative flex items-center justify-between gap-3 border-t border-dashed border-line/25 bg-court-deep/20 px-5 py-3">
        <span className="min-w-0 truncate text-[0.68rem] font-medium text-line/65">
          {off ? "This pass is no longer valid" : "Show this pass at the front desk"}
        </span>
        <ScanLine className="size-4 shrink-0 text-line/45" aria-hidden />
      </div>
    </section>
  );
}

function Fact({ icon: Icon, label, value }: { icon: typeof CalendarDays; label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-[0.6rem] font-bold tracking-[0.14em] text-line/50 uppercase">
        <Icon className="size-3 shrink-0" aria-hidden />
        {label}
      </dt>
      <dd className="mt-1 text-sm leading-snug font-semibold [overflow-wrap:anywhere]">{value}</dd>
    </div>
  );
}

/** A 44 × 20 ft court, stretched behind the pass. Lines keep their width at any size. */
function CourtLines({ dashed }: { dashed: boolean }) {
  const stroke = {
    stroke: "currentColor",
    strokeOpacity: dashed ? 0.18 : 0.22,
    strokeWidth: 1.5,
    vectorEffect: "non-scaling-stroke" as const,
    strokeDasharray: dashed ? "5 7" : undefined,
    fill: "none",
  };
  return (
    <svg
      aria-hidden
      viewBox="0 0 44 20"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-2 h-[calc(100%-1rem)] w-[calc(100%-1rem)]"
    >
      <rect x="0" y="0" width="44" height="20" {...stroke} />
      <line x1="15" y1="0" x2="15" y2="20" {...stroke} />
      <line x1="29" y1="0" x2="29" y2="20" {...stroke} />
      <line x1="0" y1="10" x2="15" y2="10" {...stroke} />
      <line x1="29" y1="10" x2="44" y2="10" {...stroke} />
      <line
        x1="22"
        y1="-1"
        x2="22"
        y2="21"
        {...stroke}
        strokeWidth={3}
        strokeOpacity={dashed ? 0.25 : 0.42}
      />
    </svg>
  );
}
