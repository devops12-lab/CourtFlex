import { useMemo, useState, type ReactNode } from "react";
import type { Booking } from "@courtflex/api";
import {
  ApiError,
  formatMoney,
  formatTime,
  formatTimeRange,
  minutesOfDay,
  todayIn,
  useAvailability,
  useCourts,
  useCreateWalkIn,
  usePlayerSearch,
} from "@courtflex/api";
import {
  Button,
  cn,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Segmented,
  Sheet,
  Skeleton,
  Textarea,
  useOnline,
  useToast,
} from "@courtflex/ui";
import { Check, Search } from "lucide-react";
import { useClubContext } from "../../app/club-context";

export interface WalkInPreset {
  courtId?: string;
  startsAt?: string;
  date: string;
}

type Who = "player" | "guest";

/**
 * Front-desk booking for someone at the counter. Uses the same availability
 * and pricing endpoints as player bookings; the server makes the final call.
 */
export function WalkInSheet({
  preset,
  onClose,
  onCreated,
}: {
  preset: WalkInPreset | null;
  onClose: () => void;
  onCreated: (booking: Booking) => void;
}) {
  return (
    <Sheet
      open={!!preset}
      onClose={onClose}
      title="New walk-in"
      description="Someone at the counter. Pick a court and time, then take payment from the booking."
    >
      {preset && (
        <WalkInForm
          key={`${preset.courtId}-${preset.startsAt}-${preset.date}`}
          preset={preset}
          onCreated={onCreated}
        />
      )}
    </Sheet>
  );
}

/** A numbered block, so the counter flow reads top to bottom. */
function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <section className="border-t court-line pt-4 first:border-t-0 first:pt-0">
      <div className="mb-3 flex items-center gap-2.5">
        <span className="grid size-6 shrink-0 place-items-center rounded-full border border-line/15 bg-court-raised/50 text-[0.68rem] font-bold font-condensed text-line-dim">
          {n}
        </span>
        <h3 className="text-sm font-bold tracking-[-0.01em]">{title}</h3>
      </div>
      {children}
    </section>
  );
}

function WalkInForm({ preset, onCreated }: { preset: WalkInPreset; onCreated: (b: Booking) => void }) {
  const { club } = useClubContext();
  const tz = club.timezone;
  const courts = useCourts(club.id);
  const online = useOnline();
  const toast = useToast();
  const create = useCreateWalkIn(club.id);

  const activeCourts = useMemo(() => (courts.data ?? []).filter((c) => c.status === "active"), [courts.data]);
  const [chosenCourtId, setCourtId] = useState(preset.courtId);
  const [courtQuery, setCourtQuery] = useState("");
  const courtId = chosenCourtId ?? activeCourts[0]?.id;
  const visibleCourts = useMemo(() => {
    const q = courtQuery.trim().toLowerCase();
    if (!q) return activeCourts;
    return activeCourts.filter(
      (c) => c.name.toLowerCase().includes(q) || c.indoor_outdoor.toLowerCase().includes(q),
    );
  }, [activeCourts, courtQuery]);
  const [date, setDate] = useState(preset.date);
  const [minutes, setMinutes] = useState<"60" | "90" | "120">("60");
  const [chosenStart, setStartsAt] = useState<string | undefined>(preset.startsAt);
  const [who, setWho] = useState<Who>("player");
  const [query, setQuery] = useState("");
  const [playerId, setPlayerId] = useState<string>();
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [notes, setNotes] = useState("");

  const slots = useAvailability(club.id, courtId, date, Number(minutes));
  // A chosen time drops out when the court, length or date changes, or someone else books it.
  const startsAt =
    !slots.data || slots.data.some((s) => s.starts_at === chosenStart && s.available)
      ? chosenStart
      : undefined;
  const players = usePlayerSearch(club.id, query);
  const selected = slots.data?.find((s) => s.starts_at === startsAt);
  // The venue's opening hours decide the day, so every slot stays on screen; times that
  // have already started are shown but can't be picked.
  const daySlots = slots.data ?? [];
  const now = new Date();
  const isPast = (startsAt: string) => new Date(startsAt) <= now;
  const canBook = (s: (typeof daySlots)[number]) => s.available && !isPast(s.starts_at);

  const apiError = create.error instanceof ApiError ? create.error : null;
  const today = todayIn(tz);
  const court = activeCourts.find((c) => c.id === courtId);
  const isToday = date === today;

  // A court open past midnight also offers the next morning's small hours on this day, so
  // those slots sort after the evening instead of landing under "Morning".
  const slotMinutes = (startsAt: string) => {
    const minutes = minutesOfDay(startsAt, tz);
    return todayIn(tz, new Date(startsAt)) === date ? minutes : minutes + 1440;
  };

  const periods = [
    { label: "Morning", from: 0, to: 12 * 60 },
    { label: "Afternoon", from: 12 * 60, to: 18 * 60 },
    { label: "Evening", from: 18 * 60, to: 24 * 60 },
    { label: "Late night", from: 24 * 60, to: 48 * 60 },
  ]
    .map((g) => {
      const list = daySlots.filter((s) => {
        const m = slotMinutes(s.starts_at);
        return m >= g.from && m < g.to;
      });
      return { ...g, list, free: list.filter(canBook).length };
    })
    .filter((g) => g.list.length > 0);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!courtId || !selected) return;
    create.mutate(
      {
        court_id: courtId,
        starts_at: selected.starts_at,
        ends_at: selected.ends_at,
        ...(who === "player" ? { player_id: playerId } : { guest_name: guestName, guest_phone: guestPhone }),
        notes: notes || undefined,
      },
      {
        onSuccess: (booking) => {
          toast({
            tone: "success",
            message: `Booked ${court?.name ?? "court"}, ${formatTimeRange(booking.starts_at, booking.ends_at, tz)}. Code ${booking.booking_code}.`,
          });
          onCreated(booking);
        },
      },
    );
  };

  if (courts.isPending) return <Skeleton className="h-40" />;
  if (courts.error) return <ErrorState message={courts.error.message} onRetry={() => courts.refetch()} />;
  if (activeCourts.length === 0) {
    return (
      <EmptyState
        title="No courts are open for booking"
        body="Every court is inactive or under maintenance."
      />
    );
  }

  const playerChosen = who === "player" ? !!playerId : guestName.trim().length > 0;

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 pb-1" noValidate>
      <Step n={1} title="When">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
          <Field label="Date">
            {(p) => (
              <Input
                {...p}
                type="date"
                min={today}
                value={date}
                onChange={(e) => e.target.value && setDate(e.target.value)}
              />
            )}
          </Field>
          <Segmented
            label="Length"
            value={minutes}
            onChange={setMinutes}
            options={[
              { value: "60", label: "1 h" },
              { value: "90", label: "1.5 h" },
              { value: "120", label: "2 h" },
            ]}
          />
        </div>
      </Step>

      <Step n={2} title="Court">
        <fieldset>
          <legend className="sr-only">Court</legend>
          {activeCourts.length > 5 && (
            <div className="relative mb-2.5">
              <Search
                aria-hidden
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
              />
              <Input
                type="search"
                value={courtQuery}
                onChange={(e) => setCourtQuery(e.target.value)}
                placeholder={`Search ${activeCourts.length} courts…`}
                aria-label="Search courts"
                className="pl-9"
              />
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {visibleCourts.map((c) => {
              const active = c.id === courtId;
              return (
                <label
                  key={c.id}
                  className={cn(
                    "relative flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 transition-[border-color,background-color,transform] duration-200 active:scale-[0.99] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ball",
                    active
                      ? "border-ball/70 bg-[linear-gradient(150deg,rgb(252_191_14/0.15),rgb(252_191_14/0.04))]"
                      : "border-line/12 bg-court-deep/40 hover:border-line/30",
                  )}
                >
                  <input
                    type="radio"
                    name="court"
                    className="sr-only"
                    checked={active}
                    onChange={() => setCourtId(c.id)}
                  />
                  <span
                    aria-hidden
                    className={cn(
                      "grid size-8 shrink-0 place-items-center rounded-lg border text-[0.6rem] font-bold",
                      active
                        ? "border-ball/50 bg-ball/15 text-accent"
                        : "border-line/15 bg-court-raised/50 text-line-dim",
                    )}
                  >
                    {c.name.replace(/[^0-9]/g, "").slice(-2) || "•"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{c.name}</span>
                    <span className="block truncate text-[0.68rem] text-line-dim capitalize">
                      {c.indoor_outdoor}
                    </span>
                  </span>
                  <Check
                    aria-hidden
                    className={cn(
                      "size-4 shrink-0 text-accent transition-opacity",
                      active ? "opacity-100" : "opacity-0",
                    )}
                  />
                </label>
              );
            })}
          </div>
        </fieldset>
      </Step>

      <Step n={3} title="Start time">
        {apiError?.field("starts_at") && (
          <p role="alert" className="mb-3 border-l-2 border-signal-red pl-3 text-sm">
            {apiError.field("starts_at")}
          </p>
        )}
        {slots.isPending && <Skeleton className="h-36" />}
        {slots.error && <ErrorState message={slots.error.message} onRetry={() => slots.refetch()} />}
        {slots.data && !daySlots.some(canBook) && (
          <div className="rounded-xl border border-line/12 bg-court-deep/40 p-4">
            <p className="text-sm">
              {daySlots.length === 0
                ? `${court?.name} is closed that day. Try another date.`
                : daySlots.some((s) => !isPast(s.starts_at))
                  ? `Nothing free on ${court?.name} that day. Try another court or date.`
                  : "Today's times have already passed. Pick another date."}
            </p>
            <p className="mt-1 text-xs text-line-dim">
              {daySlots.length > 0 && "Times in grey are booked or already started."}
            </p>
          </div>
        )}
        {slots.data && daySlots.some(canBook) && (
          <div className="flex flex-col gap-3">
            {periods.map((group) => (
              <div key={group.label}>
                <p className="mb-1.5 flex items-baseline justify-between gap-2">
                  <span className="text-[0.63rem] font-bold tracking-[0.14em] text-line-dim uppercase">
                    {group.label}
                  </span>
                  <span className="text-[0.68rem] font-condensed text-line-dim">
                    {group.free > 0 ? `${group.free} free` : "full"}
                  </span>
                </p>
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                  {group.list.map((s) => {
                    const isSel = s.starts_at === startsAt;
                    const past = isPast(s.starts_at);
                    const open = canBook(s);
                    return (
                      <label
                        key={s.starts_at}
                        className={cn(
                          "flex h-14 flex-col items-center justify-center rounded-xl border text-sm transition-[border-color,background-color,color,transform] duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ball",
                          past && "cursor-not-allowed border-transparent bg-court-deep/25 text-line-faint",
                          !past &&
                            !s.available &&
                            "cursor-not-allowed border-transparent bg-court-deep/25 text-line-faint line-through",
                          open &&
                            !isSel &&
                            "cursor-pointer border-line/15 bg-court-deep/45 hover:border-line/35 active:scale-[0.98]",
                          isSel &&
                            "border-ball bg-linear-to-b from-ball-bright to-ball text-ball-ink shadow-[0_8px_22px_-14px_rgb(252_191_14/0.8)]",
                        )}
                      >
                        <input
                          type="radio"
                          name="slot"
                          className="sr-only"
                          disabled={!open}
                          checked={isSel}
                          onChange={() => setStartsAt(s.starts_at)}
                        />
                        <span className="text-[0.82rem] font-semibold font-condensed">
                          {formatTime(s.starts_at, tz)}
                        </span>
                        <span
                          className={cn(
                            "mt-0.5 text-[0.62rem] font-condensed",
                            isSel ? "text-ball-ink/75" : "text-line-dim",
                          )}
                        >
                          {past ? "past" : s.available ? formatMoney(s.price) : "taken"}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
            {isToday && daySlots.some((s) => isPast(s.starts_at)) && (
              <p className="text-xs text-line-dim">
                Today's earlier times are marked past. The venue's opening hours are all here.
              </p>
            )}
          </div>
        )}
      </Step>

      <Step n={4} title="Who's playing">
        <div className="flex flex-col gap-3">
          <Segmented
            label="Booking for"
            value={who}
            onChange={setWho}
            options={[
              { value: "player", label: "CourtFlex player" },
              { value: "guest", label: "Guest" },
            ]}
          />
          {apiError?.field("player") && <p className="text-sm text-signal-red">{apiError.field("player")}</p>}

          {who === "player" ? (
            <div className="flex flex-col gap-2">
              <Field label="Find player" hint="Search by name or phone number.">
                {(p) => (
                  <Input
                    {...p}
                    type="search"
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value);
                      setPlayerId(undefined);
                    }}
                    placeholder="Jamie or 0917…"
                    autoComplete="off"
                  />
                )}
              </Field>
              {players.isFetching && <Skeleton className="h-12" />}
              {players.data && players.data.length === 0 && (
                <p className="text-sm text-line-dim">No player found. Book them as a guest instead.</p>
              )}
              {players.data && players.data.length > 0 && (
                <ul className="flex flex-col gap-1.5" role="radiogroup" aria-label="Matching players">
                  {players.data.map((pl) => {
                    const active = playerId === pl.id;
                    return (
                      <li key={pl.id}>
                        <label
                          className={cn(
                            "flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-2.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ball",
                            active
                              ? "border-ball/50 bg-ball/8"
                              : "border-line/12 bg-court-deep/40 hover:border-line/30",
                          )}
                        >
                          <input
                            type="radio"
                            name="player"
                            className="sr-only"
                            checked={active}
                            onChange={() => setPlayerId(pl.id)}
                          />
                          <span className="min-w-0">
                            <span className="block truncate font-semibold">{pl.name}</span>
                            <span className="block truncate text-xs text-line-dim">
                              {pl.home_city ?? "No home city"}
                              {pl.phone_last4 ? `, phone ending ${pl.phone_last4}` : ""}
                            </span>
                          </span>
                          <span
                            className={cn(
                              "grid size-4 shrink-0 place-items-center rounded-full border-2",
                              active ? "border-ball bg-ball" : "border-line-faint",
                            )}
                            aria-hidden
                          >
                            {active && <span className="size-1.5 rounded-full bg-ball-ink" />}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Guest name">
                {(p) => (
                  <Input
                    {...p}
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    autoComplete="off"
                  />
                )}
              </Field>
              <Field label="Phone (optional)">
                {(p) => (
                  <Input
                    {...p}
                    type="tel"
                    inputMode="tel"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(e.target.value)}
                    autoComplete="off"
                  />
                )}
              </Field>
            </div>
          )}

          <Field label="Notes (optional)">
            {(p) => (
              <Textarea
                {...p}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Renting 2 paddles"
              />
            )}
          </Field>
        </div>
      </Step>

      {create.error && !apiError?.field("starts_at") && !apiError?.field("player") && (
        <p role="alert" className="text-sm text-signal-red">
          {create.error.message}
        </p>
      )}

      <div className="sticky bottom-0 -mx-5 grid gap-3 border-t court-line bg-court-surface/95 px-5 pt-3.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            {selected ? (
              <>
                <p className="truncate text-sm font-semibold">
                  {court?.name}, {formatTimeRange(selected.starts_at, selected.ends_at, tz)}
                </p>
                <p className="truncate text-xs text-line-dim">
                  <span className="font-condensed">{formatMoney(selected.price)}</span> due at the venue
                </p>
              </>
            ) : (
              <p className="text-sm text-line-dim">Pick a start time to continue</p>
            )}
          </div>
          {selected && (
            <p className="shrink-0 text-lg font-bold font-condensed">{formatMoney(selected.price)}</p>
          )}
        </div>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          disabled={!selected || !playerChosen || !online}
          loading={create.isPending}
        >
          Create booking
        </Button>
      </div>
    </form>
  );
}
