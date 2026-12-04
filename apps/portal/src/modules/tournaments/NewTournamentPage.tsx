import { useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import {
  Award,
  CalendarClock,
  Check,
  ChevronLeft,
  Eye,
  FileText,
  Layers,
  MapPin,
  Repeat,
  Swords,
  Trophy,
  Users,
} from "lucide-react";
import type { MatchFormat, TournamentFormat, TournamentInput } from "@courtflex/api";
import {
  ApiError,
  formatDateShort,
  formatMoney,
  formatTime,
  useCourtOptions,
  useCreateTournament,
} from "@courtflex/api";
import { Button, cn, Field, Input, Segmented, Select, Skeleton, Textarea, useToast } from "@courtflex/ui";
import { useClubContext } from "../../app/club-context";
import { PortalPage, PortalSection } from "../../shared/PageChrome";
import { NotFoundPage } from "../clubs/NotFoundPage";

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

/** The venue's wall-clock time in `tz` for a moment `days` from now, as a datetime-local value. */
function localIn(days: number, hour: number, tz: string) {
  const at = new Date(Date.now() + days * 86_400_000);
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
  return `${day}T${String(hour).padStart(2, "0")}:00`;
}

/** How far ahead of UTC `tz` is at that moment, in milliseconds. */
function zoneOffset(tz: string, at: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(at)
      .map((part) => [part.type, part.value]),
  );
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  return asUtc - at.getTime();
}

/** "2026-11-14T08:00" read as the venue's time → ISO. */
function fromLocal(value: string, tz: string) {
  if (!value) return "";
  const wall = Date.parse(`${value}:00Z`);
  return new Date(wall - zoneOffset(tz, new Date(wall))).toISOString();
}

/** The club's timezone, e.g. "Manila", for labels. */
const zoneLabel = (timeZone: string) => timeZone.split("/").pop()?.replace(/_/g, " ") ?? timeZone;

/**
 * Run a tournament at this venue: players register on its page, and when it
 * starts the draw is seeded by rating and every match is scored live.
 */
export function NewTournamentPage() {
  const { club, can } = useClubContext();
  const create = useCreateTournament();
  const navigate = useNavigate();
  const toast = useToast();
  const tz = club.timezone;
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [matchType, setMatchType] = useState<"singles" | "doubles">("doubles");
  const [format, setFormat] = useState<TournamentFormat>("single_elimination");
  const [game, setGame] = useState<MatchFormat>({ target: 11, win_by: 2, best_of: 1, scoring: "side_out" });
  const [startsAt, setStartsAt] = useState(() => localIn(7, 8, tz));
  const [closesAt, setClosesAt] = useState(() => localIn(5, 20, tz));
  const [capacity, setCapacity] = useState("8");
  const [fee, setFee] = useState("0");
  const [pools, setPools] = useState("2");
  const [courtIds, setCourtIds] = useState<string[]>([]);
  const err = create.error instanceof ApiError ? create.error : null;

  const startIso = fromLocal(startsAt, tz);
  const closeIso = fromLocal(closesAt, tz);
  const endIso = useMemo(
    () => (startIso ? new Date(new Date(startIso).getTime() + 8 * 3_600_000).toISOString() : ""),
    [startIso],
  );
  const courts = useCourtOptions(club.id, startIso || undefined, endIso || undefined);

  if (!can("manageOpenPlay"))
    return <NotFoundPage message="Your role can't run tournaments at this venue." />;
  if (club.read_only)
    return <NotFoundPage message="This venue is read-only, so new tournaments can't be started." />;

  const noun = matchType === "doubles" ? "teams" : "players";
  const fieldSize = capacity ? `${capacity} ${noun}` : "Not set";

  const submit = () => {
    const input: TournamentInput = {
      host: { type: "venue", id: club.id },
      name: name.trim(),
      description: description.trim(),
      match_type: matchType,
      format,
      game,
      venue_id: club.id,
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
        navigate("..", { relative: "path" });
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
      "court_ids",
    ].some((key) => err.field(key));

  return (
    <PortalPage>
      <Link
        to=".."
        relative="path"
        className="tap inline-flex items-center gap-1 text-sm font-semibold text-line-dim transition-colors hover:text-line"
      >
        <ChevronLeft className="size-4" aria-hidden />
        Tournaments
      </Link>

      <section className="app-hero mt-3" aria-labelledby="new-tournament-heading">
        <div className="relative z-10 p-5 sm:p-7">
          <span className="inline-flex h-6 items-center gap-1.5 rounded-full border border-ball/25 bg-ball/8 px-2.5 text-[0.62rem] font-bold tracking-[0.12em] text-accent uppercase">
            <Award className="size-3.5" aria-hidden />
            Competition at your venue
          </span>
          <h1
            id="new-tournament-heading"
            className="mt-4 text-3xl leading-[1.04] font-extrabold tracking-[-0.04em] sm:text-4xl"
          >
            Run a tournament
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-line/75">
            Players register on its page. When you start it, the draw is seeded by rating and every match is
            scored live.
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
          <PortalSection
            id="basics"
            title="The basics"
            description="Name it and tell players what to expect."
            icon={FileText}
            bodyClassName="flex flex-col gap-5"
          >
            <Field label="Name" error={err?.field("name")}>
              {(p) => (
                <Input
                  {...p}
                  maxLength={80}
                  placeholder={`${club.name} Doubles Open`}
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
          </PortalSection>

          <PortalSection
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
          </PortalSection>

          <PortalSection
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
          </PortalSection>

          <PortalSection
            id="schedule"
            title="Schedule"
            description={`All times are venue local (${zoneLabel(tz)}).`}
            icon={CalendarClock}
            bodyClassName="flex flex-col gap-5"
          >
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Starts" hint={`${zoneLabel(tz)} time.`} error={err?.field("starts_at")}>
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
          </PortalSection>

          <PortalSection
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
              {courts.isPending ? (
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
          </PortalSection>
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
                  {startIso ? formatDateShort(startIso, tz) : "Starts not set"}
                </p>
                <p className="mt-0.5 text-xs text-line-dim">
                  {startIso ? `${formatTime(startIso, tz)} · ${zoneLabel(tz)} time` : "Pick a start time"}
                </p>
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-line-dim">
                  <MapPin className="size-3.5 shrink-0" aria-hidden />
                  <span className="min-w-0 truncate">
                    {club.name} · {club.city}
                  </span>
                </p>
              </div>

              <dl className="mt-3 divide-y divide-line/8 border-t border-line/10 text-sm">
                <PreviewRow label="Closes">
                  {closeIso ? `${formatDateShort(closeIso, tz)} · ${formatTime(closeIso, tz)}` : "Not set"}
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
    </PortalPage>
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
