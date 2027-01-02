import { type Dispatch, type SetStateAction, useId } from "react";
import type { HostCourtBooking, JoinRules, SkillLevel } from "@courtflex/api";
import { shiftDate, todayIn, useHostCourtBookings } from "@courtflex/api";
import { Field, Input, Select, Textarea, useOnline } from "@courtflex/ui";
import { type CoHost, CoHostPicker, CoHostsPanel } from "./CoHosts";
import { REPEAT_COUNTS } from "./CopySession";
import { CourtFinder } from "./CourtFinder";
import { EventPlaceFields, VenueModeChoice } from "./EventPlaceFields";
import { EventAccessField } from "./events/EventAccessField";
import { HostBookingPicker } from "./HostBookingPicker";
import { ImagePicker } from "./ImagePicker";
import { BracketPicker, CourtSplit, HowItWorks, PlayStylePicker } from "./PlayStylePicker";
import { Choices, Money, Toggle } from "./SessionFormParts";
import { pesos, shortDay, skillLabels } from "./labels";
import { suggestLevels } from "./play-styles";
import type { HostOption, Locks, ReadDraft, SavedBase, SessionDraft } from "./session-draft";
import { allDaySlots, clockLabel, clockValue, durationText, localDate, minutesOf, TZ } from "./session-times";

/** What every step works with. */
export interface StepProps {
  draft: SessionDraft;
  read: ReadDraft;
  change: Dispatch<SetStateAction<SessionDraft>>;
  /** The saved session. Null for a new one. */
  base: SavedBase | null;
  locks: Locks;
  hosts: HostOption[];
  /** Set for owners and staff, who host on their own venue's courts. */
  ownVenue?: { id: string; name: string; needsApproval: boolean };
  /** A player without an organizer account: casual games, paid in cash. */
  casualOnly?: boolean;
  /** The server's message for a field. */
  error: (field: string) => string | undefined;
}

const sorted = (numbers: number[]) => [...new Set(numbers)].sort((a, b) => a - b);

export const timeText = (read: ReadDraft, draft: SessionDraft) =>
  read.validDate
    ? `${shortDay(read.startsAt)}, ${clockLabel(clockValue(draft.from))} to ${clockLabel(clockValue(draft.from + draft.length))}`
    : "Not set";

// ── 1. When ─────────────────────────────────────────────

export function WhenStep({ draft, read, change, base }: StepProps) {
  const name = useId();
  const online = useOnline();
  const today = todayIn(TZ);
  const tomorrow = shiftDate(today, 1);
  const saturday = shiftDate(today, (6 - new Date(`${today}T12:00:00+08:00`).getDay() + 7) % 7 || 7);
  // Courts were free for the old time only. A saved session keeps its courts, and says which are taken.
  const set = (patch: Partial<SessionDraft>) =>
    change((d) => ({ ...d, ...patch, ...(base ? {} : { choice: null }) }));
  // Times saved off the half hour stay on the list.
  const starts = sorted([draft.from, ...allDaySlots.slice(0, -1).map((s) => s.minutes)]);
  const lengths = sorted([
    draft.length,
    ...allDaySlots.map((s) => s.minutes).filter((m) => m >= 60 && m <= 360),
  ]);
  const noRepeat = base
    ? "To add dates to a saved session, choose Duplicate on its page."
    : online
      ? undefined
      : "Reconnect to add more dates.";

  return (
    <>
      <Choices
        legend="Day"
        name={name}
        value={draft.date}
        options={[
          { value: today, label: "Today" },
          { value: tomorrow, label: "Tomorrow" },
          ...(saturday === tomorrow ? [] : [{ value: saturday, label: "Saturday" }]),
        ]}
        onChange={(date) => set({ date })}
        className="grid-cols-3"
      />
      <Field label="Or pick a date">
        {(p) => (
          <Input
            {...p}
            type="date"
            min={today}
            value={draft.date}
            onChange={(e) => set({ date: e.target.value })}
          />
        )}
      </Field>
      <div className="grid gap-3 min-[420px]:grid-cols-2">
        <Field label="Starts">
          {(p) => (
            <Select {...p} value={draft.from} onChange={(e) => set({ from: Number(e.target.value) })}>
              {starts.map((m) => (
                <option key={m} value={m}>
                  {clockLabel(clockValue(m))}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Ends">
          {(p) => (
            <Select {...p} value={draft.length} onChange={(e) => set({ length: Number(e.target.value) })}>
              {lengths.map((m) => (
                <option key={m} value={m}>
                  {clockLabel(clockValue(draft.from + m))} ({durationText(m)})
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Repeat" hint={noRepeat}>
          {(p) => (
            <Select
              {...p}
              disabled={!!noRepeat}
              value={noRepeat ? 0 : draft.repeatEvery}
              onChange={(e) => change((d) => ({ ...d, repeatEvery: Number(e.target.value) }))}
            >
              <option value={0}>Just this once</option>
              <option value={1}>Every week</option>
              <option value={2}>Every 2 weeks</option>
            </Select>
          )}
        </Field>
        <Field
          label="How many dates"
          hint={
            noRepeat
              ? undefined
              : draft.repeatEvery === 0
                ? "Choose how often it repeats first."
                : "This date counts too. The courts are checked for each one."
          }
        >
          {(p) => (
            <Select
              {...p}
              disabled={!!noRepeat || draft.repeatEvery === 0}
              value={draft.repeatCount}
              onChange={(e) => change((d) => ({ ...d, repeatCount: Number(e.target.value) }))}
            >
              {REPEAT_COUNTS.map((n) => (
                <option key={n} value={n}>
                  {n} dates
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <p className="text-sm font-semibold">
        {timeText(read, draft)} <span className="font-normal text-line-dim">Manila time</span>
      </p>
    </>
  );
}

// ── 2. Where ────────────────────────────────────────────

export function WhereStep(props: StepProps) {
  const { draft, read, change, base, ownVenue, casualOnly, error } = props;
  const outside = read.hostType !== "venue";
  const saved = base?.session.venue;
  // A saved session stays at its venue. Only its courts change.
  const venue =
    base && saved && !saved.external ? { id: saved.id, name: saved.name, needsApproval: false } : ownVenue;
  const live = base?.session.status === "live";

  return (
    <>
      {outside && !casualOnly && (
        <div>
          <VenueModeChoice
            value={draft.placeMode}
            disabled={live}
            onChange={(placeMode) => change((d) => ({ ...d, placeMode }))}
          />
          {live && (
            <p className="mt-2 text-xs text-line-dim">Play has started, so the place can&apos;t change.</p>
          )}
        </div>
      )}
      {read.external ? (
        <EventPlaceFields
          value={draft.place}
          onChange={(place) => change((d) => ({ ...d, place }))}
          error={error}
        />
      ) : (
        <>
          {outside && !casualOnly && <OwnBookings {...props} venueId={venue?.id} />}
          <CourtFinder
            startsAt={read.startsAt}
            endsAt={read.endsAt}
            ownVenue={venue}
            sessionId={base?.session.id}
            value={draft.choice}
            onChange={(choice) => change((d) => ({ ...d, choice }))}
          />
          {!venue && (
            <p className="text-xs leading-relaxed text-line-dim">
              Prices are the venue&apos;s court rates for the whole time. You settle them with the venue;
              CourtFlex doesn&apos;t charge you.
            </p>
          )}
        </>
      )}
    </>
  );
}

/** Courts the host already booked. Choosing one also sets the day and time. */
function OwnBookings({ draft, read, change, venueId }: StepProps & { venueId?: string }) {
  const bookings = useHostCourtBookings();
  const list = bookings.data?.filter((b) => !venueId || b.venue.id === venueId);
  if (!list?.length) return null;

  const pick = (booking: HostCourtBooking) => {
    const date = localDate(booking.starts_at);
    const from = Math.ceil(minutesOf(booking.starts_at) / 30) * 30;
    const booked = Math.round((Date.parse(booking.ends_at) - Date.parse(booking.starts_at)) / 60_000);
    const length = Math.min(Math.floor(booked / 30) * 30, 360);
    const court = { id: booking.court.id, name: booking.court.name, needs_approval: false };
    change((d) => {
      // Courts booked for the same time join in. Another time or venue starts over.
      const joins = d.choice?.venueId === booking.venue.id && d.date === date && d.from === from;
      const kept = joins ? d.choice!.courts : [];
      const courts = kept.some((c) => c.id === court.id)
        ? kept.filter((c) => c.id !== court.id)
        : [...kept, court];
      return {
        ...d,
        date,
        from,
        length: joins && kept.length > 0 ? d.length : length,
        choice:
          courts.length > 0 ? { venueId: booking.venue.id, venueName: booking.venue.name, courts } : null,
      };
    });
  };

  return (
    <section aria-label="Your court bookings" data-guide="Your court bookings">
      <p className="text-sm font-semibold">Your court bookings</p>
      <p className="mt-0.5 mb-2 text-xs leading-relaxed text-line-dim">
        Choosing one also sets the day and time. You don&apos;t need a booking: you can pick a free court
        below instead.
      </p>
      <HostBookingPicker
        bookings={list}
        loading={false}
        error={bookings.error}
        onRetry={() => void bookings.refetch()}
        eventName="an open-play session"
        isPicked={(b) =>
          !!draft.choice?.courts.some((c) => c.id === b.court.id) &&
          Date.parse(b.starts_at) < Date.parse(read.endsAt) &&
          Date.parse(b.ends_at) > Date.parse(read.startsAt)
        }
        onPick={pick}
      />
    </section>
  );
}

// ── 3. Play ─────────────────────────────────────────────

export function PlayStep({ draft, read, change, base, locks }: StepProps) {
  const name = useId();
  const set = (patch: Partial<SessionDraft>) => change((d) => ({ ...d, ...patch }));
  const several = read.courts.length > 1;
  const wasSplit = !!base?.groups.length;
  const brackets = new Set(
    base?.groups.map((g) => JSON.stringify([!!g.playoff_config?.enabled, g.playoff_config?.qualify_count])),
  );
  return (
    <>
      <PlayStylePicker
        value={draft.style}
        onChange={(style) => set({ style })}
        rotatingOnly={locks.rotatingOnly}
        locked={locks.play}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Choices
          legend="Points to win"
          name={`${name}-points`}
          value={String(draft.target)}
          options={sorted([11, 15, 21, draft.target]).map((n) => ({ value: String(n), label: String(n) }))}
          onChange={(value) => set({ target: Number(value) })}
          className="grid-cols-3"
          disabled={!!locks.bracket}
          note={locks.bracket}
        />
        <Choices
          legend="Win by"
          name={`${name}-win-by`}
          value={String(draft.winBy)}
          options={sorted([1, 2, draft.winBy]).map((n) => ({
            value: String(n),
            label: n === 1 ? "1 point" : `${n} points`,
          }))}
          onChange={(value) => set({ winBy: Number(value) })}
          className="grid-cols-2"
          disabled={!!locks.bracket}
        />
      </div>

      <Toggle
        label="Split the courts by level"
        detail={
          locks.split ??
          (several || wasSplit
            ? "Each level plays on its own courts, with its own standings."
            : "Pick two or more courts in Where to give each level its own.")
        }
        checked={read.split}
        disabled={!!locks.split || (!several && !wasSplit)}
        onChange={(split) =>
          set({
            split,
            levels:
              split && Object.keys(draft.levels).length === 0 ? suggestLevels(read.courtIds) : draft.levels,
          })
        }
      />
      {read.split && (
        <CourtSplit
          courts={read.courts}
          value={draft.levels}
          onChange={(levels) => set({ levels })}
          saved={base?.groups}
          disabled={!!locks.split}
        />
      )}
      {wasSplit && !read.split && (
        <p className="text-sm text-line-dim">Everyone goes back to one line on all courts. Results stay.</p>
      )}

      <BracketPicker
        mode={read.play.play_mode}
        fixedPartners={read.play.team_mode === "fixed_partners"}
        value={draft.bracket}
        onChange={(bracket) => set({ bracket })}
        byLevel={read.split}
        canWait={base?.draft.bracket.games === null}
        locked={locks.bracket}
      />
      {read.split && brackets.size > 1 && !locks.bracket && (
        <p className="text-sm text-line-dim">
          Your levels have different brackets now. A change here goes to all of them.
        </p>
      )}
      <HowItWorks lines={read.lines} />
    </>
  );
}

// ── 4. Details ──────────────────────────────────────────

const closings = [
  { hours: 0, label: "When it starts" },
  { hours: 1, label: "1 hour before" },
  { hours: 3, label: "3 hours before" },
  { hours: 12, label: "12 hours before" },
  { hours: 24, label: "The day before" },
];

/** "30 minutes", "12 hours", "2 days". */
const holdText = (minutes: number) => {
  const [n, unit] =
    minutes < 60 ? [minutes, "minute"] : minutes < 1440 ? [minutes / 60, "hour"] : [minutes / 1440, "day"];
  return `${Math.round(n * 10) / 10} ${unit}${n === 1 ? "" : "s"}`;
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      data-guide={`${title} section`}
      className="flex flex-col gap-4 border-t border-line/10 pt-5 first:border-t-0 first:pt-0"
    >
      <h3 id={id} className="font-bold">
        {title}
      </h3>
      {children}
    </section>
  );
}

export function DetailsStep({
  draft,
  read,
  change,
  base,
  hosts,
  ownVenue,
  casualOnly,
  asks,
  cover,
  onCover,
  onCoverFile,
  coHosts,
  onCoHosts,
}: StepProps & {
  /** Who has to say yes first, if anyone. */
  asks: string | null;
  cover: string | null;
  onCover: (url: string | null) => void;
  onCoverFile: (file: File | null) => void;
  coHosts: CoHost[];
  onCoHosts: (people: CoHost[]) => void;
}) {
  const name = useId();
  const online = useOnline();
  const session = base?.session;
  const set = (patch: Partial<SessionDraft>) => change((d) => ({ ...d, ...patch }));
  const setJoin = (patch: Partial<JoinRules>) => change((d) => ({ ...d, join: { ...d.join, ...patch } }));
  // An older server doesn't say what's saved, so these stay as they are.
  const joinLocked = !!session && !session.join_rules;
  const free = Number(draft.fee) === 0 && (!read.isClub || Number(draft.memberFee) === 0);
  const anyLevel = draft.level === "all" && !read.split;
  const hours = sorted([...closings.map((c) => c.hours), ...(draft.closes === null ? [] : [draft.closes])]);
  const hostName =
    session?.organizer.name ?? hosts.find((h) => `${h.type}:${h.id}` === draft.host)?.name ?? "You";

  return (
    <>
      <Section title="About">
        {!session && hosts.length > 1 && (
          <Field label="Hosting as">
            {(p) => (
              <Select {...p} value={draft.host} onChange={(e) => set({ host: e.target.value })}>
                {hosts.map((h) => (
                  <option key={`${h.type}:${h.id}`} value={`${h.type}:${h.id}`}>
                    {h.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <Field label="Session name">
          {(p) => (
            <Input
              {...p}
              maxLength={100}
              value={read.title}
              onChange={(e) => set({ title: e.target.value })}
            />
          )}
        </Field>
        <Field label="About (optional)" hint="What to bring, or who it's for.">
          {(p) => (
            <Textarea
              {...p}
              value={draft.description}
              onChange={(e) => set({ description: e.target.value })}
              placeholder="Beginners welcome. Balls are provided."
            />
          )}
        </Field>
        <Field label="Rules (optional)" hint="House rules, or what happens when someone is late.">
          {(p) => (
            <Textarea
              {...p}
              maxLength={3000}
              value={draft.rules}
              onChange={(e) => set({ rules: e.target.value })}
              placeholder="Non-marking shoes only."
            />
          )}
        </Field>
        {online ? (
          <div data-guide="Photo (optional)">
            <ImagePicker
              label="Photo (optional)"
              hint="Wide photos look best."
              shape="wide"
              maxBytes={5_000_000}
              value={cover}
              onChange={onCover}
              onFile={onCoverFile}
            />
          </div>
        ) : (
          <p className="text-xs text-line-dim">Add a photo once you&apos;re back online.</p>
        )}
        <div data-guide="Co-hosts">
          {session ? (
            <CoHostsPanel session={session} />
          ) : (
            <CoHostPicker
              people={coHosts}
              onAdd={(person) => onCoHosts([...coHosts, person])}
              onRemove={(person) => onCoHosts(coHosts.filter((p) => p.id !== person.id))}
            />
          )}
        </div>
      </Section>

      <Section title="Players">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Spots"
            hint={
              session
                ? `${session.registered_count} registered so far.`
                : "About 6 per court keeps waits short."
            }
          >
            {(p) => (
              <Input
                {...p}
                type="number"
                inputMode="numeric"
                min={4}
                max={200}
                value={read.capacity}
                onChange={(e) => set({ capacity: e.target.value })}
              />
            )}
          </Field>
          <Field label="Fewest players (optional)" hint="Shown to players. Nothing is cancelled by itself.">
            {(p) => (
              <Input
                {...p}
                type="number"
                inputMode="numeric"
                min={2}
                max={200}
                placeholder="No minimum"
                value={draft.minPlayers}
                onChange={(e) => set({ minPlayers: e.target.value })}
              />
            )}
          </Field>
          <Field label="Skill level">
            {(p) => (
              <Select
                {...p}
                value={draft.level}
                onChange={(e) => set({ level: e.target.value as SkillLevel })}
              >
                {Object.entries(skillLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Sign-ups close">
            {(p) => (
              <Select
                {...p}
                value={draft.closes ?? 1}
                onChange={(e) => set({ closes: Number(e.target.value) })}
              >
                {hours.map((h) => (
                  <option key={h} value={h}>
                    {closings.find((c) => c.hours === h)?.label ?? `${holdText(h * 60)} before`}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <Toggle
          label="Only players at this level"
          detail={
            anyLevel
              ? "Choose a skill level above, or split the courts by level, to use this."
              : "Players whose level doesn't fit can't join."
          }
          checked={draft.join.levels_only}
          disabled={joinLocked || (anyLevel && !draft.join.levels_only)}
          onChange={(levels_only) => setJoin({ levels_only })}
        />
        <Choices
          legend="Who gets a spot"
          name={`${name}-approval`}
          value={draft.join.approval}
          className="sm:grid-cols-2"
          disabled={joinLocked}
          options={[
            {
              value: "automatic",
              label: "First come, first served",
              detail: "Players get a spot when they join.",
            },
            { value: "manual", label: "You approve", detail: "You say yes or no to each player." },
          ]}
          onChange={(approval) => setJoin({ approval })}
        />
        <Choices
          legend="When a spot opens up"
          name={`${name}-waitlist`}
          value={draft.join.waitlist}
          className="sm:grid-cols-3"
          disabled={joinLocked}
          options={[
            {
              value: "automatic",
              label: "Move the next player in",
              detail: "They're told they have the spot.",
            },
            { value: "offer", label: "Offer it first", detail: "The next player has to say yes in time." },
            { value: "manual", label: "You choose", detail: "Nothing happens until you pick someone." },
          ]}
          onChange={(waitlist) => setJoin({ waitlist })}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="Hold an offered spot for"
            hint={
              draft.join.waitlist === "automatic"
                ? "Only when a spot is offered first."
                : "Then it goes to the next player."
            }
          >
            {(p) => (
              <Select
                {...p}
                disabled={joinLocked || draft.join.waitlist === "automatic"}
                value={draft.join.offer_minutes}
                onChange={(e) => setJoin({ offer_minutes: Number(e.target.value) })}
              >
                {sorted([15, 30, 60, 180, 720, 1440, draft.join.offer_minutes]).map((m) => (
                  <option key={m} value={m}>
                    {holdText(m)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Guests each player can bring" hint="Each guest takes a spot.">
            {(p) => (
              <Select
                {...p}
                disabled={joinLocked}
                value={draft.join.guests_per_player}
                onChange={(e) => setJoin({ guests_per_player: Number(e.target.value) })}
              >
                {sorted([0, 1, 2, 3, 4, draft.join.guests_per_player]).map((n) => (
                  <option key={n} value={n}>
                    {n === 0 ? "None" : n === 1 ? "1 guest" : `Up to ${n} guests`}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <EventAccessField
          value={draft.access}
          onChange={(access) => set({ access })}
          disabled={!!session && !session.access}
        />
        {draft.access === "private" && (
          <p className="text-xs text-line-dim">Invite players from Share on the session&apos;s page.</p>
        )}
        {read.isClub && (
          <Toggle
            label="Members only"
            detail="Only active members of the club can join."
            checked={draft.membersOnly}
            onChange={(membersOnly) => set({ membersOnly })}
          />
        )}
      </Section>

      <Section title="Fee">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={read.isClub ? "Guests pay" : "Fee per player"}
            hint={casualOnly ? "0 is free. You collect any fee in cash when you play." : "0 is free."}
          >
            {(p) => <Money {...p} value={draft.fee} onChange={(fee) => set({ fee })} />}
          </Field>
          {read.isClub && (
            <Field label="Members pay" hint="The same as guests, or less.">
              {(p) => <Money {...p} value={draft.memberFee} onChange={(memberFee) => set({ memberFee })} />}
            </Field>
          )}
          <Field
            label="Time to pay"
            hint={
              free
                ? "Only when there's a fee."
                : draft.join.payment_hours === null
                  ? "Players keep their spot until you collect."
                  : "An unpaid spot goes to the next player, also when they planned to pay cash."
            }
          >
            {(p) => (
              <Select
                {...p}
                disabled={joinLocked || free}
                value={draft.join.payment_hours ?? ""}
                onChange={(e) => setJoin({ payment_hours: e.target.value ? Number(e.target.value) : null })}
              >
                <option value="">No limit</option>
                {sorted([
                  2,
                  6,
                  12,
                  24,
                  48,
                  72,
                  ...(draft.join.payment_hours ? [draft.join.payment_hours] : []),
                ]).map((h) => (
                  <option key={h} value={h}>
                    {holdText(h * 60)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        </div>
        <p className="text-xs leading-relaxed text-line-dim">
          {read.hostType === "venue"
            ? "Players pay with the venue's own payment methods. CourtFlex doesn't hold the money."
            : casualOnly
              ? "Record each cash payment on the session's page."
              : "Players pay you with the methods on your Payments page, or in cash. CourtFlex doesn't hold the money."}
        </p>
        <Field label="Refund policy (optional)" hint="What happens when a player cancels or you call it off.">
          {(p) => (
            <Textarea
              {...p}
              maxLength={1000}
              value={draft.refunds}
              onChange={(e) => set({ refunds: e.target.value })}
              placeholder="Full refund up to a day before."
            />
          )}
        </Field>
      </Section>

      {!casualOnly && (
        <Section title="Rankings">
          <Toggle
            label="Counts toward rankings"
            detail="Results move players' ratings. This can't change after the first result."
            checked={draft.ranked}
            onChange={(ranked) => set({ ranked })}
          />
          {session?.dupr?.available && (
            <Toggle
              label="Send results to DUPR"
              detail={
                draft.ranked
                  ? "Only matches where every player has a DUPR ID are sent."
                  : "Only when results count toward rankings."
              }
              checked={draft.ranked && draft.dupr}
              disabled={!draft.ranked}
              onChange={(dupr) => set({ dupr })}
            />
          )}
        </Section>
      )}

      <Section title="Check it over">
        <dl className="flex flex-col gap-1.5 rounded-2xl border border-line/10 bg-court-deep/20 p-4 text-sm">
          {[
            ["Host", hostName],
            [
              "When",
              `${timeText(read, draft)}${!session && online && draft.repeatEvery > 0 ? `, ${draft.repeatCount} dates` : ""}`,
            ],
            [
              "Where",
              `${read.external ? draft.place.name.trim() || "Not set" : (draft.choice?.venueName ?? "Not set")}${
                read.courts.length ? `: ${read.courts.map((c) => c.name).join(", ")}` : ""
              }`,
            ],
            ["Play", read.lines.join(" ")],
            ["Players", `Up to ${read.capacity}, ${skillLabels[draft.level].toLowerCase()}`],
            [
              "Fee",
              read.isClub && Number(draft.memberFee) !== Number(draft.fee)
                ? `${pesos(draft.fee.trim() || "0")}, members ${pesos(draft.memberFee.trim() || "0")}`
                : pesos(draft.fee.trim() || "0"),
            ],
          ].map(([label, value]) => (
            <div key={label} className="grid grid-cols-[4rem_minmax(0,1fr)] gap-3">
              <dt className="text-line-dim">{label}</dt>
              <dd className="font-medium break-words">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm leading-relaxed text-line-dim">
          {asks ??
            (session
              ? "Players see your changes as soon as you save."
              : read.external
                ? "Players can join as soon as you publish. Make sure the courts are yours for that time."
                : ownVenue
                  ? "Players can join as soon as you publish, and the courts are held."
                  : "Players can join as soon as you publish.")}
        </p>
      </Section>
    </>
  );
}
