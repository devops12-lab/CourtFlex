import { useEffect, useState, type ReactNode } from "react";
import { LocateFixed, Search, SlidersHorizontal, X } from "lucide-react";
import type { SkillLevel } from "@courtflex/api";
import { todayIn } from "@courtflex/api";
import { Button, cn, Field, Input, Select, useOnline } from "@courtflex/ui";
import { skillLabels } from "../labels";

const TZ = "Asia/Manila";

export type WhenPreset = "" | "today" | "tomorrow" | "weekend" | "week" | "custom";

export interface EventFilterValues {
  search: string;
  when: WhenPreset;
  dateFrom: string;
  dateTo: string;
  price: "" | "free" | "paid";
  openSpots: boolean;
  level: SkillLevel | "";
  /** Kilometres around the person; 0 looks everywhere. */
  radiusKm: number;
}

export const noEventFilters: EventFilterValues = {
  search: "",
  when: "",
  dateFrom: "",
  dateTo: "",
  price: "",
  openSpots: false,
  level: "",
  radiusKm: 0,
};

const plusDays = (day: string, days: number) => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

/** The first and last day a choice covers, counted in Philippine days. */
export function whenRange(
  values: Pick<EventFilterValues, "when" | "dateFrom" | "dateTo">,
  today = todayIn(TZ),
): { dateFrom?: string; dateTo?: string } {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  switch (values.when) {
    case "today":
      return { dateFrom: today, dateTo: today };
    case "tomorrow":
      return { dateFrom: plusDays(today, 1), dateTo: plusDays(today, 1) };
    case "weekend":
      // On a Sunday, this weekend is only today.
      return weekday === 0
        ? { dateFrom: today, dateTo: today }
        : { dateFrom: plusDays(today, 6 - weekday), dateTo: plusDays(today, 7 - weekday) };
    case "week":
      return { dateFrom: today, dateTo: plusDays(today, 6) };
    case "custom":
      return { dateFrom: values.dateFrom || undefined, dateTo: values.dateTo || undefined };
    default:
      return {};
  }
}

export function useDebouncedValue<T>(value: T, delay = 350): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

type Position =
  | { status: "off" }
  | { status: "asking" }
  | { status: "on"; lat: number; lng: number }
  | { status: "failed"; message: string };

/** Where the person is, asked for only when they choose a distance. It stays on this page. */
export function useNearMe(radiusKm: number) {
  const [position, setPosition] = useState<Position>({ status: "off" });
  const locate = () => {
    if (!("geolocation" in navigator)) {
      setPosition({
        status: "failed",
        message: "This browser can't share your location. Search by city or venue instead.",
      });
      return;
    }
    setPosition({ status: "asking" });
    navigator.geolocation.getCurrentPosition(
      (found) => setPosition({ status: "on", lat: found.coords.latitude, lng: found.coords.longitude }),
      (error) =>
        setPosition({
          status: "failed",
          message:
            error.code === error.PERMISSION_DENIED
              ? "Location is off for CourtFlex. Allow it in your browser settings, or search by city or venue."
              : "Couldn't find your location just now. Try again, or search by city or venue.",
        }),
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  };
  return {
    locate,
    status: position.status,
    message: position.status === "failed" ? position.message : null,
    near:
      radiusKm > 0 && position.status === "on" ? { lat: position.lat, lng: position.lng, radiusKm } : null,
  };
}

export const distanceAway = (km: number) => (km < 1 ? "under 1 km away" : `${km} km away`);

const levels: SkillLevel[] = ["beginner", "novice", "intermediate", "advanced", "pro"];
const distances = [5, 10, 25, 50, 100];

/** Search and filters over a list of events. Everything here is answered by the server. */
export function EventFilterPanel({
  title,
  placeholder,
  values,
  onChange,
  nearMe,
  children,
  extraCount = 0,
  onClear,
}: {
  title: string;
  placeholder: string;
  values: EventFilterValues;
  onChange: (values: EventFilterValues) => void;
  nearMe: ReturnType<typeof useNearMe>;
  /** Filters only this kind of event has. */
  children?: ReactNode;
  /** How many of those are set. */
  extraCount?: number;
  onClear: () => void;
}) {
  const online = useOnline();
  const [open, setOpen] = useState(false);
  const set = <K extends keyof EventFilterValues>(key: K, value: EventFilterValues[K]) =>
    onChange({ ...values, [key]: value });
  const count =
    [values.when, values.price, values.openSpots, values.level, values.radiusKm].filter(Boolean).length +
    extraCount;

  return (
    <section
      aria-label={title}
      data-guide="search"
      className="app-card flex min-w-0 flex-col gap-4 p-4 sm:p-5"
    >
      <div className="flex min-w-0 gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
            aria-hidden
          />
          <Input
            type="search"
            aria-label={title}
            placeholder={placeholder}
            maxLength={100}
            value={values.search}
            onChange={(e) => set("search", e.target.value)}
            className="h-12 pr-12 pl-10"
          />
          {values.search && (
            <button
              type="button"
              onClick={() => set("search", "")}
              aria-label="Clear search"
              className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 place-items-center rounded-full text-line-dim transition hover:bg-court-raised hover:text-line"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          )}
        </div>
        <Button
          size="lg"
          className="shrink-0"
          aria-expanded={open}
          disabled={!online}
          onClick={() => setOpen((o) => !o)}
        >
          <SlidersHorizontal className="size-4" aria-hidden />
          <span className="max-sm:sr-only">Filters</span>
          {count > 0 && (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-ball px-1 text-2xs font-extrabold text-ball-ink tabular-nums">
              {count}
              <span className="sr-only"> on</span>
            </span>
          )}
        </Button>
      </div>

      {!online && (
        <p className="text-xs text-line-dim">
          You're offline, so this shows what's saved on this device. Filters need a connection.
        </p>
      )}

      {open && online && (
        <div className="grid min-w-0 gap-4 border-t border-line/10 pt-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="When">
            {(p) => (
              <Select {...p} value={values.when} onChange={(e) => set("when", e.target.value as WhenPreset)}>
                <option value="">Any day</option>
                <option value="today">Today</option>
                <option value="tomorrow">Tomorrow</option>
                <option value="weekend">This weekend</option>
                <option value="week">Next 7 days</option>
                <option value="custom">Choose dates</option>
              </Select>
            )}
          </Field>
          {values.when === "custom" && (
            <>
              <Field label="From">
                {(p) => (
                  <Input
                    {...p}
                    type="date"
                    value={values.dateFrom}
                    max={values.dateTo || undefined}
                    onChange={(e) => set("dateFrom", e.target.value)}
                  />
                )}
              </Field>
              <Field label="To">
                {(p) => (
                  <Input
                    {...p}
                    type="date"
                    value={values.dateTo}
                    min={values.dateFrom || undefined}
                    onChange={(e) => set("dateTo", e.target.value)}
                  />
                )}
              </Field>
            </>
          )}
          <Field label="Skill level">
            {(p) => (
              <Select
                {...p}
                value={values.level}
                onChange={(e) => set("level", e.target.value as SkillLevel | "")}
              >
                <option value="">Any level</option>
                {levels.map((level) => (
                  <option key={level} value={level}>
                    {skillLabels[level]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {children}
          <Field label="Price">
            {(p) => (
              <Select
                {...p}
                value={values.price}
                onChange={(e) => set("price", e.target.value as EventFilterValues["price"])}
              >
                <option value="">Free or paid</option>
                <option value="free">Free</option>
                <option value="paid">Paid</option>
              </Select>
            )}
          </Field>
          <Field label="Distance">
            {(p) => (
              <Select
                {...p}
                value={String(values.radiusKm)}
                onChange={(e) => {
                  const km = Number(e.target.value);
                  set("radiusKm", km);
                  if (km > 0 && nearMe.status !== "on") nearMe.locate();
                }}
              >
                <option value="0">Anywhere</option>
                {distances.map((km) => (
                  <option key={km} value={km}>
                    Within {km} km of me
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <label className="flex min-h-12 cursor-pointer items-center gap-3 self-end rounded-xl border border-line/12 px-3 text-sm font-semibold">
            <input
              type="checkbox"
              checked={values.openSpots}
              onChange={(e) => set("openSpots", e.target.checked)}
              className="size-4 accent-(--color-ball)"
            />
            Has open spots
          </label>
        </div>
      )}

      {values.radiusKm > 0 && nearMe.status !== "on" && (
        <div role="status" className="flex flex-wrap items-center gap-3 text-sm text-line-dim">
          <LocateFixed className="size-4 shrink-0 text-accent" aria-hidden />
          <span className="min-w-0 flex-1">
            {nearMe.status === "asking"
              ? "Finding your location…"
              : (nearMe.message ?? "Share your location to see what's near you.")}
          </span>
          {nearMe.status !== "asking" && (
            <Button size="sm" onClick={nearMe.locate}>
              Use my location
            </Button>
          )}
        </div>
      )}

      {(count > 0 || values.search) && (
        <button
          type="button"
          onClick={onClear}
          className={cn(
            "inline-flex h-11 items-center gap-1 self-start rounded-full border border-line/15 px-4 text-xs font-semibold text-line-dim transition hover:border-line/30 hover:text-line",
          )}
        >
          <X className="size-3" aria-hidden />
          Clear search and filters
        </button>
      )}
    </section>
  );
}
