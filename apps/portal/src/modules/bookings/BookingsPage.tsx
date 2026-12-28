import { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Loader2,
  Plus,
  ScanLine,
  Search,
} from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router";
import {
  formatDateLong,
  formatTime,
  isOfflineFeatureEnabled,
  shiftDate,
  todayIn,
  useBookingLookup,
  useCalendar,
} from "@courtflex/api";
import { Button, ErrorState, Input, PaymentDot, Skeleton, cn, useOnline } from "@courtflex/ui";
import { useClubContext } from "../../app/club-context";
import { PortalEyebrow, PortalPage, PortalSection } from "../../shared/PageChrome";
import { CourtGrid } from "./CourtGrid";
import { useBookingSheets } from "./BookingSheets";
import { ScanSheet } from "./ScanSheet";
import { useNow } from "./use-now";

export function BookingsPage() {
  const { club, can } = useClubContext();
  const tz = club.timezone;
  const today = todayIn(tz);
  const [params, setParams] = useSearchParams();
  const date = params.get("date") ?? today;
  const setDate = (d: string) => setParams(d === today ? {} : { date: d }, { replace: true });
  const calendar = useCalendar(club.id, date);
  const { bookingId } = useParams<{ bookingId?: string }>();
  const { openBooking, openWalkIn, sheets } = useBookingSheets();
  const now = useNow();

  // Booking code search + scan
  const [searchCode, setSearchCode] = useState("");
  const [scanOpen, setScanOpen] = useState(false);
  const lookup = useBookingLookup(club.id, searchCode);

  const handleScanned = useCallback((code: string) => {
    setScanOpen(false);
    setSearchCode(code);
  }, []);

  // Auto-open booking modal when lookup succeeds or navigated via deep link
  useEffect(() => {
    if (bookingId) openBooking(bookingId);
  }, [bookingId]);

  useEffect(() => {
    if (lookup.data) {
      const id = lookup.data.id;
      queueMicrotask(() => {
        openBooking(id);
        setSearchCode("");
      });
    }
  }, [lookup.data, openBooking]);

  // Walk-ins work offline too: they wait on this device for confirmation.
  const online = useOnline();
  const canWalkIn =
    can("createWalkInBooking") &&
    !club.read_only &&
    club.settings.allow_walk_ins &&
    (online || isOfflineFeatureEnabled("desk"));

  const dayNumber = Math.round(
    (Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000,
  );
  const dayWord =
    dayNumber === 0 ? "Today" : dayNumber === 1 ? "Tomorrow" : dayNumber === -1 ? "Yesterday" : null;
  const bookings = (calendar.data?.blocks ?? []).filter((b) => b.booking);
  const bookedHours =
    Math.round(
      (bookings.reduce((min, b) => min + (Date.parse(b.ends_at) - Date.parse(b.starts_at)), 0) / 3_600_000) *
        10,
    ) / 10;

  return (
    <PortalPage>
      <section aria-labelledby="bookings-title" className="app-hero px-5 pt-5 pb-5 sm:px-7 sm:py-6">
        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="app-eyebrow">
              <PortalEyebrow icon={CalendarDays}>Court calendar</PortalEyebrow>
            </p>
            <h1 id="bookings-title" className="app-page-title mt-3">
              Bookings
            </h1>
            <p className="app-page-lede">
              {formatDateLong(date, tz)}
              {dayWord && (
                <>
                  <span aria-hidden>{" · "}</span>
                  {dayWord}
                </>
              )}
              {calendar.data && (
                <>
                  <span aria-hidden>{" · "}</span>
                  {bookings.length} {bookings.length === 1 ? "booking" : "bookings"}, {bookedHours}h booked
                </>
              )}
            </p>
          </div>
          {canWalkIn && (
            <div className="flex shrink-0 flex-wrap items-center gap-2 max-sm:[&>*]:flex-1 max-sm:[&>*]:justify-center">
              <Button variant="primary" size="lg" onClick={() => openWalkIn({ date })}>
                <Plus className="size-4" aria-hidden />
                New walk-in
              </Button>
              <Link
                to=".."
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-line/20 bg-court-raised/40 px-5 text-sm font-semibold text-line transition hover:border-line/35 hover:bg-court-raised/70 max-sm:w-full"
              >
                Back to today
              </Link>
            </div>
          )}
        </div>

        {/* Booking code search + QR scan */}
        <div className="relative z-10 mt-4 flex items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
              aria-hidden
            />
            <Input
              type="search"
              placeholder="Search booking code…"
              value={searchCode}
              onChange={(e) => setSearchCode(e.target.value.toUpperCase())}
              className="h-10 pr-3 pl-9 text-sm"
            />
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setScanOpen(true)}
            aria-label="Scan QR code"
            className="size-10 shrink-0 rounded-lg px-0"
          >
            <ScanLine className="size-4" aria-hidden />
          </Button>
          {lookup.isFetching && (
            <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-line-dim">
              <Loader2 className="size-3.5 animate-spin" aria-hidden /> Searching…
            </span>
          )}
          {lookup.isError && searchCode.trim().length >= 5 && (
            <span className="shrink-0 text-xs text-signal-red">No booking found.</span>
          )}
        </div>
      </section>

      <PortalSection
        className="mt-4 sm:mt-6"
        title="Court board"
        description="Tap an open slot to start a walk-in, or a booking to manage it."
        icon={Clock3}
        action={
          date === today && (
            <span className="inline-flex h-9 items-center gap-2 rounded-full border border-field/25 bg-field/8 px-3 text-2xs font-bold tracking-[0.1em] text-success uppercase">
              <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-field" />
              <span className="font-condensed tracking-normal">{formatTime(now.toISOString(), tz)}</span>
            </span>
          )
        }
        bodyClassName="p-2 sm:p-3"
      >
        <div className="mb-2 rounded-xl border border-line/10 bg-court-deep/30 px-2.5 py-2 sm:px-3">
          <Legend />
        </div>
        <div className="mb-2 flex flex-wrap items-center gap-2 px-1">
          <div className="flex items-center gap-1 rounded-full border border-line/12 bg-court-deep/40 p-1">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setDate(shiftDate(date, -1))}
              aria-label="Previous day"
              className="size-9 rounded-full px-0"
            >
              <ChevronLeft className="size-4" aria-hidden />
            </Button>
            <label className="sr-only" htmlFor="cal-date">
              Go to date
            </label>
            <Input
              id="cal-date"
              type="date"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              className="h-9 w-[9.4rem] border-0 bg-transparent px-1 text-center text-sm font-semibold font-condensed shadow-none focus:bg-court-deep/60"
            />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setDate(shiftDate(date, 1))}
              aria-label="Next day"
              className="size-9 rounded-full px-0"
            >
              <ChevronRight className="size-4" aria-hidden />
            </Button>
          </div>
          <Button
            size="sm"
            variant={date === today ? "ghost" : "secondary"}
            onClick={() => setDate(today)}
            disabled={date === today}
            className={cn("rounded-full", date === today && "text-line-dim")}
          >
            Today
          </Button>
        </div>

        {calendar.isPending && <Skeleton className="h-[480px]" />}
        {calendar.error && <ErrorState message={calendar.error.message} onRetry={() => calendar.refetch()} />}
        {calendar.data && (
          <CourtGrid
            day={calendar.data}
            timeZone={tz}
            onOpenBooking={(id) => openBooking(id)}
            onPickSlot={
              canWalkIn ? (courtId, startsAt) => openWalkIn({ courtId, startsAt, date }) : undefined
            }
          />
        )}
      </PortalSection>
      {sheets}
      <ScanSheet open={scanOpen} onClose={() => setScanOpen(false)} onScanned={handleScanned} />
    </PortalPage>
  );
}

function Legend() {
  return (
    <ul className="flex flex-wrap items-center gap-1.5 text-[0.72rem] text-line-dim" aria-label="Legend">
      <li className="inline-flex items-center gap-1.5 rounded-full border border-line/12 bg-court-deep/50 px-2.5 py-1">
        <PaymentDot status="unpaid" /> Unpaid
      </li>
      <li className="inline-flex items-center gap-1.5 rounded-full border border-line/12 bg-court-deep/50 px-2.5 py-1">
        <PaymentDot status="partially_paid" /> Part paid
      </li>
      <li className="inline-flex items-center gap-1.5 rounded-full border border-line/12 bg-court-deep/50 px-2.5 py-1">
        <PaymentDot status="paid" /> Paid
      </li>
      <li className="inline-flex items-center gap-1.5 rounded-full border border-line/12 bg-court-deep/50 px-2.5 py-1">
        <span className="h-3 w-4 rounded-[3px] border-l-[3px] border-court-outer-bright bg-court-outer" />{" "}
        Open play
      </li>
      <li className="inline-flex items-center gap-1.5 rounded-full border border-line/12 bg-court-deep/50 px-2.5 py-1">
        <span className="h-3 w-4 rounded-[3px] border border-line-faint bg-[repeating-linear-gradient(135deg,var(--color-line-faint)_0_3px,transparent_3px_6px)]" />
        Maintenance
      </li>
      <li className="inline-flex items-center gap-1.5 rounded-full border border-line/12 bg-court-deep/50 px-2.5 py-1">
        <span className="h-3 w-4 rounded-[3px] border border-dashed border-signal-amber" /> Pending
      </li>
    </ul>
  );
}
