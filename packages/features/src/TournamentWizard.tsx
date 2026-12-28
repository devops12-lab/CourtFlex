import { useEffect, useId, useRef, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  Check,
  ClipboardCheck,
  LayoutGrid,
  MapPin,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Users,
  Wallet,
} from "lucide-react";
import type {
  CourtRule,
  EventVisibility,
  HostCourtBooking,
  TournamentDetail,
  TournamentFormat,
  TournamentHostOption,
  TournamentInput,
  VenueMode,
} from "@courtflex/api";
import {
  ApiError,
  bookingsCoverCourt,
  divisionRules,
  drawMatches,
  formatDateShort,
  formatHasPools,
  formatTime,
  tournamentFormatLabels,
  useClubDirectory,
  useCourtOptions,
  useCreateTournament,
  useHostCourtBookings,
} from "@courtflex/api";
import { Button, cn, Field, Input, SearchSelect, Segmented, Select, Skeleton, Textarea } from "@courtflex/ui";
import {
  CourtRuleFields,
  courtRuleSummary,
  currentCourtRules,
  type CourtRuleContext,
} from "./CourtRuleFields";
import {
  EventCourtFields,
  EventPlaceFields,
  eventAddressMissing,
  eventCourtsMissing,
  eventPlaceDraft,
  eventPlaceInput,
  VenueModeChoice,
} from "./EventPlaceFields";
import { HostBookingPicker } from "./HostBookingPicker";
import { EventAccessField, eventAccessLabel } from "./events/EventAccessField";
import {
  Choices,
  Money,
  PreviewRow,
  ReviewBlock,
  StepBar,
  StepPanel,
  type ReviewRow,
} from "./SessionFormParts";
import {
  capacityProblem,
  DivisionListFields,
  divisionDraft,
  divisionInput,
  divisionsProblem,
  feeProblem,
  firstDivisionProblem,
  FormatFields,
  gameDraft,
  GameFields,
  gameInput,
  gameProblem,
  gameSummary,
  poolsProblem,
  type DivisionDraft,
} from "./TournamentDivisionFields";
import { pesos } from "./labels";
import { fromLocal, localIn, toLocalInput, zoneLabel } from "./wall-time";

const STEPS = [
  "Event",
  "Schedule and venue",
  "Courts",
  "Players and divisions",
  "Format",
  "Scoring",
  "Payments",
  "Review",
];

/** The step a field the server refused is on. */
function stepOf(field: string): number {
  if (field.startsWith("divisions.")) {
    const part = field.split(".")[2];
    if (part === "format" || part === "pools") return 4;
    if (part === "game") return 5;
    return part === "entry_fee" ? 6 : 3;
  }
  if (field.startsWith("court_rules") || field === "format" || field === "pools") return 4;
  if (field.startsWith("external_courts") || field.startsWith("court_ids")) return 2;
  if (field === "capacity" || field === "match_type" || field === "divisions") return 3;
  if (field.startsWith("game")) return 5;
  if (field === "entry_fee") return 6;
  return field.startsWith("host") || field === "name" || field === "description" || field === "visibility"
    ? 0
    : 1;
}

/**
 * Creates a tournament in eight steps, for the player, organizer and venue
 * pages. A court booking is never needed first.
 */
export function TournamentWizard({
  hosts,
  timeZone,
  venueCity: fixedCity,
  onCreated,
  onCancel,
}: {
  /** Who the signed-in person can run it for. At least one. */
  hosts: TournamentHostOption[];
  timeZone: string;
  /** The venue's city, when the only host is a venue. */
  venueCity?: string;
  onCreated: (t: TournamentDetail) => void;
  onCancel: () => void;
}) {
  const formId = useId();
  const topRef = useRef<HTMLDivElement>(null);
  const [openedAt] = useState(() => Date.now());
  const create = useCreateTournament();
  const [hostKey, setHostKey] = useState("");
  const host = hosts.find((h) => `${h.type}:${h.id}` === hostKey) ?? hosts[0]!;
  const [venueChoice, setVenueChoice] = useState<string | null>(null);
  const venueId = host.type === "venue" ? host.id : (venueChoice ?? host.venue_id ?? "");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [access, setAccess] = useState<EventVisibility>("public");
  const [startsAt, setStartsAt] = useState(() => localIn(7, 8, timeZone));
  const [endsAt, setEndsAt] = useState(() => localIn(7, 16, timeZone));
  const [closesAt, setClosesAt] = useState(() => localIn(5, 20, timeZone));
  const [placeMode, setPlaceMode] = useState<VenueMode>("registered");
  const [place, setPlace] = useState(() => eventPlaceDraft());
  const [courtIds, setCourtIds] = useState<string[]>([]);
  const [matchType, setMatchType] = useState<"singles" | "doubles">("doubles");
  const [capacity, setCapacity] = useState("8");
  const [format, setFormat] = useState<TournamentFormat>("single_elimination");
  const [pools, setPools] = useState("2");
  const [reset, setReset] = useState(true);
  const [game, setGame] = useState(() => gameDraft());
  const [fee, setFee] = useState("0");
  const [split, setSplit] = useState(false);
  const [divisions, setDivisions] = useState<DivisionDraft[]>([]);
  const [rules, setRules] = useState<CourtRule[]>([]);

  const directory = useClubDirectory({ type: "venue" });
  const startIso = fromLocal(startsAt, timeZone);
  const endIso = fromLocal(endsAt, timeZone);
  const closeIso = fromLocal(closesAt, timeZone);
  // Clubs and organizers use courts they booked, ask the venue, or play somewhere
  // else. A venue uses its own.
  const outsideHost = host.type !== "venue";
  const external = outsideHost && placeMode === "external";
  const hostBookings = useHostCourtBookings(outsideHost && !external);
  const isBooked = (courtId: string) =>
    !outsideHost ||
    !hostBookings.data ||
    (!!startIso && !!endIso && bookingsCoverCourt(hostBookings.data, courtId, startIso, endIso));
  const options = useCourtOptions(
    (!external && venueId) || undefined,
    startIso || undefined,
    endIso || undefined,
  );
  const asksVenue = outsideHost && !external && courtIds.some((id) => !isBooked(id));

  const error = create.error;
  const err = (field: string) => (error instanceof ApiError ? error.field(field) : undefined);

  const venue = directory.data?.find((v) => v.id === venueId);
  const venueName = external
    ? place.name.trim() || "Your venue"
    : host.type === "venue"
      ? host.name
      : (venue?.name ?? "No venue yet");
  const venueCity = external ? place.city.trim() : (venue?.city ?? fixedCity);

  const pickBooking = (b: HostCourtBooking) => {
    const start = toLocalInput(b.starts_at, timeZone);
    const sameTime = venueId === b.venue.id && startsAt === start;
    setVenueChoice(b.venue.id);
    setStartsAt(start);
    if (!sameTime) setEndsAt(toLocalInput(b.ends_at, timeZone));
    const lastEntry = toLocalInput(new Date(Date.parse(b.starts_at) - 3_600_000).toISOString(), timeZone);
    if (closesAt > lastEntry) setClosesAt(lastEntry);
    setCourtIds((ids) =>
      !sameTime
        ? [b.court.id]
        : ids.includes(b.court.id)
          ? ids.filter((id) => id !== b.court.id)
          : [...ids, b.court.id],
    );
  };

  // Courts in the order they're sent: rules name them by position.
  const courts = external
    ? place.courts.map((c, i) => ({ id: c.key, name: c.name.trim() || `Court ${i + 1}` }))
    : courtIds.map((id) => ({ id, name: options.data?.find((c) => c.id === id)?.name ?? "Court" }));
  const context: CourtRuleContext = {
    courts,
    divisions: split
      ? divisions.map((d, i) => ({
          id: d.key,
          name: d.name.trim() || `Division ${i + 1}`,
          gender_rule: d.gender_rule,
          levels: d.levels.length > 0 ? d.levels : null,
        }))
      : [],
    formats: split ? divisions.map((d) => d.format) : [format],
  };
  const activeRules = currentCourtRules(rules, context);
  const draws = split ? divisions : [{ format, pools, capacity }];
  const matchCount = draws.reduce(
    (sum, d) => sum + drawMatches(d.format, Number(d.capacity) || 0, Number(d.pools)),
    0,
  );

  /** What each step still needs, in the order of the steps. */
  const problems: Array<string | null> = [
    name.trim().length < 3 ? "Give your tournament a name." : null,
    (external ? eventAddressMissing(place) : !venueId ? "Choose a venue." : null) ??
      (!startIso || !endIso || !closeIso
        ? "Choose when it starts, ends and stops taking entries."
        : Date.parse(startIso) <= openedAt
          ? "Choose a start time that hasn't passed."
          : Date.parse(endIso) <= Date.parse(startIso)
            ? "Choose an end time after the start."
            : Date.parse(closeIso) > Date.parse(startIso)
              ? "Registration has to close before the tournament starts."
              : null),
    external
      ? eventCourtsMissing(place)
      : courtIds.length > 0
        ? null
        : venueId
          ? "Choose at least one court."
          : "Choose a venue first, then its courts.",
    split ? divisionsProblem(divisions) : capacityProblem(capacity),
    split
      ? firstDivisionProblem(divisions, (d) => poolsProblem(d.format, d.pools, d.capacity))
      : poolsProblem(format, pools, capacity),
    gameProblem(game) ??
      (split ? firstDivisionProblem(divisions, (d) => (d.game ? gameProblem(d.game) : null)) : null),
    split ? firstDivisionProblem(divisions, (d) => feeProblem(d.fee)) : feeProblem(fee),
    null,
  ];
  const missing = problems.find((p) => p !== null) ?? null;

  const [step, setStep] = useState(0);
  const [furthest, setFurthest] = useState(0);
  // The step whose problem has been shown, after trying to go past it.
  const [stopped, setStopped] = useState<number | null>(null);
  const last = step === STEPS.length - 1;
  const goTo = (next: number) => {
    setStep(next);
    setFurthest((f) => Math.max(f, next));
    setStopped(null);
  };
  const opened = useRef(step);
  useEffect(() => {
    if (opened.current === step) return;
    opened.current = step;
    document.getElementById(`${formId}-step`)?.focus({ preventScroll: true });
    topRef.current?.scrollIntoView({ block: "start" });
  }, [step, formId]);

  // A field the server refused opens the step it's on.
  const [shownError, setShownError] = useState<Error | null>(null);
  if (error !== shownError) {
    setShownError(error);
    if (error instanceof ApiError) {
      const refused = Object.keys(error.errors).map(stepOf);
      if (refused.length > 0) setStep(Math.min(...refused));
    }
  }
  const refusal =
    error instanceof ApiError
      ? (Object.entries(error.errors).find(([f]) => stepOf(f) === step)?.[1][0] ?? null)
      : null;
  const generalError = error && !(error instanceof ApiError && error.status === 422) ? error.message : null;
  const alert =
    generalError ?? refusal ?? (stopped === step ? problems[step] : null) ?? (last ? missing : null);

  const publish = () => {
    const at = <T extends { id: string }>(list: T[], id: string) => list.findIndex((x) => x.id === id);
    const input: TournamentInput = {
      host: { type: host.type, id: host.id },
      name: name.trim(),
      description: description.trim(),
      visibility: access,
      match_type: split ? divisions[0]!.match_type : matchType,
      format: split ? divisions[0]!.format : format,
      game: gameInput(game),
      ...(external
        ? eventPlaceInput(place)
        : { venue_mode: "registered" as const, venue_id: venueId, court_ids: courtIds }),
      starts_at: startIso,
      ends_at: endIso,
      registration_closes_at: closeIso,
      capacity: split ? divisions.reduce((sum, d) => sum + Number(d.capacity), 0) : Number(capacity),
      entry_fee: split ? "0" : fee.trim() || "0",
      pools: !split && formatHasPools(format) ? Number(pools) : null,
      grand_final_reset: reset,
      ...(split ? { divisions: divisions.map(divisionInput) } : {}),
      ...(activeRules.length > 0
        ? {
            court_rules: activeRules.map((r) => ({
              ...r,
              court_id: at(courts, r.court_id),
              division_ids: r.division_ids.map((id) => at(context.divisions, id)),
            })),
          }
        : {}),
    };
    create.mutate(input, { onSuccess: onCreated });
  };

  const noun = matchType === "doubles" ? "teams" : "players";
  const time = (iso: string) =>
    iso ? `${formatDateShort(iso, timeZone)}, ${formatTime(iso, timeZone)}` : "Not set";
  const review: ReviewRow[][] = [
    [
      { label: "Name", value: name.trim() || "None yet" },
      { label: "Run by", value: host.name },
      { label: "About", value: description.trim() || "Nothing written" },
      { label: "Who can find it", value: eventAccessLabel(access) },
    ],
    [
      { label: "Venue", value: [venueName, venueCity].filter(Boolean).join(", ") },
      { label: "Starts", value: time(startIso) },
      { label: "Ends", value: time(endIso) },
      { label: "Entries close", value: time(closeIso) },
    ],
    [{ label: "Courts", value: courts.map((c) => c.name).join(", ") || "None yet" }],
    split
      ? divisions.map((d, i) => ({
          label: d.name.trim() || `Division ${i + 1}`,
          value: `${d.capacity} ${d.match_type === "doubles" ? "teams" : "players"}, ${divisionRules({
            gender_rule: d.gender_rule,
            levels: d.levels.length > 0 ? d.levels : null,
            min_rating: d.min_rating ? Number(d.min_rating) : null,
            max_rating: d.max_rating ? Number(d.max_rating) : null,
          })}`,
        }))
      : [
          { label: "Played as", value: matchType === "doubles" ? "Doubles" : "Singles" },
          { label: "Field", value: `${capacity || 0} ${noun}` },
        ],
    [
      ...(split
        ? divisions.map((d, i) => ({
            label: d.name.trim() || `Division ${i + 1}`,
            value: `${tournamentFormatLabels[d.format]}${formatHasPools(d.format) ? `, ${d.pools} pools` : ""}`,
          }))
        : [
            {
              label: "Format",
              value: `${tournamentFormatLabels[format]}${formatHasPools(format) ? `, ${pools} pools` : ""}`,
            },
          ]),
      ...(activeRules.length > 0
        ? courts.map((c) => ({
            label: c.name,
            value: courtRuleSummary(
              activeRules.find((r) => r.court_id === c.id),
              context,
            ),
          }))
        : []),
      { label: "Full draw", value: `${matchCount} matches` },
    ],
    [
      { label: "Games", value: gameSummary(game) },
      ...(split
        ? divisions.flatMap((d) => (d.game ? [{ label: d.name.trim(), value: gameSummary(d.game) }] : []))
        : []),
    ],
    split
      ? divisions.map((d, i) => ({ label: d.name.trim() || `Division ${i + 1}`, value: pesos(d.fee || 0) }))
      : [{ label: "Entry", value: Number(fee) > 0 ? `${pesos(fee)} per ${noun.slice(0, -1)}` : "Free" }],
  ];

  const panel = { id: `${formId}-step`, step: step + 1 };
  const listFields = {
    id: formId,
    divisions,
    game,
    error: err,
    onChange: setDivisions,
  };

  return (
    <form
      noValidate
      aria-label="New tournament"
      className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_20rem] xl:gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        // Enter moves on; only the button on the last step publishes.
        if (last) return;
        if (problems[step]) setStopped(step);
        else goTo(step + 1);
      }}
    >
      <div ref={topRef} className="flex min-w-0 scroll-mt-24 flex-col gap-4">
        <StepBar steps={STEPS} current={step} furthest={furthest} problems={problems} onPick={goTo} />

        {step === 0 && (
          <StepPanel
            {...panel}
            icon={Sparkles}
            title="Event"
            description="What players see first, and who runs it."
          >
            {hosts.length > 1 ? (
              <Field label="Run by" error={err("host")}>
                {(p) => (
                  <Select
                    {...p}
                    value={`${host.type}:${host.id}`}
                    onChange={(e) => {
                      setHostKey(e.target.value);
                      setVenueChoice(null);
                      setCourtIds([]);
                    }}
                  >
                    {hosts.map((h) => (
                      <option key={`${h.type}:${h.id}`} value={`${h.type}:${h.id}`}>
                        {h.name} ({h.type === "venue" ? "venue" : h.type === "community" ? "club" : "you"})
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
            ) : (
              <p className="text-sm text-line-dim">
                Run by <span className="font-semibold text-line">{host.name}</span>
              </p>
            )}
            <Field label="Name" error={err("name")}>
              {(p) => (
                <Input
                  {...p}
                  maxLength={80}
                  placeholder="Mauban Doubles Open"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              )}
            </Field>
            <Field label="About it (optional)" error={err("description")}>
              {(p) => (
                <Textarea
                  {...p}
                  rows={4}
                  placeholder="A weekend of doubles on the island. Lunch on Saturday."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              )}
            </Field>
            <EventAccessField
              value={access}
              onChange={setAccess}
              legend="Who can find and enter it"
              error={err("visibility")}
            />
          </StepPanel>
        )}

        {step === 1 && (
          <StepPanel
            {...panel}
            icon={CalendarDays}
            title="Schedule and venue"
            description="Where you play and when. You don't need a court booking first."
          >
            {outsideHost && (
              <VenueModeChoice value={placeMode} onChange={(mode) => (setPlaceMode(mode), setCourtIds([]))} />
            )}
            {external && <EventPlaceFields value={place} onChange={setPlace} error={err} courts={false} />}
            {outsideHost && !external && (hostBookings.isLoading || !!hostBookings.data?.length) && (
              <div>
                <p className="text-sm font-semibold">Your court bookings</p>
                <p className="mt-0.5 mb-2 text-xs leading-relaxed text-line-dim">
                  Already booked the courts? Choose the booking to fill in the venue, time and court. You
                  don&apos;t need one: you can ask the venue instead.
                </p>
                <HostBookingPicker
                  bookings={hostBookings.data}
                  loading={hostBookings.isLoading}
                  error={hostBookings.error}
                  onRetry={() => void hostBookings.refetch()}
                  eventName="a tournament"
                  isPicked={(b) =>
                    courtIds.includes(b.court.id) &&
                    Date.parse(b.starts_at) < Date.parse(endIso) &&
                    Date.parse(b.ends_at) > Date.parse(startIso)
                  }
                  onPick={pickBooking}
                />
              </div>
            )}
            {external ? null : outsideHost ? (
              <Field
                label="Venue"
                hint="Search the venue list. Some venues approve tournaments before they go public."
                error={err("venue_id")}
              >
                {(p) => (
                  <SearchSelect
                    {...p}
                    value={venueId}
                    options={(directory.data ?? []).map((v) => ({
                      value: v.id,
                      label: v.name,
                      hint: v.city,
                    }))}
                    placeholder={directory.isPending ? "Loading venues…" : "Choose a venue"}
                    searchPlaceholder="Search venues…"
                    emptyLabel="No venues match that search"
                    disabled={directory.isPending}
                    onChange={(value) => {
                      setVenueChoice(value);
                      setCourtIds([]);
                    }}
                  />
                )}
              </Field>
            ) : (
              <div className="flex items-center gap-3 rounded-xl border border-line/10 bg-court-deep/20 p-3.5">
                <MapPin className="size-4 shrink-0 text-success" aria-hidden />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{venueName}</p>
                  {venueCity && <p className="truncate text-xs text-line-dim">{venueCity}</p>}
                </div>
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {(
                [
                  ["Starts", "starts_at", startsAt, setStartsAt],
                  ["Ends", "ends_at", endsAt, setEndsAt],
                  ["Registration closes", "registration_closes_at", closesAt, setClosesAt],
                ] as const
              ).map(([label, field, value, set]) => (
                <Field key={field} label={label} hint={`${zoneLabel(timeZone)} time.`} error={err(field)}>
                  {(p) => (
                    <Input {...p} type="datetime-local" value={value} onChange={(e) => set(e.target.value)} />
                  )}
                </Field>
              ))}
            </div>
          </StepPanel>
        )}

        {step === 2 && (
          <StepPanel
            {...panel}
            icon={LayoutGrid}
            title="Courts"
            description="Every court you play on. You choose which matches each one takes in the Format step."
          >
            {external ? (
              <EventCourtFields value={place} onChange={setPlace} error={err} />
            ) : !venueId ? (
              <p className="text-sm text-line-dim">Choose a venue to see its courts.</p>
            ) : options.isPending ? (
              <div className="grid gap-2 sm:grid-cols-2">
                <Skeleton className="h-14 rounded-xl" />
                <Skeleton className="h-14 rounded-xl" />
              </div>
            ) : options.error ? (
              <p className="text-sm text-signal-red">Couldn&apos;t load courts. {options.error.message}</p>
            ) : options.data.length === 0 ? (
              <p className="text-sm text-line-dim">This venue has no active courts yet.</p>
            ) : (
              <fieldset className="min-w-0">
                <legend className="mb-2 text-sm font-medium">
                  Courts ({courtIds.length} of {options.data.length} chosen)
                </legend>
                <ul className="grid gap-2 sm:grid-cols-2">
                  {options.data.map((c) => {
                    const checked = courtIds.includes(c.id);
                    return (
                      <li key={c.id} className="min-w-0">
                        <label
                          className={cn(
                            "flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-colors focus-within:ring-2 focus-within:ring-ball/40",
                            checked
                              ? "border-ball bg-ball/8"
                              : "border-line/15 bg-court-deep/15 hover:border-line/30",
                            !c.available && !checked && "cursor-not-allowed opacity-60",
                          )}
                        >
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={checked}
                            disabled={!c.available && !checked}
                            onChange={(e) =>
                              setCourtIds((ids) =>
                                e.target.checked ? [...ids, c.id] : ids.filter((id) => id !== c.id),
                              )
                            }
                          />
                          <span
                            aria-hidden
                            className={cn(
                              "grid size-5 shrink-0 place-items-center rounded-md border",
                              checked ? "border-ball bg-ball text-ball-ink" : "border-line/25",
                            )}
                          >
                            {checked && <Check className="size-3.5" strokeWidth={3} />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{c.name}</span>
                            <span className="mt-0.5 block truncate text-xs text-line-dim">
                              {!c.available
                                ? (c.reason ?? "Busy")
                                : !outsideHost || !hostBookings.data
                                  ? "Free at that time"
                                  : isBooked(c.id)
                                    ? "Booked by you"
                                    : "Free. Ask the venue"}
                            </span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
                {err("court_ids") && <p className="mt-2 text-sm text-signal-red">{err("court_ids")}</p>}
              </fieldset>
            )}
            {asksVenue && (
              <p className="rounded-xl border border-signal-amber/60 bg-signal-amber/10 p-3 text-sm leading-relaxed">
                <span className="font-semibold">{venueName} has to approve the courts.</span> Players can see
                the tournament but can&apos;t enter until then, and others can still book the courts. Booking
                them yourself skips the wait.
              </p>
            )}
          </StepPanel>
        )}

        {step === 3 && (
          <StepPanel
            {...panel}
            icon={Users}
            title="Players and divisions"
            description="One draw for everyone, or divisions with their own players, rules and champion."
          >
            <Choices
              legend="Entries"
              name={`${formId}-split`}
              value={split ? "divisions" : "one"}
              className="sm:grid-cols-2"
              options={[
                { value: "one", label: "One draw", detail: "Everyone plays in the same draw." },
                {
                  value: "divisions",
                  label: "Several divisions",
                  detail: "Split players by level, rating or category.",
                },
              ]}
              onChange={(value) => {
                setSplit(value === "divisions");
                if (value === "divisions" && divisions.length === 0)
                  setDivisions([divisionDraft({ match_type: matchType, format, pools, reset, fee })]);
              }}
            />
            {err("divisions") && <p className="text-sm text-signal-red">{err("divisions")}</p>}
            {split ? (
              <DivisionListFields {...listFields} parts={["who"]} />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <Segmented
                  label="Played as"
                  value={matchType}
                  onChange={setMatchType}
                  options={[
                    { value: "doubles", label: "Doubles" },
                    { value: "singles", label: "Singles" },
                  ]}
                />
                <Field
                  label={matchType === "doubles" ? "Teams" : "Players"}
                  hint="4 to 32."
                  error={err("capacity")}
                >
                  {(p) => (
                    <Input
                      {...p}
                      inputMode="numeric"
                      value={capacity}
                      onChange={(e) => setCapacity(e.target.value.replace(/\D/g, ""))}
                    />
                  )}
                </Field>
              </div>
            )}
          </StepPanel>
        )}

        {step === 4 && (
          <StepPanel
            {...panel}
            icon={Swords}
            title="Format"
            description="How the draw works, and which matches each court takes."
          >
            {split ? (
              <DivisionListFields {...listFields} parts={["format"]} />
            ) : (
              <FormatFields
                name={`${formId}-format`}
                format={format}
                pools={pools}
                reset={reset}
                error={err("format") ?? err("pools")}
                onChange={(patch) => {
                  if (patch.format) setFormat(patch.format);
                  if (patch.pools) setPools(patch.pools);
                  if (patch.reset !== undefined) setReset(patch.reset);
                }}
              />
            )}
            {courts.length > 1 && (
              <section aria-labelledby={`${formId}-rules`} className="border-t border-line/10 pt-4">
                <h3 id={`${formId}-rules`} className="text-sm font-bold">
                  Which matches each court takes
                </h3>
                <p className="mt-0.5 mb-3 text-xs leading-relaxed text-line-dim">
                  Optional. For example, keep one court for beginners or for the finals.
                </p>
                <CourtRuleFields id={`${formId}-rule`} context={context} rules={rules} onChange={setRules} />
              </section>
            )}
          </StepPanel>
        )}

        {step === 5 && (
          <StepPanel {...panel} icon={Target} title="Scoring" description="How a match is won.">
            <GameFields value={game} onChange={setGame} error={err("game") ?? gameProblem(game)} />
            {split && <DivisionListFields {...listFields} parts={["scoring"]} />}
          </StepPanel>
        )}

        {step === 6 && (
          <StepPanel
            {...panel}
            icon={Wallet}
            title="Payments"
            description="What it costs to enter. Players pay you directly, and you confirm each payment."
          >
            {split ? (
              <DivisionListFields {...listFields} parts={["fee"]} />
            ) : (
              <Field
                label={`Entry fee per ${noun.slice(0, -1)}`}
                hint="0 for free."
                error={err("entry_fee")}
                className="sm:max-w-56"
              >
                {(p) => <Money {...p} value={fee} onChange={setFee} />}
              </Field>
            )}
            <p className="rounded-xl border border-line/10 bg-court-deep/20 p-3 text-xs leading-relaxed text-line-dim">
              CourtFlex doesn&apos;t collect or hold entry fees. Players use the payment channels of{" "}
              {host.name}, or pay cash at the venue.
            </p>
          </StepPanel>
        )}

        {last && (
          <StepPanel
            {...panel}
            icon={ClipboardCheck}
            title="Review and publish"
            description="Check everything over. You can change most of it until the draw is made."
          >
            <div className="grid gap-3 lg:grid-cols-2">
              {review.map((rows, i) => (
                <ReviewBlock
                  key={STEPS[i]}
                  title={STEPS[i]!}
                  rows={rows}
                  problem={problems[i] ?? null}
                  onEdit={() => goTo(i)}
                />
              ))}
            </div>
          </StepPanel>
        )}

        <section className="app-panel p-4" aria-label={last ? "Publish" : "Move between steps"}>
          {alert && (
            <p
              role="alert"
              className="mb-3 flex items-start gap-2 rounded-xl border border-signal-red/25 bg-signal-red/6 p-3 text-sm text-signal-red"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
              {alert}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {step > 0 && (
              <Button type="button" onClick={() => goTo(step - 1)}>
                Back
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={onCancel}>
              Cancel
            </Button>
            <div className="ml-auto">
              {last ? (
                <Button
                  key="publish"
                  type="button"
                  variant="primary"
                  loading={create.isPending}
                  disabled={!!missing}
                  onClick={publish}
                >
                  <Trophy className="size-4" aria-hidden />
                  {asksVenue ? "Ask the venue" : "Open registration"}
                </Button>
              ) : (
                <Button key="next" type="submit" variant="primary">
                  Next
                </Button>
              )}
            </div>
          </div>
          {last && !missing && (
            <p className="mt-2 text-right text-xs leading-relaxed text-line-dim">
              {asksVenue ? "Entries open once the venue approves." : "Entries open as soon as you publish."}{" "}
              Start the draw from the tournament page when entries close.
            </p>
          )}
        </section>
      </div>

      <aside className="hidden min-w-0 xl:sticky xl:top-6 xl:block" aria-label="Preview">
        <section className="app-panel p-4">
          <h2 className="app-eyebrow">Player preview</h2>
          <p className="mt-3 text-lg leading-snug font-bold tracking-[-0.02em] [overflow-wrap:anywhere]">
            {name.trim() || "Your tournament"}
          </p>
          <p className="mt-1 text-sm text-line-dim">{time(startIso)}</p>
          <dl className="mt-4 flex flex-col gap-2.5 text-xs">
            <PreviewRow icon={MapPin} label="Venue" value={venueName} />
            <PreviewRow icon={LayoutGrid} label="Courts" value={String(courts.length || "None yet")} />
            <PreviewRow
              icon={Users}
              label={split ? "Divisions" : "Field"}
              value={split ? String(divisions.length) : `${capacity || 0} ${noun}`}
            />
            {!split && <PreviewRow icon={Swords} label="Format" value={tournamentFormatLabels[format]} />}
            {!split && <PreviewRow icon={Wallet} label="Entry" value={pesos(fee || 0)} />}
          </dl>
        </section>
      </aside>
    </form>
  );
}
