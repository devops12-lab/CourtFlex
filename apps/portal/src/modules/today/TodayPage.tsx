import type { ReactNode } from "react";
import { Link } from "react-router";
import {
  ArrowRight,
  CalendarDays,
  Clock3,
  LayoutGrid,
  Plus,
  Receipt,
  Sun,
  Trophy,
  Wallet,
} from "lucide-react";
import type { CalendarBlock, CalendarDay, DailySummary } from "@courtflex/api";
import {
  formatDateShort,
  formatMoney,
  formatTime,
  isOfflineFeatureEnabled,
  paymentMethodLabels,
  prefetchVenueForOffline,
  shiftDate,
  todayIn,
  useCalendar,
  useDailySummary,
} from "@courtflex/api";
import { Button, cn, EmptyState, ErrorState, PaymentStatusBadge, Skeleton, useOnline } from "@courtflex/ui";
import { useClubContext } from "../../app/club-context";
import {
  PortalEyebrow,
  PortalPage,
  PortalSection,
  portalQuietLink,
  portalSectionLink,
} from "../../shared/PageChrome";
import { CourtTimeline } from "../bookings/CourtTimeline";
import { useBookingSheets } from "../bookings/BookingSheets";
import { useNow } from "../bookings/use-now";
import { useOrganizerSessions, useReceiptsToCheck } from "@courtflex/api";
import { CapacityPips, PrepareOffline } from "@courtflex/features";

export function TodayPage() {
  const { club, can } = useClubContext();
  const tz = club.timezone;
  const today = todayIn(tz);
  const calendar = useCalendar(club.id, today);
  // Takings are for the owner and managers; other staff never ask for them.
  const canSeeTakings = can("viewClubReports");
  const summary = useDailySummary(club.id, today, canSeeTakings);
  const { openBooking, openWalkIn, sheets } = useBookingSheets();
  const online = useOnline();
  const now = useNow();
  // Walk-ins work offline too: they wait on this device for confirmation.
  const canWalkIn =
    can("createWalkInBooking") &&
    !club.read_only &&
    club.settings.allow_walk_ins &&
    (online || isOfflineFeatureEnabled("desk"));
  const presence = calendar.data ? courtPresence(calendar.data, now) : null;

  return (
    <PortalPage>
      <TodayHero
        today={today}
        now={now}
        day={calendar.data}
        loading={calendar.isLoading}
        summary={summary.data}
        presence={presence}
        timeZone={tz}
        canWalkIn={canWalkIn}
        onWalkIn={() => openWalkIn({ date: today })}
      />

      {/* Saves the venue's screens on this device, so the desk keeps working if the internet drops. */}
      <PrepareOffline
        kind="venue"
        id={club.id}
        title={club.name}
        className="mt-4 sm:mt-6"
        extra={(qc) => prefetchVenueForOffline(qc, club.id, [today, shiftDate(today, 1)], can)}
      />

      <ReceiptsToCheck onOpen={openBooking} />

      {(calendar.isLoading || (presence && presence.length > 0)) && (
        <PortalSection
          className="mt-4 sm:mt-6"
          title="Courts right now"
          description="Who's on court this minute, and where a walk-in fits."
          icon={LayoutGrid}
          bodyClassName="p-3 sm:p-4"
        >
          {presence ? (
            <CourtsNow
              presence={presence}
              timeZone={tz}
              canWalkIn={canWalkIn}
              onBook={(courtId) => openWalkIn({ date: today, courtId })}
            />
          ) : (
            <Skeleton className="h-41" />
          )}
        </PortalSection>
      )}

      {summary.isLoading && (
        <div className={glanceGrid}>
          {[0, 1, 2, 3].map((tile) => (
            <Skeleton key={tile} className="h-32" />
          ))}
        </div>
      )}
      {summary.data && <Glance summary={summary.data} />}

      <PortalSection
        className="mt-4 sm:mt-6"
        title="Court board"
        description="Every lane, every hour, with the current time marked."
        icon={Clock3}
        action={
          <Link to="bookings" className={portalSectionLink}>
            Full calendar
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        }
        bodyClassName="p-2 sm:p-3"
      >
        {calendar.isPending && <Skeleton className="h-60" />}
        {calendar.error && <ErrorState message={calendar.error.message} onRetry={() => calendar.refetch()} />}
        {calendar.data && (
          <CourtTimeline day={calendar.data} timeZone={tz} onOpenBooking={(id) => openBooking(id)} />
        )}
      </PortalSection>

      <OpenPlayToday />

      <div
        className={cn(
          "mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 sm:mt-6 lg:gap-5",
          canSeeTakings && "lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]",
        )}
      >
        <PortalSection
          title="Up next"
          description="The next games on your courts."
          icon={CalendarDays}
          bodyClassName="p-0"
        >
          {calendar.isPending && (
            <div className="p-4">
              <Skeleton className="h-48" />
            </div>
          )}
          {calendar.data && (
            <UpNext
              blocks={calendar.data.blocks}
              courtName={(id) => calendar.data.courts.find((c) => c.id === id)?.name ?? "Court"}
              onOpen={openBooking}
              canPay={can("recordOnsitePayment") && !club.read_only && online}
              onWalkIn={canWalkIn ? () => openWalkIn({ date: today }) : undefined}
            />
          )}
        </PortalSection>

        {canSeeTakings && (
          <PortalSection
            title="Collected today"
            description="What the desk has taken so far."
            icon={Wallet}
            bodyClassName="p-4 sm:p-5"
          >
            {summary.isPending && <Skeleton className="h-48" />}
            {summary.error && (
              <ErrorState message={summary.error.message} onRetry={() => summary.refetch()} />
            )}
            {summary.data && <Ledger summary={summary.data} />}
          </PortalSection>
        )}
      </div>
      {sheets}
    </PortalPage>
  );
}

/** One court's state this minute: free, or busy until the current game ends. */
interface CourtPresence {
  id: string;
  name: string;
  kind: string;
  busyUntil: string | null;
  closure: string | null;
}

function courtPresence(day: CalendarDay, now: Date): CourtPresence[] {
  const occupies = (b: CalendarBlock) =>
    (b.status === "confirmed" || b.status === "active") &&
    new Date(b.starts_at) <= now &&
    new Date(b.ends_at) > now;

  return day.courts.map((court) => {
    const block = day.blocks.find((b) => b.court_id === court.id && occupies(b));
    const closure = day.closures.find(
      (c) => c.court_id === court.id && new Date(c.starts_at) <= now && new Date(c.ends_at) > now,
    );
    return {
      id: court.id,
      name: court.name,
      kind: court.indoor_outdoor,
      busyUntil: block ? block.ends_at : null,
      closure: closure ? closure.reason : null,
    };
  });
}

function TodayHero({
  today,
  now,
  day,
  loading,
  summary,
  presence,
  timeZone,
  canWalkIn,
  onWalkIn,
}: {
  today: string;
  now: Date;
  day: CalendarDay | undefined;
  loading: boolean;
  summary: DailySummary | undefined;
  presence: CourtPresence[] | null;
  timeZone: string;
  canWalkIn: boolean;
  onWalkIn: () => void;
}) {
  const anchor = new Date(`${today}T12:00:00Z`);
  const weekday = new Intl.DateTimeFormat("en-PH", { weekday: "long", timeZone }).format(anchor);
  const dateLine = new Intl.DateTimeFormat("en-PH", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone,
  }).format(anchor);
  const clock = formatTime(now.toISOString(), timeZone);
  const isOpen = day ? now >= new Date(day.opens_at) && now <= new Date(day.closes_at) : false;
  const free = presence?.filter((c) => !c.busyUntil && !c.closure).length ?? 0;

  return (
    <section aria-labelledby="today-hero" className="app-hero px-5 pt-5 pb-5 sm:px-7 sm:pt-6 sm:pb-6">
      <div className="relative z-10">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {" "}
          <p className="app-eyebrow">
            <PortalEyebrow icon={Sun}>Front desk</PortalEyebrow>
          </p>
          {day && (
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-2xs font-bold tracking-[0.12em] uppercase",
                isOpen
                  ? "border-field/35 bg-field/10 text-success"
                  : "border-line/20 bg-court-raised/40 text-line-dim",
              )}
            >
              <span
                aria-hidden
                className={cn("size-1.5 rounded-full", isOpen ? "animate-pulse bg-field" : "bg-line-dim")}
              />
              {isOpen ? "Open now" : "Closed"}
            </span>
          )}
        </div>

        <h1 id="today-hero" className="app-page-title mt-3">
          {weekday}
        </h1>
        <p className="app-page-lede">
          {dateLine} <span aria-hidden>{" · "}</span> {clock}
          {day && (
            <>
              <span aria-hidden className="px-1 text-line-dim/50">
                ·
              </span>
              {isOpen
                ? `Court time until ${formatTime(day.closes_at, timeZone)}`
                : `Opens ${formatTime(day.opens_at, timeZone)}`}
            </>
          )}
        </p>

        {(presence || loading) && (
          <dl className="mt-5 grid grid-cols-[repeat(3,auto)] gap-1 border-t border-line/12 pt-4 sm:grid-cols-3 sm:gap-2">
            <HeroMetric
              label="Free now"
              value={presence ? `${free}/${presence.length}` : "–"}
              detail="Courts"
            />
            <HeroMetric
              label="Bookings"
              value={summary ? String(summary.bookings_count) : "–"}
              detail="Today"
            />
            <HeroMetric
              label="Court hours"
              value={
                summary
                  ? `${Math.round(summary.booked_hours * 10) / 10}/${summary.open_hours}`
                  : day
                    ? "Open"
                    : "–"
              }
              detail="Taken today"
            />
          </dl>
        )}

        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center">
          {canWalkIn && (
            <Button variant="primary" size="lg" onClick={onWalkIn} className="max-sm:w-full">
              <Plus className="size-4" aria-hidden />
              New walk-in
            </Button>
          )}
          <Link to="bookings" className={cn(portalQuietLink, "max-sm:w-full sm:h-12")}>
            Open calendar
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </section>
  );
}

function HeroMetric({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="min-w-0 px-1 first:pl-0 last:pr-0 sm:px-3">
      {/* One line even on 320px phones, so the three figures stay level. */}
      <dt className="text-2xs font-bold tracking-[0.03em] whitespace-nowrap text-line-dim uppercase sm:tracking-[0.08em]">
        {label}
      </dt>
      <dd className="mt-1.5 text-xl leading-none font-extrabold font-condensed tabular-nums sm:text-2xl">
        {value}
      </dd>
      <dd className="mt-1 truncate text-[0.7rem] text-line-dim">{detail}</dd>
    </div>
  );
}

function CourtsNow({
  presence,
  timeZone,
  canWalkIn,
  onBook,
}: {
  presence: CourtPresence[];
  timeZone: string;
  canWalkIn: boolean;
  onBook: (courtId: string) => void;
}) {
  return (
    <ul className="-mx-1 flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-1 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:px-0 lg:grid-cols-4">
      {presence.map((court) => {
        const free = !court.busyUntil && !court.closure;
        return (
          <li key={court.id} className="w-[13.5rem] shrink-0 snap-start sm:w-auto">
            <div
              className={cn(
                "flex h-full flex-col gap-3 rounded-xl border p-3.5",
                free
                  ? "border-field/25 bg-[linear-gradient(150deg,rgb(13_148_136/0.1),transparent_60%)]"
                  : "border-line/10 bg-court-deep/30",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{court.name}</p>
                  <p className="text-xs text-line-dim capitalize">{court.kind}</p>
                </div>
                <span
                  aria-hidden
                  className={cn(
                    "mt-1 size-2 shrink-0 rounded-full",
                    free ? "bg-field shadow-[0_0_0_4px_rgb(13_148_136/0.15)]" : "bg-line-dim/40",
                  )}
                />
              </div>
              <div className="mt-auto">
                <p className={cn("text-sm font-semibold", free ? "text-success" : "text-line")}>
                  {free ? "Free now" : court.closure ? `Closed: ${court.closure}` : "In play"}
                </p>
                <p className="mt-0.5 text-xs text-line-dim">
                  {free
                    ? "Open for a walk-in"
                    : court.busyUntil
                      ? `Until ${formatTime(court.busyUntil, timeZone)}`
                      : "Not bookable"}
                </p>
              </div>
              {free && canWalkIn && (
                <button
                  type="button"
                  onClick={() => onBook(court.id)}
                  className="-mb-0.5 tap inline-flex w-fit items-center gap-1 text-sm font-semibold text-accent hover:underline hover:underline-offset-4"
                >
                  Book this court
                  <ArrowRight className="size-3.5" aria-hidden />
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

const glanceGrid = "mt-4 grid grid-cols-2 gap-2.5 sm:mt-6 sm:grid-cols-4 sm:gap-3";

function Glance({ summary }: { summary: DailySummary }) {
  const booked = Math.round(summary.booked_hours * 10) / 10;
  const share = summary.open_hours > 0 ? Math.min(booked / summary.open_hours, 1) : 0;
  const owes = Number(summary.balance_due_total) > 0;

  return (
    <dl className={glanceGrid}>
      <GlanceTile
        label="Bookings"
        value={String(summary.bookings_count)}
        detail="Courts reserved today"
        icon={CalendarDays}
      />
      <GlanceTile
        label="Court hours"
        value={`${booked}h`}
        detail={`of ${summary.open_hours}h open`}
        icon={Clock3}
      >
        <span className="mt-2.5 block h-1.5 overflow-hidden rounded-full bg-court-raised/70">
          <span
            className="block h-full rounded-full bg-linear-to-r from-field to-ball"
            style={{ width: `${Math.max(share * 100, share > 0 ? 4 : 0)}%` }}
          />
        </span>
      </GlanceTile>
      <GlanceTile
        label="Collected"
        value={formatMoney(summary.collected_total)}
        detail="Taken at the desk"
        icon={Wallet}
        tone="field"
      />
      <GlanceTile
        label="Still to collect"
        value={formatMoney(summary.balance_due_total)}
        detail={owes ? "Open balances today" : "All settled today"}
        icon={Receipt}
        tone={owes ? "amber" : "default"}
      />
    </dl>
  );
}

const glanceTones = {
  default: { value: "text-line", icon: "border-line-faint bg-court-raised/60 text-line" },
  field: { value: "text-success", icon: "border-field/30 bg-field/10 text-success" },
  amber: { value: "text-signal-amber", icon: "border-signal-amber/30 bg-signal-amber/10 text-signal-amber" },
} as const;

function GlanceTile({
  label,
  value,
  detail,
  icon: Icon,
  tone = "default",
  children,
}: {
  label: string;
  value: string;
  detail: string;
  icon: typeof CalendarDays;
  tone?: keyof typeof glanceTones;
  children?: ReactNode;
}) {
  const t = glanceTones[tone];
  return (
    <div className="app-card p-3.5 sm:p-4">
      <dt className="flex min-h-7 items-start justify-between gap-2 text-2xs font-bold tracking-[0.12em] text-line-dim uppercase">
        {label}
        <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border", t.icon)}>
          <Icon className="size-3.5" aria-hidden />
        </span>
      </dt>
      <dd
        className={cn(
          "mt-2.5 text-lg leading-none font-extrabold font-condensed tabular-nums min-[24rem]:text-xl",
          t.value,
        )}
      >
        {value}
      </dd>
      <dd className="mt-1.5 text-[0.7rem] text-line-dim">{detail}</dd>
      {children && <dd>{children}</dd>}
    </div>
  );
}

function UpNext({
  blocks,
  courtName,
  onOpen,
  canPay,
  onWalkIn,
}: {
  blocks: CalendarBlock[];
  courtName: (id: string) => string;
  onOpen: (id: string, pay?: boolean) => void;
  canPay: boolean;
  onWalkIn?: () => void;
}) {
  const { club } = useClubContext();
  const now = useNow();
  const upcoming = blocks
    .filter(
      (b) =>
        b.booking &&
        new Date(b.ends_at) > now &&
        (b.booking.status === "confirmed" || b.booking.status === "pending"),
    )
    .slice(0, 6);

  if (upcoming.length === 0) {
    return (
      <div className="p-4">
        <EmptyState
          title="No more bookings today"
          body="Every remaining court hour is open. Walk-ins can be added from here."
          action={
            onWalkIn && (
              <Button size="sm" onClick={onWalkIn}>
                New walk-in
              </Button>
            )
          }
        />
      </div>
    );
  }

  return (
    <ul className="divide-y divide-line/10">
      {upcoming.map((block) => {
        const b = block.booking!;
        const playing = new Date(b.starts_at) <= now;
        const owes = Number(b.balance_due) > 0;
        const [time, meridiem] = formatTime(b.starts_at, club.timezone).split(" ");
        return (
          <li
            key={b.id}
            className="group flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 transition-colors hover:bg-court-raised/15 sm:px-5"
          >
            <span
              className={cn(
                "grid w-12 shrink-0 place-items-center rounded-xl border px-1 py-1.5 text-center",
                playing ? "border-ball/40 bg-ball/10" : "border-line/12 bg-court-deep/40",
              )}
            >
              <span className="text-sm leading-none font-bold font-condensed">{time}</span>
              <span className="mt-0.5 text-2xs font-bold tracking-wide text-line-dim uppercase">
                {meridiem}
              </span>
            </span>

            <button
              type="button"
              onClick={() => onOpen(b.id)}
              className="flex min-w-0 flex-1 flex-col items-start gap-1 text-left"
            >
              <span className="w-full truncate font-semibold group-hover:text-accent">{block.label}</span>
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-line-dim">
                <span className="truncate">{courtName(b.court_id)}</span>
                <PaymentStatusBadge status={b.payment_status} />
                {playing && (
                  <span className="inline-flex items-center gap-1 font-semibold text-accent">
                    <span aria-hidden className="size-1.5 animate-pulse rounded-full bg-ball" />
                    On court now
                  </span>
                )}
                {b.status === "pending" && (
                  <span className="font-semibold text-signal-amber">Awaiting confirmation</span>
                )}
              </span>
            </button>

            {owes && canPay && (
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-xs font-condensed text-line-dim">{formatMoney(b.balance_due)} due</span>
                <Button size="sm" variant="secondary" onClick={() => onOpen(b.id, true)}>
                  Record payment
                </Button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Ledger({ summary }: { summary: DailySummary }) {
  const paid = summary.by_method.reduce((sum, m) => sum + Number(m.amount), 0);
  const owes = Number(summary.balance_due_total) > 0;

  return (
    <div>
      <div className="rounded-2xl border border-field/20 bg-[linear-gradient(150deg,rgb(13_148_136/0.1),transparent_65%)] p-4">
        <p className="text-2xs font-bold tracking-[0.14em] text-success uppercase">Recorded at the venue</p>
        <p className="mt-2 text-[2.1rem] leading-none font-extrabold font-condensed tracking-[-0.03em]">
          {formatMoney(summary.collected_total)}
        </p>
        {paid > 0 && (
          <p className="mt-2 text-xs text-line-dim">
            {summary.by_method.length} {summary.by_method.length === 1 ? "payment method" : "payment methods"}{" "}
            used today
          </p>
        )}
      </div>

      {summary.by_method.length === 0 && (
        <p className="mt-3 py-2 text-sm text-line-dim">No payments recorded yet today.</p>
      )}
      <dl className={cn("flex flex-col", summary.by_method.length > 0 && "mt-3")}>
        {summary.by_method.map((m) => (
          <div
            key={m.method}
            className="flex items-center justify-between border-b border-line/10 py-2.5 text-sm"
          >
            <dt className="text-line-dim">{paymentMethodLabels[m.method]}</dt>
            <dd className="font-semibold font-condensed">{formatMoney(m.amount)}</dd>
          </div>
        ))}
        <div
          className={cn(
            "mt-2 flex items-baseline justify-between rounded-xl px-3 py-2.5",
            owes ? "bg-signal-amber/8" : "bg-court-deep/30",
          )}
        >
          <dt className={cn("text-sm font-semibold", owes ? "text-signal-amber" : "text-line-dim")}>
            Still to collect
          </dt>
          <dd
            className={cn("text-lg font-bold font-condensed", owes ? "text-signal-amber" : "text-line-dim")}
          >
            {formatMoney(summary.balance_due_total)}
          </dd>
        </div>
      </dl>
    </div>
  );
}

/** Today's open play on this venue's courts, with how full each session is. */
function OpenPlayToday() {
  const { club, can } = useClubContext();
  const sessions = useOrganizerSessions("venue", club.id, "upcoming");
  const visible = can("manageOpenPlay") || can("checkInOpenPlay") || can("approvePlayerOpenPlay");
  const today = todayIn(club.timezone);
  const todays = (sessions.data ?? []).filter((s) => todayIn(club.timezone, new Date(s.starts_at)) === today);
  if (!visible || todays.length === 0) return null;
  return (
    <PortalSection
      className="mt-4 sm:mt-6"
      title="Open play today"
      description="Sessions taking over your courts today."
      icon={Trophy}
      action={
        <Link to="open-play" className={portalSectionLink}>
          All sessions
          <ArrowRight className="size-3.5" aria-hidden />
        </Link>
      }
      bodyClassName="p-0"
    >
      <ul className="divide-y divide-line/10">
        {todays.map((s) => (
          <li key={s.id}>
            <Link
              to={`open-play/${s.id}`}
              className="group flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3.5 transition-colors hover:bg-court-raised/15 sm:px-5"
            >
              <span className="w-36 shrink-0 text-lg font-bold font-condensed">
                {formatTime(s.starts_at, club.timezone)}
                {s.status === "live" && (
                  <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-ball px-2 py-0.5 text-2xs font-bold text-ball-ink uppercase">
                    <span className="size-1.5 animate-pulse rounded-full bg-ball-ink" aria-hidden />
                    Live
                  </span>
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold group-hover:text-accent">{s.title}</span>
                <span className="block text-sm text-line-dim">
                  {s.organizer.type !== "venue" ? `${s.organizer.name}, ` : ""}
                  {s.courts.map((c) => c.name).join(" and ")}
                </span>
              </span>
              <CapacityPips taken={s.registered_count} capacity={s.capacity} waitlist={s.waitlist_count} />
            </Link>
          </li>
        ))}
      </ul>
    </PortalSection>
  );
}

/** GCash and Maya receipts players sent, oldest first. Each holds a court until someone checks it. */
function ReceiptsToCheck({ onOpen }: { onOpen: (id: string) => void }) {
  const { club } = useClubContext();
  const receipts = useReceiptsToCheck(club.id);
  // A cancelled booking keeps the receipt it sent, but holds no court, so it isn't ours to check.
  const list = (receipts.data ?? []).filter((b) => b.status !== "cancelled" && b.status !== "expired");
  if (!list.length) return null;
  return (
    <PortalSection
      className="mt-4 border-signal-amber/30 bg-[linear-gradient(120deg,rgb(255_148_64/0.07),transparent_60%)] sm:mt-6"
      title={
        <>
          Receipts to check <span className="text-signal-amber">({list.length})</span>
        </>
      }
      description="Each one holds a court until you approve it or turn it down."
      icon={Receipt}
      bodyClassName="p-0"
    >
      <ul className="divide-y divide-signal-amber/15">
        {list.map((b) => (
          <li
            key={b.id}
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-5"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span
                aria-hidden
                className="grid size-9 shrink-0 place-items-center rounded-full border border-signal-amber/30 bg-signal-amber/10 text-[0.7rem] font-bold text-signal-amber"
              >
                {(b.player?.name ?? b.guest_name ?? "Guest")
                  .split(" ")
                  .slice(0, 2)
                  .map((p) => p[0])
                  .join("")
                  .toUpperCase()}
              </span>
              <span className="min-w-0">
                <span className="block truncate font-semibold">
                  {b.player?.name ?? b.guest_name ?? "Guest"}
                  <span className="px-1.5 text-line-dim">·</span>
                  {formatMoney(b.total)}
                </span>
                <span className="block truncate text-xs text-line-dim">
                  {b.payment_method === "maya" ? "Maya" : "GCash"} · {formatTime(b.starts_at, club.timezone)}{" "}
                  on {formatDateShort(b.starts_at, club.timezone)}
                  {b.receipt?.reference_number ? ` · Ref ${b.receipt.reference_number}` : ""}
                </span>
                <span className="block truncate text-xs text-line-dim">{b.booking_code}</span>
              </span>
            </span>
            <Button size="sm" variant="primary" onClick={() => onOpen(b.id)}>
              Check receipt
            </Button>
          </li>
        ))}
      </ul>
    </PortalSection>
  );
}
