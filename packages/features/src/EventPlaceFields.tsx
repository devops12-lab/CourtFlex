import { Building2, MapPinned, Plus, X } from "lucide-react";
import type { ExternalCourtInput, ExternalVenueInput, OpenPlaySession, VenueMode } from "@courtflex/api";
import { Button, cn, Field, Input, Textarea } from "@courtflex/ui";

export const MAX_EVENT_COURTS = 20;

/** What the host typed for a place that isn't on CourtFlex. */
export interface EventPlaceDraft {
  name: string;
  address: string;
  barangay: string;
  city: string;
  province: string;
  map_url: string;
  latitude: string;
  longitude: string;
  instructions: string;
  /** `key` keeps a row in place while it's edited; `id` is set once the court is saved. */
  courts: Array<{ key: string; id?: string; name: string }>;
}

let courtKey = 0;
const newCourt = (name: string, id?: string) => ({ key: `court-${++courtKey}`, name, ...(id ? { id } : {}) });

export function eventPlaceDraft(existing?: {
  venue: Partial<OpenPlaySession["venue"]>;
  courts: Array<{ id: string; name: string }>;
}): EventPlaceDraft {
  const venue = existing?.venue.external ? existing.venue : {};
  return {
    name: venue.name ?? "",
    address: venue.address ?? "",
    barangay: venue.barangay ?? "",
    city: venue.city ?? "",
    province: venue.province ?? "",
    // A link built from the pin isn't something the host typed.
    map_url: venue.latitude == null ? (venue.map_url ?? "") : "",
    latitude: venue.latitude == null ? "" : String(venue.latitude),
    longitude: venue.longitude == null ? "" : String(venue.longitude),
    instructions: venue.instructions ?? "",
    courts: existing?.venue.external
      ? existing.courts.map((c) => newCourt(c.name, c.id))
      : [newCourt("Court 1")],
  };
}

export function eventPlaceInput(draft: EventPlaceDraft): {
  venue_mode: "external";
  external_venue: ExternalVenueInput;
  external_courts: ExternalCourtInput[];
} {
  const text = (value: string) => value.trim() || null;
  return {
    venue_mode: "external",
    external_venue: {
      name: draft.name.trim(),
      address: draft.address.trim(),
      barangay: text(draft.barangay),
      city: draft.city.trim(),
      province: text(draft.province),
      map_url: text(draft.map_url),
      latitude: text(draft.latitude) === null ? null : Number(draft.latitude),
      longitude: text(draft.longitude) === null ? null : Number(draft.longitude),
      instructions: text(draft.instructions),
    },
    external_courts: draft.courts.map((c) => ({
      ...(c.id ? { id: Number(c.id) } : {}),
      name: c.name.trim(),
    })),
  };
}

/** What the address still needs, or null when it's ready. */
export function eventAddressMissing(draft: EventPlaceDraft): string | null {
  if (draft.name.trim().length < 2) return "Enter the venue name.";
  if (draft.address.trim().length < 5) return "Enter the complete address.";
  if (!draft.city.trim()) return "Enter the city or municipality.";
  if (!!draft.latitude.trim() !== !!draft.longitude.trim())
    return "Enter both latitude and longitude, or leave both empty.";
  return null;
}

/** What the list of courts still needs, or null when it's ready. */
export function eventCourtsMissing(draft: EventPlaceDraft): string | null {
  const names = draft.courts.map((c) => c.name.trim().toLowerCase());
  if (names.length === 0 || names.some((n) => !n)) return "Name every court.";
  if (new Set(names).size !== names.length) return "Give each court a different name.";
  return null;
}

/** What still has to be filled in, or null when the place is ready to save. */
export const eventPlaceMissing = (draft: EventPlaceDraft): string | null =>
  eventAddressMissing(draft) ?? eventCourtsMissing(draft);

/** Where the event is played: a CourtFlex venue, or anywhere else. */
export function VenueModeChoice({
  value,
  onChange,
  disabled,
}: {
  value: VenueMode;
  onChange: (mode: VenueMode) => void;
  disabled?: boolean;
}) {
  const choices = [
    {
      value: "registered" as const,
      icon: Building2,
      label: "A CourtFlex venue",
      hint: "Use courts you booked, or ask the venue for them.",
    },
    {
      value: "external" as const,
      icon: MapPinned,
      label: "Somewhere else",
      hint: "Any gym, court or subdivision. You add the address and courts.",
    },
  ];
  return (
    <fieldset data-guide="Where is it?" className="min-w-0" disabled={disabled}>
      <legend className="mb-2 text-sm font-medium">Where is it?</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {choices.map(({ value: mode, icon: Icon, label, hint }) => {
          const on = value === mode;
          return (
            <label
              key={mode}
              className={cn(
                "flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors focus-within:ring-2 focus-within:ring-ball/40",
                on ? "border-ball bg-ball/8" : "border-line/15 hover:border-line/30",
                disabled && "cursor-not-allowed opacity-70",
              )}
            >
              <input
                type="radio"
                name="venue-mode"
                className="sr-only"
                checked={on}
                onChange={() => onChange(mode)}
              />
              <Icon
                className={cn("mt-0.5 size-4 shrink-0", on ? "text-accent" : "text-line-dim")}
                aria-hidden
              />
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{label}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-line-dim">{hint}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** The address of a place that isn't on CourtFlex, and the courts to use there. */
export function EventPlaceFields({
  value,
  onChange,
  error,
  courts = true,
}: {
  value: EventPlaceDraft;
  onChange: (next: EventPlaceDraft) => void;
  /** False when the courts are asked for somewhere else. */
  courts?: boolean;
  /** The server's message for a field, such as `external_venue.address`. */
  error: (field: string) => string | undefined;
}) {
  const set = (patch: Partial<EventPlaceDraft>) => onChange({ ...value, ...patch });
  const text = (key: Exclude<keyof EventPlaceDraft, "courts">) => ({
    value: value[key],
    onChange: (e: { target: { value: string } }) => set({ [key]: e.target.value }),
  });

  return (
    <div className="flex flex-col gap-4">
      <Field label="Venue name" error={error("external_venue.name")}>
        {(p) => <Input {...p} maxLength={120} placeholder="San Roque Covered Court" {...text("name")} />}
      </Field>
      <Field label="Complete address" error={error("external_venue.address")}>
        {(p) => (
          <Input
            {...p}
            maxLength={255}
            placeholder="12 Mabini Street"
            autoComplete="off"
            {...text("address")}
          />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Barangay (optional)" error={error("external_venue.barangay")}>
          {(p) => <Input {...p} maxLength={120} {...text("barangay")} />}
        </Field>
        <Field label="City or municipality" error={error("external_venue.city")}>
          {(p) => <Input {...p} maxLength={120} {...text("city")} />}
        </Field>
        <Field label="Province (optional)" error={error("external_venue.province")}>
          {(p) => <Input {...p} maxLength={120} {...text("province")} />}
        </Field>
      </div>
      <Field
        label="Map link (optional)"
        hint="Paste a Google Maps link so players can find it."
        error={error("external_venue.map_url")}
      >
        {(p) => (
          <Input
            {...p}
            type="url"
            inputMode="url"
            maxLength={500}
            placeholder="https://"
            {...text("map_url")}
          />
        )}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Latitude (optional)" error={error("external_venue.latitude")}>
          {(p) => <Input {...p} inputMode="decimal" placeholder="14.6300" {...text("latitude")} />}
        </Field>
        <Field label="Longitude (optional)" error={error("external_venue.longitude")}>
          {(p) => <Input {...p} inputMode="decimal" placeholder="121.0900" {...text("longitude")} />}
        </Field>
      </div>
      <Field
        label="Directions for players (optional)"
        hint="Which gate, where to park, who to ask for."
        error={error("external_venue.instructions")}
      >
        {(p) => <Textarea {...p} rows={2} maxLength={1000} {...text("instructions")} />}
      </Field>

      {courts && <EventCourtFields value={value} onChange={onChange} error={error} />}

      <p className="rounded-xl border border-signal-amber/35 bg-signal-amber/8 p-3 text-xs leading-relaxed">
        CourtFlex doesn't book or check this place. Get the owner's permission and reserve the courts
        yourself.
      </p>
    </div>
  );
}

/** The courts an event uses at a place that isn't on CourtFlex. */
export function EventCourtFields({
  value,
  onChange,
  error,
}: {
  value: EventPlaceDraft;
  onChange: (next: EventPlaceDraft) => void;
  error: (field: string) => string | undefined;
}) {
  const set = (patch: Partial<EventPlaceDraft>) => onChange({ ...value, ...patch });

  return (
    <fieldset data-guide="Courts" className="min-w-0">
      <legend className="text-sm font-medium">Courts</legend>
      <p className="mt-0.5 mb-2 text-xs text-line-dim">Name them the way players will know them.</p>
      <ul className="flex flex-col gap-2">
        {value.courts.map((court, i) => {
          const message = error(`external_courts.${i}.name`);
          return (
            <li key={court.key}>
              <div className="flex items-center gap-2">
                <Input
                  aria-label={`Court ${i + 1} name`}
                  aria-invalid={!!message}
                  maxLength={60}
                  value={court.name}
                  onChange={(e) =>
                    set({
                      courts: value.courts.map((c) =>
                        c.key === court.key ? { ...c, name: e.target.value } : c,
                      ),
                    })
                  }
                />
                <Button
                  type="button"
                  variant="ghost"
                  aria-label={`Remove ${court.name.trim() || `court ${i + 1}`}`}
                  disabled={value.courts.length === 1}
                  onClick={() => set({ courts: value.courts.filter((c) => c.key !== court.key) })}
                >
                  <X className="size-4" aria-hidden />
                </Button>
              </div>
              {message && <p className="mt-1 text-sm text-signal-red">{message}</p>}
            </li>
          );
        })}
      </ul>
      {error("external_courts") && <p className="mt-2 text-sm text-signal-red">{error("external_courts")}</p>}
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="mt-2"
        disabled={value.courts.length >= MAX_EVENT_COURTS}
        onClick={() => {
          const taken = new Set(value.courts.map((c) => c.name.trim().toLowerCase()));
          let n = value.courts.length + 1;
          while (taken.has(`court ${n}`)) n += 1;
          set({ courts: [...value.courts, newCourt(`Court ${n}`)] });
        }}
      >
        <Plus className="size-4" aria-hidden />
        Add court
      </Button>
    </fieldset>
  );
}
