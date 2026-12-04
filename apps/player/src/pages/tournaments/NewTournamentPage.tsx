import { useMemo, useState, type ReactNode } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import {
  Award,
  CalendarClock,
  Check,
  Eye,
  FileText,
  Layers,
  MapPin,
  Repeat,
  Swords,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { MatchFormat, TournamentFormat, TournamentInput } from "@courtflex/api";
import {
  ApiError,
  formatDateShort,
  formatMoney,
  formatTime,
  useClubDirectory,
  useCourtOptions,
  useCreateTournament,
  useMe,
  useTournamentHosts,
} from "@courtflex/api";
import {
  Button,
  cn,
  ErrorState,
  Field,
  Input,
  SearchSelect,
  Segmented,
  Select,
  Skeleton,
  Textarea,
  useToast,
} from "@courtflex/ui";
import { PageBack } from "../../components/PageBack";

const TZ = "Asia/Manila";
const zoneLabel = "Manila";

/** "2026-11-14T08:00" (Manila) → ISO. */
const fromLocal = (v: string) => (v ? new Date(`${v}:00+08:00`).toISOString() : "");
/** A date `days` from now at `hour`:00 Manila, for a datetime-local input. */
function localIn(days: number, hour: number) {
  const d = new Date(Date.now() + days * 86_400_000 + 8 * 3_600_000);
  return `${d.toISOString().slice(0, 10)}T${String(hour).padStart(2, "0")}:00`;
}

const formatLabels: Record<TournamentFormat, string> = {
  single_elimination: "Single elimination",
  round_robin: "Round robin",
  pool_knockout: "Pools, then knockout",
};

const formatHelp: Record<TournamentFormat, string> = {
  single_elimination:
    "Lose once and you're out. Seeded by rating; the top seeds get byes when the draw isn't full.",
  round_robin: "Everyone plays everyone. Most wins takes it, then point difference.",
  pool_knockout: "Pools play a round robin; the top two of each go to a seeded knockout.",
};

const formatIcons = {
  single_elimination: Swords,
  round_robin: Repeat,
  pool_knockout: Layers,
} as const;

/**
 * Run a tournament: for a venue the person owns or manages, a club they run
 * (the club picks a venue), or under their own account when they have neither.
 */
export function NewTournamentPage() {
  const me = useMe();
  const hosts = useTournamentHosts(!!me.data);
  const directory = useClubDirectory({ type: "venue" });
  const create = useCreateTournament();
  const navigate = useNavigate();
  const toast = useToast();
  const [hostKey, setHostKey] = useState("");
  const host = hosts.data?.find((h) => `${h.type}:${h.id}` === hostKey) ?? hosts.data?.[0];
  const [venueChoice, setVenueChoice] = useState<string | null>(null);
  const venueId = host?.type === "venue" ? host.id : (venueChoice ?? host?.venue_id ?? "");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [matchType, setMatchType] = useState<"singles" | "doubles">("doubles");
  const [format, setFormat] = useState<TournamentFormat>("single_elimination");
  const [game, setGame] = useState<MatchFormat>({ target: 11, win_by: 2, best_of: 1, scoring: "side_out" });
  const [startsAt, setStartsAt] = useState(localIn(7, 8));
  const [closesAt, setClosesAt] = useState(localIn(5, 20));
  const [capacity, setCapacity] = useState("8");
  const [fee, setFee] = useState("0");
  const [pools, setPools] = useState("2");
  const [courtIds, setCourtIds] = useState<string[]>([]);
  const err = create.error instanceof ApiError ? create.error : null;

  // Opened at /tournaments/new by the public list, or at /organizer/tournaments/new by an organizer.
  const inOrganizer = useLocation().pathname.startsWith("/organizer");
  const listPath = inOrganizer ? "/organizer/tournaments" : "/tournaments";

  const startIso = fromLocal(startsAt);
  const closeIso = fromLocal(closesAt);
  const endIso = useMemo(
    () => (startIso ? new Date(new Date(startIso).getTime() + 8 * 3_600_000).toISOString() : ""),
    [startIso],
  );
  const courts = useCourtOptions(venueId || undefined, startIso || undefined, endIso || undefined);

  if (me.isPending || hosts.isPending) return <Skeleton className="mx-auto h-96 max-w-6xl rounded-2xl" />;
  if (!me.data) return <Navigate to="/login" state={{ from: "/tournaments/new" }} replace />;
  if (hosts.error) return <ErrorState message={hosts.error.message} onRetry={() => hosts.refetch()} />;
  if (!hosts.data.length)
    return (
      <div className="mx-auto max-w-xl py-10">
        <h1 className="app-page-title">Run a tournament</h1>
        <p className="mt-3 text-line-dim">
          Tournaments are run by a venue's owner or managers, or by a club's owner and admins. Start a club,
          or ask your venue to run one.
        </p>
        <Link
          to={listPath}
          className="mt-6 inline-block font-semibold text-accent underline underline-offset-4"
        >
          See tournaments
        </Link>
      </div>
    );

  const noun = matchType === "doubles" ? "teams" : "players";
  const fieldSize = capacity ? `${capacity} ${noun}` : "Not set";
  const chosenVenue = directory.data?.find((v) => v.id === venueId);
  const fixedVenueName =
    host?.type === "venue" ? host.name : host?.type === "community" ? chosenVenue?.name : undefined;
  const venueName = fixedVenueName ?? (venueId ? (chosenVenue?.name ?? "Venue") : "");
  const venueCity = chosenVenue?.city;
  const venueOptions = (directory.data ?? []).map((v) => ({
    value: v.id,
    label: v.name,
    hint: v.city,
  }));

  const submit = () => {
    if (!host) return;
    const input: TournamentInput = {
      host: { type: host.type, id: host.id },
      name: name.trim(),
      description: description.trim(),
      match_type: matchType,
      format,
      game,
      venue_id: venueId,
      court_ids: courtIds,
      starts_at: startIso,
      registration_closes_at: closeIso,
      capacity: Number(capacity),
      entry_fee: fee || "0",
      pools: format === "pool_knockout" ? Number(pools) : null,
    };
    create.mutate(input, {
      onSuccess: (t) => {
        toast({ tone: "success", message: `${t.name} is taking entries.` });
        navigate(inOrganizer ? `/organizer/tournaments/${t.slug}` : `/tournaments/${t.slug}`);
      },
    });
  };

  const fieldError =
    err !== null &&
    ![
      "host",
      "name",
      "format",
      "capacity",
      "pools",
      "entry_fee",
      "starts_at",
      "registration_closes_at",
      "venue_id",
      "court_ids",
    ].some((key) => err.field(key));

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageBack to={listPath}>Tournaments</PageBack>

      <section className="app-hero mt-3" aria-labelledby="new-tournament-heading">
        <div className="relative z-10 p-5 sm:p-7">
          <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-ball/25 bg-ball/8 px-2.5 text-[0.62rem] font-bold tracking-[0.12em] text-accent uppercase">
            <Award className="size-3.5" aria-hidden />
            Competition
          </span>
          <h1
            id="new-tournament-heading"
            className="mt-4 text-3xl leading-[1.04] font-extrabold tracking-[-0.04em] sm:text-4xl"
          >
            Run a tournament
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-line/75">
            Players register on its page. When you start it, the draw is seeded by rating and every match is
            scored live. You don't need a club; you can run it under your own account.
          </p>
        </div>
      </section>

      <form
        noValidate
        className="mt-5 grid items-start gap-5 sm:mt-6 lg:grid-cols-[minmax(0,1fr)_19rem]"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="flex min-w-0 flex-col gap-4">
          <FormSection
            id="basics"
            title="The basics"
            description="Who's running it, where it's held, and what players can expect."
            icon={FileText}
            bodyClassName="flex flex-col gap-5"
          >
            <Field label="Run by" error={err?.field("host")}>
              {(p) => (
                <Select
                  {...p}
                  value={host ? `${host.type}:${host.id}` : ""}
                  onChange={(e) => {
                    setHostKey(e.target.value);
                    setVenueChoice(null);
                    setCourtIds([]);
                  }}
                >
                  {hosts.data.map((h) => (
                    <option key={`${h.type}:${h.id}`} value={`${h.type}:${h.id}`}>
                      {h.name} ({h.type === "venue" ? "venue" : h.type === "community" ? "club" : "you"})
                    </option>
                  ))}
                </Select>
              )}
            </Field>

            {host?.type === "community" && !host.venue_id ? (
              <p className="rounded-xl border border-signal-amber/35 bg-signal-amber/8 px-3 py-2.5 text-sm text-signal-amber">
                Your club has no home venue. Set one in Manage club first.
              </p>
            ) : host?.type === "personal" ? (
              <Field
                label="Venue"
                hint="Search the venue list. Some venues approve tournaments before they go public."
                error={err?.field("venue_id")}
              >
                {(p) => (
                  <SearchSelect
                    {...p}
                    value={venueId}
                    options={venueOptions}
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
                  <p className="text-[0.6rem] font-bold tracking-[0.14em] text-line-dim uppercase">Venue</p>
                  <p className="mt-0.5 truncate text-sm font-semibold">
                    {fixedVenueName ?? (host?.type === "venue" ? host.name : "Your club's home venue")}
                  </p>
                  {venueCity && <p className="truncate text-xs text-line-dim">{venueCity}</p>}
                </div>
              </div>
            )}

            <Field label="Name" error={err?.field("name")}>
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
            <Field label="About it (optional)">
              {(p) => (
                <Textarea
                  {...p}
                  rows={3}
                  placeholder="A weekend of doubles on the island. Open and mixed brackets, lunch on Saturday."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              )}
            </Field>
            <Segmented
              label="Played as"
              value={matchType}
              onChange={setMatchType}
              options={[
                { value: "doubles", label: "Doubles" },
                { value: "singles", label: "Singles" },
              ]}
            />
          </FormSection>

          <FormSection
            id="format"
            title="Format & rules"
            description="Choose the draw, then set how matches are won."
            icon={Swords}
            bodyClassName="flex flex-col gap-5"
          >
            <FormatChoices value={format} onChange={setFormat} error={err?.field("format")} />

            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="Games to">
                {(p) => (
                  <Select
                    {...p}
                    value={game.target}
                    onChange={(e) => setGame({ ...game, target: Number(e.target.value) as 11 | 15 | 21 })}
                  >
                    {[11, 15, 21].map((n) => (
                      <option key={n} value={n}>
                        {n}, win by 2
                      </option>
                    ))}
                  </Select>
                )}
              </Field>
              <Field label="Games">
                {(p) => (
                  <Select
                    {...p}
                    value={game.best_of}
                    onChange={(e) => setGame({ ...game, best_of: Number(e.target.value) as 1 | 3 })}
                  >
                    <option value={1}>One game</option>
                    <option value={3}>Best of 3</option>
                  </Select>
                )}
              </Field>
              <Field label="Scoring">
                {(p) => (
                  <Select
                    {...p}
                    value={game.scoring}
                    onChange={(e) => setGame({ ...game, scoring: e.target.value as "side_out" | "rally" })}
                  >
                    <option value="side_out">Side-out</option>
                    <option value="rally">Rally</option>
                  </Select>
                )}
              </Field>
            </div>
          </FormSection>

          <FormSection
            id="field"
            title="Field & entry"
            description="How many can enter, and what it costs."
            icon={Users}
            bodyClassName="flex flex-col gap-5"
          >
            <div
              className={cn("grid gap-5", format === "pool_knockout" ? "sm:grid-cols-3" : "sm:grid-cols-2")}
            >
              <Field
                label={matchType === "doubles" ? "Teams" : "Players"}
                hint="4 to 32."
                error={err?.field("capacity")}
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
              {format === "pool_knockout" && (
                <Field label="Pools" error={err?.field("pools")}>
                  {(p) => (
                    <Select {...p} value={pools} onChange={(e) => setPools(e.target.value)}>
                      {[2, 3, 4].map((n) => (
                        <option key={n} value={n}>
                          {n} pools
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              )}
              <Field
                label="Entry fee (₱)"
                hint="Paid at the venue. 0 for free."
                error={err?.field("entry_fee")}
              >
                {(p) => (
                  <Input {...p} inputMode="decimal" value={fee} onChange={(e) => setFee(e.target.value)} />
                )}
              </Field>
            </div>
          </FormSection>

          <FormSection
            id="schedule"
            title="Schedule"
            description={`All times are venue local (${zoneLabel}).`}
            icon={CalendarClock}
            bodyClassName="flex flex-col gap-5"
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Starts" hint={`${zoneLabel} time.`} error={err?.field("starts_at")}>
                {(p) => (
                  <Input
                    {...p}
                    type="datetime-local"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                  />
                )}
              </Field>
              <Field
                label="Registration closes"
                hint="Players can enter until then."
                error={err?.field("registration_closes_at")}
              >
                {(p) => (
                  <Input
                    {...p}
                    type="datetime-local"
                    value={closesAt}
                    onChange={(e) => setClosesAt(e.target.value)}
                  />
                )}
              </Field>
            </div>
          </FormSection>

          <FormSection
            id="courts"
            title="Courts"
            description="Book these with the venue for the day; matches are spread across them."
            icon={MapPin}
            action={
              <span className="text-xs text-line-dim">
                {courts.data && courts.data.length > 0
                  ? `${courtIds.length} of ${courts.data.length} selected`
                  : "None selected"}
              </span>
            }
            bodyClassName="flex flex-col gap-3"
          >
            <fieldset className="min-w-0">
              <legend className="sr-only">Courts</legend>
              {!venueId ? (
                <p className="text-sm text-line-dim">Choose a venue to see its courts.</p>
              ) : courts.isPending ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  <Skeleton className="h-14 rounded-xl" />
                  <Skeleton className="h-14 rounded-xl" />
                </div>
              ) : courts.error ? (
                <p className="text-sm text-signal-red">Couldn&apos;t load courts. {courts.error.message}</p>
              ) : courts.data && courts.data.length > 0 ? (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {courts.data.map((c) => {
                    const checked = courtIds.includes(c.id);
                    return (
                      <li key={c.id} className="min-w-0">
                        <label
                          className={cn(
                            "flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-colors focus-within:ring-2 focus-within:ring-ball/40",
                            checked
                              ? "border-ball bg-ball/8"
                              : "border-line/15 bg-court-deep/15 hover:border-line/30",
                          )}
                        >
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={checked}
                            onChange={(e) =>
                              setCourtIds((x) =>
                                e.target.checked ? [...x, c.id] : x.filter((y) => y !== c.id),
                              )
                            }
                          />
                          <span
                            className={cn(
                              "grid size-5 shrink-0 place-items-center rounded-md border transition-colors",
                              checked
                                ? "border-ball bg-ball text-ball-ink"
                                : "border-line/25 bg-court-surface/40",
                            )}
                            aria-hidden
                          >
                            {checked && <Check className="size-3.5" strokeWidth={3} />}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{c.name}</span>
                            <span className="mt-0.5 flex items-center gap-1.5 text-xs text-line-dim">
                              <span
                                aria-hidden
                                className={cn(
                                  "size-1.5 shrink-0 rounded-full",
                                  c.available ? "bg-field" : "bg-signal-amber",
                                )}
                              />
                              <span className="truncate">
                                {c.available ? "Free that day" : (c.reason ?? "Busy")}
                              </span>
                            </span>
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="text-sm text-line-dim">This venue has no active courts yet.</p>
              )}
              {err?.field("court_ids") && (
                <p className="mt-2 text-sm text-signal-red">{err.field("court_ids")}</p>
              )}
            </fieldset>
          </FormSection>
        </div>

        <aside className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-6" aria-label="Preview and publish">
          <section aria-labelledby="preview-heading" className="app-panel overflow-hidden">
            <header className="flex items-center gap-3 border-b border-line/10 px-4 py-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-ball/25 bg-ball/10 text-accent">
                <Eye className="size-4" aria-hidden />
              </span>
              <div className="min-w-0">
                <h2 id="preview-heading" className="text-base font-bold tracking-[-0.02em]">
                  Player preview
                </h2>
                <p className="text-xs text-line-dim">What they see once it opens</p>
              </div>
            </header>
            <div className="p-4">
              <span className="inline-flex h-6 items-center rounded-full border border-ball/30 bg-ball/10 px-2.5 text-[0.64rem] font-bold text-accent">
                Taking entries
              </span>
              <p
                className={cn(
                  "mt-3 text-lg leading-snug font-bold tracking-[-0.02em] [overflow-wrap:anywhere]",
                  !name.trim() && "text-line-dim",
                )}
              >
                {name.trim() || "Your tournament name"}
              </p>
              <p className="mt-1 text-xs font-semibold text-line-dim">
                {matchType === "doubles" ? "Doubles" : "Singles"} · {formatLabels[format]}
                {format === "pool_knockout" ? ` · ${pools} pools` : ""}
              </p>
              {description.trim() && (
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-line-dim">
                  {description.trim()}
                </p>
              )}

              <div className="mt-4 border-t border-line/10 pt-3">
                <p className="text-sm font-semibold">
                  {startIso ? formatDateShort(startIso, TZ) : "Starts not set"}
                </p>
                <p className="mt-0.5 text-xs text-line-dim">
                  {startIso ? `${formatTime(startIso, TZ)} · ${zoneLabel} time` : "Pick a start time"}
                </p>
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-line-dim">
                  <MapPin className="size-3.5 shrink-0" aria-hidden />
                  <span className="min-w-0 truncate">
                    {venueName ? `${venueName}${venueCity ? ` · ${venueCity}` : ""}` : "Venue not set"}
                  </span>
                </p>
              </div>

              <dl className="mt-3 divide-y divide-line/8 border-t border-line/10 text-sm">
                <PreviewRow label="Closes">
                  {closeIso ? `${formatDateShort(closeIso, TZ)} · ${formatTime(closeIso, TZ)}` : "Not set"}
                </PreviewRow>
                <PreviewRow label="Field">{fieldSize}</PreviewRow>
                <PreviewRow label="Entry">
                  {Number(fee) > 0 ? `${formatMoney(fee)} per ${noun.slice(0, -1)}` : "Free"}
                </PreviewRow>
                <PreviewRow label="Courts">
                  {courtIds.length > 0 ? `${courtIds.length} selected` : "Not set"}
                </PreviewRow>
              </dl>
            </div>
          </section>

          {fieldError && (
            <p
              role="alert"
              className="rounded-xl border border-signal-red/35 bg-signal-red/8 px-3 py-2.5 text-sm text-signal-red"
            >
              {err!.message}
            </p>
          )}

          <Button type="submit" variant="primary" size="lg" className="w-full" loading={create.isPending}>
            <Trophy className="size-4" aria-hidden />
            Open registration
          </Button>
          <p className="px-1 text-xs leading-relaxed text-line-dim">
            Entries open as soon as you publish. Start the draw from the tournament page when entries close.
          </p>
        </aside>
      </form>
    </div>
  );
}

/** A titled block of the form, matching the owner portal's tournament editor. */
function FormSection({
  id,
  title,
  description,
  icon: Icon,
  action,
  children,
  bodyClassName,
}: {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
}) {
  return (
    <section aria-labelledby={id} className="app-panel">
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-b border-line/10 px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-field/20 bg-field/8 text-success">
            <Icon className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id={id} className="text-base font-bold tracking-[-0.02em] sm:text-lg">
              {title}
            </h2>
            <div className="mt-0.5 text-sm leading-relaxed text-line-dim">{description}</div>
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className={cn("p-4 sm:p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

/** The three draws as cards, with the trade-off spelled out. */
function FormatChoices({
  value,
  onChange,
  error,
}: {
  value: TournamentFormat;
  onChange: (format: TournamentFormat) => void;
  error?: string | null;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-sm font-medium">Format</legend>
      <div className="grid gap-2">
        {(Object.keys(formatLabels) as TournamentFormat[]).map((f) => {
          const Icon = formatIcons[f];
          const selected = value === f;
          return (
            <label
              key={f}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors focus-within:ring-2 focus-within:ring-ball/40",
                selected ? "border-ball bg-ball/8" : "border-line/15 bg-court-deep/15 hover:border-line/30",
              )}
            >
              <input
                type="radio"
                name="format"
                value={f}
                checked={selected}
                onChange={() => onChange(f)}
                className="sr-only"
              />
              <span
                aria-hidden
                className={cn(
                  "mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border",
                  selected
                    ? "border-ball/40 bg-ball/15 text-accent"
                    : "border-line/12 bg-court-deep/40 text-line-dim",
                )}
              >
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-2 text-sm font-semibold">
                  {formatLabels[f]}
                  {selected && <Check className="size-3.5 text-accent" aria-hidden />}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-line-dim">{formatHelp[f]}</span>
              </span>
            </label>
          );
        })}
      </div>
      {error && <p className="mt-2 text-sm text-signal-red">{error}</p>}
    </fieldset>
  );
}

function PreviewRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-2.5">
      <dt className="shrink-0 text-xs text-line-dim">{label}</dt>
      <dd className="min-w-0 text-right text-sm font-semibold">{children}</dd>
    </div>
  );
}
