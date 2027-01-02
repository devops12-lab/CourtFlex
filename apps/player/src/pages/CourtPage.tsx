import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { ArrowRight, CalendarDays, Clock3, MapPin, Phone, ShieldCheck, Sparkles, Sun } from "lucide-react";
import type { CourtPublic } from "@courtflex/api";
import {
  ApiError,
  formatDateShort,
  formatTime,
  formatTimeRange,
  shiftDate,
  todayIn,
  useCourtPublic,
  usePublicAvailability,
  formatPlace,
  pagePath,
} from "@courtflex/api";
import { cn, ErrorState, Input, Segmented, Skeleton } from "@courtflex/ui";
import {
  breadcrumbSchema,
  pesos,
  shortDay,
  sportsVenueSchema,
  useSeo,
  usePageRecord,
} from "@courtflex/features";
import { PageBack } from "../components/PageBack";
import { clock } from "./CourtsPage";
import { NotFound } from "./NotFound";

const TZ = "Asia/Manila";
const days = [
  [1, "Monday"],
  [2, "Tuesday"],
  [3, "Wednesday"],
  [4, "Thursday"],
  [5, "Friday"],
  [6, "Saturday"],
  [0, "Sunday"],
] as const;

export function CourtPage() {
  const courtId = usePageRecord("courts", useParams().courtId);
  const court = useCourtPublic(courtId);
  if (court.isPending) {
    return (
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">
        <Skeleton className="h-9 w-28 rounded-full" />
        <Skeleton className="h-64 rounded-[28px]" />
        <Skeleton className="h-72 rounded-[24px]" />
      </div>
    );
  }
  if (court.error) {
    return court.error instanceof ApiError && court.error.status === 404 ? (
      <NotFound message="This court isn't listed on CourtFlex." />
    ) : (
      <ErrorState message={court.error.message} onRetry={() => court.refetch()} />
    );
  }
  return <CourtView court={court.data} />;
}

function CourtView({ court: c }: { court: CourtPublic }) {
  const place = [c.venue.city, c.venue.province].filter(Boolean).join(", ");
  useSeo({
    title: `${c.name} at ${c.venue.name}`,
    description: `Check availability, hourly rates, and operating hours for ${c.name} at ${c.venue.name}${place ? ` in ${place}` : ""}. Book online with CourtFlex.`,
    canonicalPath: pagePath("courts", c.id),
    image: c.images[0]?.url,
    imageAlt: `${c.name} at ${c.venue.name}`,
    jsonLd: [
      sportsVenueSchema({
        name: `${c.name} — ${c.venue.name}`,
        path: pagePath("courts", c.id),
        image: c.images[0]?.url,
        address: c.venue.address,
        city: c.venue.city,
        province: c.venue.province,
        telephone: c.venue.contact_phone,
      }),
      breadcrumbSchema([
        { name: "Home", path: "/" },
        { name: "Courts", path: "/courts" },
        { name: c.venue.name, path: `/venues/${c.venue.slug}` },
        { name: c.name, path: pagePath("courts", c.id) },
      ]),
    ],
  });
  return (
    <div className="mx-auto w-full max-w-6xl pb-8">
      <PageBack to={`/venues/${c.venue.slug}`}>{c.venue.name}</PageBack>

      <section className="app-hero overflow-hidden" aria-labelledby="court-h">
        <CourtSketch />
        <div className="relative z-10 p-5 sm:p-7">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start">
            <div className="min-w-0">
              <p className="app-eyebrow">
                <Sparkles className="size-3.5" aria-hidden /> Court
              </p>
              <h1
                id="court-h"
                className="mt-2 text-3xl leading-[1.04] font-extrabold tracking-[-0.04em] [overflow-wrap:anywhere] sm:text-4xl"
              >
                {c.name}
              </h1>
              <p className="mt-2 text-sm font-medium text-line/70 capitalize">
                {c.indoor_outdoor} · {c.surface_type.toLowerCase()}
              </p>
              <p className="mt-4 flex max-w-2xl items-start gap-2 text-sm leading-relaxed text-line/75">
                <MapPin className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                <span>{formatPlace(c.venue.address, c.venue.city)}</span>
              </p>
              {c.venue.contact_phone && (
                <a
                  href={`tel:${c.venue.contact_phone.replace(/\s/g, "")}`}
                  className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-line-dim transition-colors hover:text-line"
                >
                  <Phone className="size-3.5 text-success" aria-hidden />
                  {c.venue.contact_phone}
                </a>
              )}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row lg:flex-col lg:items-stretch">
              {c.venue.bookable && (
                <Link
                  to={`${pagePath("courts", c.id)}/book`}
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-linear-to-b from-ball-bright to-ball px-5 text-sm font-semibold text-ball-ink shadow-[0_10px_28px_-14px_rgb(5_150_105/0.65)] transition hover:brightness-105"
                >
                  Book this court
                  <ArrowRight className="size-4" aria-hidden />
                </Link>
              )}
              <span className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-field/25 bg-court-deep/35 px-4 text-xs font-semibold text-success backdrop-blur">
                <ShieldCheck className="size-3.5" aria-hidden />
                {c.venue.bookable ? "Live availability" : "Call to book"}
              </span>
            </div>
          </div>

          <dl className="mt-6 grid grid-cols-2 gap-3 border-t border-line/10 pt-5 sm:grid-cols-4">
            <Fact label="From" value={`${pesos(c.base_price)}/hr`} tone="gold" />
            <Fact label="Booking" value={c.venue.bookable ? "Online" : "By phone"} />
            <Fact label="Surface" value={c.surface_type} />
            <Fact label="Book ahead" value={`${c.venue.booking_window_days} days`} />
          </dl>
        </div>
      </section>

      {c.images.length > 0 && (
        <section aria-label={`${c.name} photos`} className="mt-5">
          <ul className="grid gap-2 sm:grid-cols-3">
            {c.images.map((image, index) => (
              <li
                key={image.id}
                className={cn(
                  "overflow-hidden rounded-2xl border border-line/10 bg-court-deep/30",
                  index === 0 && "sm:col-span-2 sm:row-span-2",
                )}
              >
                <img
                  src={image.url}
                  alt={`${c.name}, view ${index + 1}`}
                  loading={index === 0 ? "eager" : "lazy"}
                  decoding="async"
                  className={cn("w-full object-cover", index === 0 ? "h-56 sm:h-full" : "h-40")}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {c.venue.bookable ? (
        <Availability court={c} />
      ) : (
        <section role="status" className="app-card mt-5 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl border border-signal-amber/25 bg-signal-amber/10 text-signal-amber">
              <Phone className="size-4" aria-hidden />
            </span>
            <div>
              <h2 className="text-lg font-extrabold tracking-[-0.02em]">Not bookable in the app yet</h2>
              <p className="mt-1 text-sm leading-relaxed text-line-dim">
                {c.venue.name} doesn't take bookings on CourtFlex yet. Call them to book
                {c.venue.contact_phone ? ` at ${c.venue.contact_phone}` : ""}.
              </p>
            </div>
          </div>
        </section>
      )}

      <div className="mt-5 grid gap-4 md:grid-cols-2">
        <section aria-labelledby="rates-h" className="app-card p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="app-eyebrow">Pricing</p>
              <h2 id="rates-h" className="mt-1.5 text-lg font-extrabold tracking-[-0.02em]">
                Rates per hour
              </h2>
            </div>
            <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-ball/20 bg-ball/8 text-accent">
              <Clock3 className="size-4" aria-hidden />
            </span>
          </div>
          <dl className="mt-4 divide-y divide-line/10 border-t border-line/10">
            <Row label="Standard" value={pesos(c.base_price)} />
            {c.price_rules.map((r) => (
              <Row
                key={r.id}
                label={`${r.day_of_week === null ? "Every day" : days.find((d) => d[0] === r.day_of_week)![1]}, ${clock(r.starts_at)} to ${clock(r.ends_at)}`}
                value={pesos(r.price)}
              />
            ))}
          </dl>
          <p className="mt-3 text-xs leading-relaxed text-line-dim">
            The price is confirmed when you book. Payment is handled by the venue.
          </p>
        </section>

        <section aria-labelledby="hours-h" className="app-card p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="app-eyebrow">Opening hours</p>
              <h2 id="hours-h" className="mt-1.5 text-lg font-extrabold tracking-[-0.02em]">
                When the lights are on
              </h2>
            </div>
            <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-field/20 bg-field/8 text-success">
              <Sun className="size-4" aria-hidden />
            </span>
          </div>
          <dl className="mt-4 divide-y divide-line/10 border-t border-line/10">
            {days.map(([d, name]) => {
              const h = c.hours.find((x) => x.weekday === d);
              return (
                <Row
                  key={d}
                  label={name}
                  value={
                    !h || h.is_closed
                      ? "Closed"
                      : h.opens_at === "00:00" && h.closes_at === "24:00"
                        ? "Open 24 hours"
                        : `${clock(h.opens_at!)} to ${clock(h.closes_at!)}`
                  }
                />
              );
            })}
          </dl>
          {c.closures.length > 0 && (
            <div className="mt-3 rounded-xl border border-signal-amber/25 bg-signal-amber/[0.06] p-3 text-xs leading-relaxed text-signal-amber">
              <p className="font-semibold">Closed on</p>
              <ul className="mt-1">
                {c.closures.map((x) => (
                  <li key={x.starts_at}>
                    {formatDateShort(x.starts_at, TZ)}, {formatTimeRange(x.starts_at, x.ends_at, TZ)}:{" "}
                    {x.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      <section className="app-card mt-5 p-5 sm:p-6" aria-labelledby="venue-h">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="app-eyebrow">At the venue</p>
            <h2 id="venue-h" className="mt-1.5 text-lg font-extrabold tracking-[-0.02em]">
              {c.venue.name}
            </h2>
          </div>
          <Link
            to={`/venues/${c.venue.slug}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-line/15 px-3.5 text-xs font-semibold text-line-dim transition hover:border-line/30 hover:text-line"
          >
            Venue page
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        </div>
        <ul className="mt-4 flex flex-wrap gap-2">
          {c.venue.amenities.map((a) => (
            <li
              key={a}
              className="rounded-full border border-line/15 bg-court-raised/25 px-3 py-1.5 text-xs font-medium text-line/85"
            >
              {a}
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-3xl border-t border-line/10 pt-3 text-xs leading-relaxed text-line-dim">
          <span className="font-semibold text-line">Cancellation:</span> {c.venue.cancellation_policy}
        </p>
      </section>
    </div>
  );
}

function Fact({ label, value, tone }: { label: string; value: string; tone?: "gold" }) {
  return (
    <div className="min-w-0">
      <dt className="text-2xs font-bold tracking-[0.14em] text-line-dim uppercase">{label}</dt>
      <dd
        className={cn(
          "mt-0.5 text-sm leading-snug font-semibold [overflow-wrap:anywhere] capitalize",
          tone === "gold" && "text-accent",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
      <dt className="text-line-dim">{label}</dt>
      <dd className="text-right font-medium font-condensed">{value}</dd>
    </div>
  );
}

const lengths = ["60", "90", "120"] as const;
type Length = (typeof lengths)[number];

/**
 * Live availability. Read straight from the server every time; picking a time
 * reserves nothing until the player confirms on the review page.
 */
function Availability({ court: c }: { court: CourtPublic }) {
  const today = todayIn(TZ);
  const last = shiftDate(today, c.venue.booking_window_days);
  const [params, setParams] = useSearchParams();
  const asked = params.get("date") ?? "";
  const date = asked >= today && asked <= last ? asked : today;
  const minutes: Length = lengths.find((l) => l === params.get("minutes")) ?? "60";
  const [picked, setPicked] = useState<string | null>(null);
  const slots = usePublicAvailability(c.id, date, Number(minutes));
  const upcoming = (slots.data ?? []).filter((s) => new Date(s.starts_at) > new Date());
  // A picked time that's no longer free (someone else booked it) drops out on the next refresh.
  const choice = upcoming.find((s) => s.starts_at === picked && s.available) ?? null;

  const set = (key: "date" | "minutes", value: string) => {
    const next = new URLSearchParams(params);
    next.set(key, value);
    setParams(next, { replace: true });
    setPicked(null);
  };

  return (
    <section className="app-card mt-5 scroll-mt-24 p-5 sm:p-6" aria-labelledby="avail-h">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl border border-ball/25 bg-ball/10 text-accent">
            <CalendarDays className="size-5" aria-hidden />
          </span>
          <div>
            <p className="app-eyebrow">Live availability</p>
            <h2 id="avail-h" className="mt-1.5 text-xl font-extrabold tracking-[-0.025em] sm:text-2xl">
              Pick your court time
            </h2>
            <p className="mt-1 text-sm leading-relaxed text-line-dim">
              Book up to {c.venue.booking_window_days} days ahead. Choose a start time, then review the price.
            </p>
          </div>
        </div>
        <span className="hidden items-center gap-1.5 rounded-full border border-field/20 bg-field/[0.06] px-3 py-1.5 text-xs font-semibold text-success sm:inline-flex">
          <ShieldCheck className="size-3.5" aria-hidden />
          Straight from the venue
        </span>
      </div>

      <div className="mt-5 flex flex-wrap items-end gap-3 rounded-2xl border border-line/10 bg-court-deep/25 p-3.5 sm:p-4">
        <label htmlFor="avail-date" className="flex flex-1 flex-col gap-1.5 text-sm font-medium">
          Date
          <Input
            id="avail-date"
            type="date"
            min={today}
            max={last}
            value={date}
            onChange={(e) => e.target.value && set("date", e.target.value)}
            className="h-11 w-full sm:w-auto"
          />
        </label>
        <Segmented
          label="Length"
          value={minutes}
          onChange={(v) => set("minutes", v)}
          options={[
            { value: "60", label: "1 h" },
            { value: "90", label: "1.5 h" },
            { value: "120", label: "2 h" },
          ]}
        />
        <span className="ml-auto hidden text-xs text-line-dim sm:block">
          {upcoming.filter((s) => s.available).length} open starts
        </span>
      </div>

      <div className="mt-5">
        {slots.isPending && <Skeleton className="h-28 rounded-2xl" />}
        {slots.error && <ErrorState message={slots.error.message} onRetry={() => slots.refetch()} />}
        {slots.data && upcoming.length === 0 && (
          <div className="rounded-2xl border border-dashed border-line/15 bg-court-deep/20 p-6 text-center">
            <p className="font-semibold">No times left that day</p>
            <p className="mt-1 text-sm text-line-dim">Try another date or a shorter session.</p>
          </div>
        )}
        {upcoming.length > 0 && (
          <ul
            className="grid grid-cols-3 gap-2 sm:grid-cols-6"
            aria-label={`Start times on ${formatDateShort(`${date}T12:00:00Z`, TZ)}`}
          >
            {upcoming.map((s) => {
              const on = choice?.starts_at === s.starts_at;
              return (
                <li key={s.starts_at}>
                  <button
                    type="button"
                    disabled={!s.available}
                    aria-pressed={on}
                    onClick={() => setPicked(on ? null : s.starts_at)}
                    className={cn(
                      "flex min-h-16 w-full flex-col items-center justify-center rounded-2xl border px-1 text-sm transition-[border-color,background-color,color,transform] active:scale-[0.98]",
                      on
                        ? "border-ball bg-ball text-ball-ink shadow-[0_8px_22px_-10px_rgb(5_150_105/0.7)]"
                        : s.available
                          ? "border-line-faint bg-court-deep/35 hover:border-ball/45 hover:bg-court-raised"
                          : "cursor-not-allowed border-transparent text-line-faint line-through",
                    )}
                  >
                    <span className="font-semibold font-condensed">{formatTime(s.starts_at, TZ)}</span>
                    {s.available ? (
                      <span
                        className={cn("text-xs font-condensed", on ? "text-ball-ink/75" : "text-line-dim")}
                      >
                        {pesos(s.price)}
                      </span>
                    ) : (
                      <span className="sr-only">taken</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {choice && (
        <div className="sticky bottom-24 z-20 mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ball/25 bg-court-raised/90 p-4 shadow-[0_-12px_40px_-8px_rgb(0_0_0/0.7)] backdrop-blur-xl md:bottom-4">
          <div className="min-w-0">
            <p className="font-semibold">
              {shortDay(choice.starts_at)}, {formatTimeRange(choice.starts_at, choice.ends_at, TZ)}
            </p>
            <p className="mt-0.5 text-sm text-line-dim">
              {c.name}, {pesos(choice.price)} at the venue
            </p>
          </div>
          <Link
            to={`${pagePath("courts", c.id)}/book?start=${encodeURIComponent(choice.starts_at)}&minutes=${minutes}`}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-ball px-5 text-sm font-bold text-ball-ink shadow-[0_10px_28px_-10px_rgb(5_150_105/0.7)] transition hover:bg-ball-bright"
          >
            Review booking
            <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      )}
    </section>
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
