import { useState } from "react";
import { LocateFixed, MapPin, Search } from "lucide-react";
import type { OpenCourt } from "@courtflex/api";
import { useCourtOptions, useOpenCourtSearch } from "@courtflex/api";
import { Button, cn, EmptyState, ErrorState, Input, Skeleton, useOnline } from "@courtflex/ui";
import { distanceAway, useDebouncedValue, useNearMe } from "./events/EventFilterPanel";
import { pesos } from "./labels";

/** The courts picked for a session, all at one venue. */
export interface CourtChoice {
  venueId: string;
  venueName: string;
  courts: Array<Pick<OpenCourt, "id" | "name" | "needs_approval">>;
}

const NEARBY_KM = 25;

/** Courts free for a whole time range: the venue's own, or a search over every venue. */
export function CourtFinder({
  startsAt,
  endsAt,
  ownVenue,
  sessionId,
  value,
  onChange,
}: {
  startsAt: string;
  endsAt: string;
  /** One venue only: where owners and staff work, or where a saved session is. */
  ownVenue?: { id: string; name: string; needsApproval: boolean };
  /** A saved session, whose own courts count as free. */
  sessionId?: string;
  value: CourtChoice | null;
  onChange: (choice: CourtChoice | null) => void;
}) {
  const pick = (venue: { id: string; name: string }, court: CourtChoice["courts"][number]) => {
    // A session is played at one venue, so a court somewhere else starts over.
    const kept = value?.venueId === venue.id ? value.courts : [];
    const courts = kept.some((c) => c.id === court.id)
      ? kept.filter((c) => c.id !== court.id)
      : [...kept, { id: court.id, name: court.name, needs_approval: court.needs_approval }];
    onChange(courts.length > 0 ? { venueId: venue.id, venueName: venue.name, courts } : null);
  };
  const props = { startsAt, endsAt, value, pick };
  return ownVenue ? (
    <OwnCourts venue={ownVenue} sessionId={sessionId} {...props} />
  ) : (
    <CourtSearch {...props} />
  );
}

interface FinderProps {
  startsAt: string;
  endsAt: string;
  value: CourtChoice | null;
  pick: (venue: { id: string; name: string }, court: CourtChoice["courts"][number]) => void;
}

function OwnCourts({
  venue,
  sessionId,
  startsAt,
  endsAt,
  value,
  pick,
}: FinderProps & { venue: { id: string; name: string; needsApproval: boolean }; sessionId?: string }) {
  const options = useCourtOptions(venue.id, startsAt, endsAt, sessionId);
  if (options.isPending) return <Skeleton className="h-32" />;
  if (options.error)
    return <ErrorState message={options.error.message} onRetry={() => void options.refetch()} />;
  const isPicked = (id: string) => !!value?.courts.some((c) => c.id === id);
  // A picked court that's taken at a new time stays on the list, so it can be taken out.
  const shown = options.data.filter((c) => c.available || isPicked(c.id));
  const taken = options.data.filter((c) => !shown.includes(c));

  return (
    <div data-guide="courts" className="flex flex-col gap-3">
      {shown.length === 0 ? (
        <EmptyState title="No courts are free at that time" body="Go back and choose another time." />
      ) : (
        <fieldset>
          <legend className="text-sm font-semibold">Free courts</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {shown.map((court) => (
              <CourtTile
                key={court.id}
                name={court.name}
                detail={
                  court.available
                    ? court.indoor_outdoor === "indoor"
                      ? "Indoor"
                      : "Outdoor"
                    : `Not free then. ${court.reason ?? "Taken."}`
                }
                checked={isPicked(court.id)}
                onChange={() =>
                  pick(venue, { id: court.id, name: court.name, needs_approval: venue.needsApproval })
                }
              />
            ))}
          </div>
        </fieldset>
      )}
      {taken.length > 0 && (
        <div className="text-sm text-line-dim">
          <p className="font-medium">Not available then</p>
          <ul className="mt-1 flex flex-col gap-1">
            {taken.map((court) => (
              <li key={court.id}>
                {court.name}: {court.reason ?? "Taken."}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function CourtSearch({ startsAt, endsAt, value, pick }: FinderProps) {
  const online = useOnline();
  const [text, setText] = useState("");
  const [nearOn, setNearOn] = useState(false);
  const nearMe = useNearMe(nearOn ? NEARBY_KM : 0);
  const search = useDebouncedValue(text);
  const found = useOpenCourtSearch({ startsAt, endsAt, text: search, near: nearMe.near });
  const venues = found.data?.pages.flatMap((p) => p.venues) ?? [];
  const locating = nearOn && nearMe.status === "asking";

  return (
    <div data-guide="courts" className="flex flex-col gap-3">
      <div className="flex min-w-0 gap-2">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
            aria-hidden
          />
          <Input
            type="search"
            aria-label="Search by venue or city"
            placeholder="Venue or city"
            maxLength={80}
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="h-11 pl-10"
          />
        </div>
        <Button
          className="h-11 shrink-0"
          variant={nearOn && nearMe.near ? "primary" : "secondary"}
          aria-pressed={nearOn && !!nearMe.near}
          loading={locating}
          onClick={() => {
            if (nearOn && nearMe.near) return setNearOn(false);
            setNearOn(true);
            nearMe.locate();
          }}
        >
          {!locating && <LocateFixed className="size-4" aria-hidden />}
          Near me
        </Button>
      </div>
      {nearOn && nearMe.message && (
        <p role="alert" className="text-sm text-signal-red">
          {nearMe.message}
        </p>
      )}

      {!online && !found.data ? (
        <EmptyState title="You're offline" body="Reconnect to search for free courts." />
      ) : found.isPending ? (
        <Skeleton className="h-40" />
      ) : found.error ? (
        <ErrorState message={found.error.message} onRetry={() => void found.refetch()} />
      ) : venues.length === 0 ? (
        <EmptyState
          title="No free courts found"
          body={
            nearMe.near
              ? `Nothing is free within ${NEARBY_KM} km at that time. Turn off Near me, or go back and choose another time.`
              : "Try another venue or city, or go back and choose another time."
          }
        />
      ) : (
        <ul className="flex flex-col gap-3" aria-label="Venues with free courts">
          {venues.map((venue) => (
            <li
              key={venue.id}
              className={cn(
                "rounded-2xl border p-3.5",
                value?.venueId === venue.id ? "border-ball/45" : "border-line/12",
              )}
            >
              <fieldset className="min-w-0">
                <legend className="sr-only">{venue.name}</legend>
                <p className="text-sm font-bold break-words" aria-hidden>
                  {venue.name}
                </p>
                <p className="mt-0.5 flex items-start gap-1 text-xs text-line-dim">
                  <MapPin className="mt-0.5 size-3 shrink-0" aria-hidden />
                  <span className="min-w-0 break-words">
                    {[venue.address, venue.city].filter(Boolean).join(", ") || "Address not listed"}
                    {venue.distance_km !== null && ` · ${distanceAway(venue.distance_km)}`}
                  </span>
                </p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {venue.courts.map((court) => (
                    <CourtTile
                      key={court.id}
                      name={court.name}
                      detail={`${court.indoor_outdoor === "indoor" ? "Indoor" : "Outdoor"} · ${
                        court.booked ? "You booked it" : pesos(court.price)
                      }`}
                      checked={value?.venueId === venue.id && value.courts.some((c) => c.id === court.id)}
                      onChange={() => pick(venue, court)}
                    />
                  ))}
                </div>
              </fieldset>
            </li>
          ))}
        </ul>
      )}
      {found.hasNextPage && (
        <Button loading={found.isFetchingNextPage} onClick={() => void found.fetchNextPage()}>
          Show more venues
        </Button>
      )}
    </div>
  );
}

function CourtTile({
  name,
  detail,
  checked,
  onChange,
}: {
  name: string;
  detail: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label
      className={cn(
        "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ball",
        checked ? "border-ball/55 bg-ball/8" : "border-line/12 bg-court-deep/20 hover:border-line/28",
      )}
    >
      <input type="checkbox" checked={checked} onChange={onChange} className="size-4 shrink-0 accent-ball" />
      <span className="min-w-0">
        <span className="block text-sm font-semibold break-words">{name}</span>
        <span className="block text-xs text-line-dim">{detail}</span>
      </span>
    </label>
  );
}
