import { Link } from "react-router";
import { CalendarCheck, Check, MapPin } from "lucide-react";
import type { HostCourtBooking } from "@courtflex/api";
import { formatDateShort, formatTimeRange } from "@courtflex/api";
import { Button, cn, Skeleton } from "@courtflex/ui";

const linkButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-linear-to-b from-ball-bright to-ball px-5 text-sm font-semibold text-ball-ink transition hover:brightness-105";

/**
 * The organizer's own court bookings. Clubs and organizers host on courts they
 * booked, so choosing one here fills in the venue, date, time and court.
 */
export function HostBookingPicker({
  bookings,
  loading,
  error,
  onRetry,
  eventName,
  isPicked,
  onPick,
}: {
  bookings: HostCourtBooking[] | undefined;
  loading: boolean;
  error: Error | null;
  onRetry: () => void;
  /** "an open-play session" or "a tournament". */
  eventName: string;
  isPicked: (booking: HostCourtBooking) => boolean;
  onPick: (booking: HostCourtBooking) => void;
}) {
  if (loading) {
    return (
      <div className="grid gap-2 sm:grid-cols-2" aria-label="Loading your court bookings">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
      </div>
    );
  }

  if (!bookings) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-signal-amber/35 bg-signal-amber/8 p-3.5 text-sm">
        <p className="min-w-0 flex-1">
          {error?.message ?? "Your court bookings couldn't load."} We check them again when you save.
        </p>
        <Button size="sm" onClick={onRetry}>
          Try again
        </Button>
      </div>
    );
  }

  if (bookings.length === 0) {
    return (
      <div className="flex flex-col items-start gap-3 rounded-xl border border-signal-amber/35 bg-signal-amber/8 p-4">
        <div>
          <p className="font-semibold">Book a court before creating {eventName}.</p>
          <p className="mt-1 text-sm leading-relaxed text-line-dim">
            Once the venue confirms your booking, come back and choose it here.
          </p>
        </div>
        <Link to="/courts" className={linkButton}>
          <CalendarCheck className="size-4" aria-hidden />
          Find a court
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <ul className="grid gap-2 sm:grid-cols-2">
        {bookings.map((booking) => {
          const picked = isPicked(booking);
          return (
            <li key={booking.id} className="min-w-0">
              <button
                type="button"
                aria-pressed={picked}
                disabled={!booking.usable}
                onClick={() => onPick(booking)}
                className={cn(
                  "flex h-full w-full items-start gap-3 rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ball",
                  picked ? "border-ball/55 bg-ball/8" : "border-line/12 hover:border-line/28",
                  !booking.usable && "cursor-not-allowed opacity-75 hover:border-line/12",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border",
                    picked ? "border-ball bg-ball text-ball-ink" : "border-line/20 text-transparent",
                  )}
                >
                  <Check className="size-3.5" />
                </span>
                <span className="min-w-0 flex-1 text-xs text-line-dim">
                  <span className="block text-sm font-semibold [overflow-wrap:anywhere] text-line">
                    {booking.court.name}
                  </span>
                  <span className="mt-0.5 flex items-start gap-1">
                    <MapPin className="mt-0.5 size-3 shrink-0" aria-hidden />
                    <span className="[overflow-wrap:anywhere]">{booking.venue.name}</span>
                  </span>
                  <span className="mt-0.5 block font-semibold text-line">
                    {formatDateShort(booking.starts_at, booking.timezone)},{" "}
                    {formatTimeRange(booking.starts_at, booking.ends_at, booking.timezone)}
                  </span>
                  {booking.problem && <span className="mt-1 block text-signal-amber">{booking.problem}</span>}
                  {booking.events.map((event) => (
                    <span key={`${event.type}:${event.id}`} className="mt-1 block [overflow-wrap:anywhere]">
                      Used by {event.name},{" "}
                      {formatTimeRange(event.starts_at, event.ends_at, booking.timezone)}
                    </span>
                  ))}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <Link
        to="/courts"
        className="inline-flex min-h-11 items-center self-start text-sm font-semibold text-accent underline underline-offset-4"
      >
        Book another court
      </Link>
    </div>
  );
}
