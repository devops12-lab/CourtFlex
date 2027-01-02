import { Fragment, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowDown, ArrowRight, ArrowUp, ChevronDown, Crown, Minus, Search, Trophy } from "lucide-react";
import type { Leaderboard, MatchType, RankingArea, RankingEntry, RankingScope } from "@courtflex/api";
import { ApiError, useLeaderboard, useMe, useRankingAreas, pagePath } from "@courtflex/api";
import { cn, EmptyState, ErrorState, Input, PageHeader, Segmented, Skeleton } from "@courtflex/ui";
import { PlayerAvatar } from "../../components/PlayerAvatar";

/** The levels a place can be searched at: any barangay, city or province in the country. */
const areaLevels = ["barangay", "city", "province"] as const;

/** The heading each run of the list sits under, so the three levels never mix. */
const groupLabels: Record<(typeof areaLevels)[number], string> = {
  barangay: "Barangays",
  city: "Cities",
  province: "Provinces",
};

/** How many places from each level the open list shows before it asks for a search. */
const PLACES_PER_LEVEL = 30;

/** How many places per level the server returns for a search (see CompetitionView). */
const SEARCH_RESULTS = 25;

interface Place {
  scope: RankingScope;
  id: string | null;
  name: string;
}

/**
 * One search box for the whole country. Opening it lists the places that already have a
 * board, plus the country and the (not yet open) global board; typing searches every
 * barangay, city and province in the PSGC tree, so a board nobody plays on yet is still
 * one search away and the list never has to hold 40,000 names at once.
 */
function LocationPicker({
  areas,
  current,
  loading,
  homes,
  onChoose,
}: {
  areas: RankingArea[];
  current: Place | null;
  loading: boolean;
  homes: string[];
  onChoose: (place: Place) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  // The text that was searched, one pause in typing behind the box itself.
  const [typed, setTyped] = useState("");
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  // A press anywhere else closes the list, like a native picker.
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [open]);

  // Wait for a pause, then let the server search the country; two letters is the floor.
  useEffect(() => {
    const t = setTimeout(() => {
      setTyped(query.trim());
      setActive(0);
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  const searching = typed.length >= 2;
  // The same query key the page uses for the places that have a board, so it stays one request.
  const found = useRankingAreas("all", searching ? typed : undefined);
  const busy = searching && (found.isPending || found.isFetching);
  const results = searching ? (found.data ?? []) : typed === "" ? areas : [];

  const matches = (text: string) => !typed || text.toLowerCase().includes(typed.toLowerCase());

  // One block per level: country and global first, then barangays, cities and provinces.
  const groups: Array<{ label: string; places: Place[] }> = [];
  const everywhere = (
    [
      { scope: "country", id: null, name: "Philippines" },
      { scope: "global", id: null, name: "Global" },
    ] as Place[]
  ).filter((p) => matches(p.name));
  if (everywhere.length > 0) groups.push({ label: "Everywhere", places: everywhere });
  for (const level of areaLevels) {
    const here = results.filter((a) => a.scope === level);
    const places: Place[] = (searching ? here : here.slice(0, PLACES_PER_LEVEL)).map((area) => ({
      scope: level,
      id: area.id,
      name: area.name,
    }));
    if (places.length > 0) groups.push({ label: groupLabels[level], places });
  }
  // Where each block starts in the flat list the keyboard walks.
  let seen = 0;
  const blocks = groups.map((group) => {
    const at = seen;
    seen += group.places.length;
    return { ...group, at };
  });
  const places = groups.flatMap((group) => group.places);
  const shown = places.length - everywhere.length;
  // A level that comes back full was cut off server-side: there are more matches to type for.
  const capped =
    searching &&
    areaLevels.some((level) => results.filter((a) => a.scope === level).length >= SEARCH_RESULTS);
  const isCurrent = (p: Place) => current?.scope === p.scope && (current?.id ?? null) === p.id;

  const choose = (place: Place) => {
    onChoose(place);
    setOpen(false);
    setQuery("");
    setTyped("");
    setActive(0);
  };

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "Enter") {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, places.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && places[active]) {
      e.preventDefault();
      choose(places[active]);
    }
  };

  return (
    <div ref={box} className="relative flex max-w-md flex-col gap-2">
      <label htmlFor="rank-location" className="text-sm font-semibold text-line">
        Where
      </label>
      <div className="relative">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-line-dim"
        />
        <Input
          id="rank-location"
          role="combobox"
          aria-expanded={open}
          aria-controls="rank-location-list"
          aria-autocomplete="list"
          aria-activedescendant={open && places[active] ? `rank-place-${active}` : undefined}
          autoComplete="off"
          enterKeyHint="search"
          className="pr-10 pl-10"
          placeholder={loading ? "Loading locations…" : "Search any barangay, city or province"}
          value={open ? query : (current?.name ?? "")}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onFocus={() => {
            setOpen(true);
            setQuery("");
            setTyped("");
          }}
          onKeyDown={onKey}
        />
        <ChevronDown
          aria-hidden
          className={cn(
            "pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-line-dim transition-transform",
            open && "rotate-180",
          )}
        />
        {open && (
          <ul
            id="rank-location-list"
            role="listbox"
            aria-label="Locations"
            className="absolute top-full z-30 mt-1 max-h-80 w-full overflow-auto rounded-xl border border-line/20 bg-court-surface p-1 shadow-2xl max-sm:top-auto max-sm:bottom-full max-sm:z-40 max-sm:mt-0 max-sm:mb-1 max-sm:max-h-[min(20rem,40dvh)]"
          >
            {busy && (
              <li aria-hidden className="px-3 py-2 text-xs text-line-dim">
                Searching…
              </li>
            )}
            {places.length === 0 && !busy && (
              <li className="px-3 py-6 text-center text-sm text-line-dim">
                {typed.length === 1
                  ? "Keep typing — two letters or more."
                  : `No location matches “${typed}”.`}
              </li>
            )}
            {blocks.map((group, g) => (
              <Fragment key={group.label}>
                {g > 0 && <li aria-hidden className="my-1 border-t border-line/10" />}
                <li
                  aria-hidden
                  className="px-3 pt-2 pb-1 text-2xs font-bold tracking-[0.14em] text-line-dim uppercase"
                >
                  {group.label}
                </li>
                {group.places.map((p, j) => {
                  const i = group.at + j;
                  return (
                    <li
                      key={`${p.scope}-${p.id ?? "all"}`}
                      id={`rank-place-${i}`}
                      role="option"
                      tabIndex={-1}
                      aria-selected={isCurrent(p)}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => choose(p)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          choose(p);
                        }
                      }}
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-sm",
                        i === active ? "bg-court-raised/70 text-line" : "text-line-dim",
                        isCurrent(p) && "text-accent",
                      )}
                    >
                      <span className="min-w-0 truncate">{p.name}</span>
                      {p.id && homes.includes(p.id) && (
                        <span className="shrink-0 text-xs text-line-dim">home</span>
                      )}
                    </li>
                  );
                })}
              </Fragment>
            ))}
            {!typed && shown > 0 && (
              <li aria-hidden className="border-t border-line/10 px-3 py-2 text-2xs text-line-dim">
                {shown} place{shown === 1 ? "" : "s"} shown — type to search every barangay, city and
                province.
              </li>
            )}
            {capped && (
              <li aria-hidden className="border-t border-line/10 px-3 py-2 text-2xs text-line-dim">
                More places match — keep typing to narrow the list.
              </li>
            )}
          </ul>
        )}
      </div>
    </div>
  );
}

/**
 * Leaderboards: one rating per player per format, filtered by where players
 * live. Open to everyone; the address keeps the format, level and area.
 */
export function RankingsPage() {
  const [params, setParams] = useSearchParams();
  const type = (params.get("type") ?? "doubles") as MatchType;
  const me = useMe();
  // Players start on their city; visitors (no home) on the country.
  const scope = (params.get("scope") ?? (me.data ? "city" : "country")) as RankingScope;
  const area = params.get("area") ?? undefined;
  const set = (next: Record<string, string | null>) =>
    setParams(
      () => {
        const p = new URLSearchParams(window.location.search);
        for (const [k, v] of Object.entries(next)) {
          if (v === null) p.delete(k);
          else p.set(k, v);
        }
        return p;
      },
      { replace: true },
    );

  const q = useLeaderboard({ type, scope, area });
  // The places that already have a board, shown before anyone types.
  const areas = useRankingAreas("all");
  // The place just picked, so the box names it while the new board is still loading.
  const [picked, setPicked] = useState<Place | null>(null);
  // Visitors (no home area) need to pick one below country level.
  const needsArea = !area && scope !== "country" && scope !== "global" && q.error;
  // What the picker shows: the picked place while it matches the address, else the board's own area.
  const pickedHere = picked !== null && picked.scope === scope && (picked.id ?? null) === (area ?? null);
  const selected: Place | null = pickedHere
    ? picked
    : ((area ? areas.data?.find((a) => a.id === area) : undefined) ?? q.data?.area ?? null);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-7">
      <PageHeader
        eyebrow="The ladder"
        title="Rankings"
        description={`One rating per player for singles and one for doubles, ranked where they live. Players with fewer than ${q.data?.minimum_matches ?? 5} confirmed competitive matches carry a provisional badge.`}
        actions={
          me.data ? (
            <Link
              to="/players/me"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-line/25 bg-court-raised/45 px-5 text-sm font-semibold transition hover:border-line/40 hover:bg-court-raised"
            >
              My stats
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          ) : undefined
        }
      />

      <div className="app-card flex flex-col gap-5 p-4 sm:p-6">
        <div className="flex flex-col gap-4 border-b border-line/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 flex-1">
            <LocationPicker
              areas={areas.data ?? []}
              current={selected}
              loading={areas.isPending}
              homes={q.data?.my_areas.map((a) => a.id) ?? []}
              onChoose={(place) => {
                setPicked(place);
                set({ scope: place.scope, area: place.id });
              }}
            />
          </div>
          <Segmented
            label="Format"
            value={type}
            onChange={(t) => set({ type: t })}
            options={[
              { value: "doubles", label: "Doubles" },
              { value: "singles", label: "Singles" },
            ]}
            className="w-full sm:w-64"
          />
        </div>
        {needsArea ? (
          <p className="rounded-2xl border border-line-faint p-6 text-line-dim">
            Search for a barangay, city or province above to see its board.
          </p>
        ) : q.isPending ? (
          <Skeleton className="h-96 rounded-2xl" />
        ) : q.error instanceof ApiError && q.error.status === 404 ? (
          <EmptyState
            title="No rankings here yet"
            body="A board appears once players from this area have official results. Try another area above."
          />
        ) : q.error ? (
          <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
        ) : (
          <Board b={q.data} />
        )}
      </div>
    </div>
  );
}

function winRateOf(wins: number, losses: number): number | null {
  const total = wins + losses;
  return total > 0 ? Math.round((wins / total) * 100) : null;
}

function Board({ b }: { b: Leaderboard }) {
  const label = b.type === "singles" ? "singles" : "doubles";
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-2xs font-bold tracking-[0.14em] text-accent uppercase">
            {b.area.scope} leaderboard
          </p>
          <h2 className="mt-0.5 text-2xl font-extrabold tracking-[-0.025em] sm:text-3xl">{b.area.name}</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-ball/25 bg-ball/10 px-3 py-1 text-accent">
            <Trophy className="size-3.5" aria-hidden />
            {b.ranked.length} ranked
          </span>
          <span className="rounded-full border border-line/12 bg-court-deep/40 px-3 py-1 text-line-dim capitalize">
            {label}
          </span>
        </div>
      </div>
      {b.me && <MyPosition me={b.me} min={b.minimum_matches} area={b.area.name} />}
      <Podium entries={b.ranked.slice(0, 3)} />
      {b.ranked.length === 0 && (
        <p className="rounded-2xl border border-line-faint p-6 text-line-dim">
          No players are listed in this area yet. Play competitive matches or pick another location above.
        </p>
      )}
      {b.ranked.length > 3 && (
        <section aria-labelledby="full-standings" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h3 id="full-standings" className="text-xs font-bold tracking-[0.16em] text-line-dim uppercase">
              Full standings
            </h3>
            <p className="text-xs text-line-dim">Ranks 4–{b.ranked.length}</p>
          </div>
          <ol
            aria-label={`${b.area.name} ${label} rankings, rank 4 onward`}
            className="flex flex-col gap-1.5"
          >
            {b.ranked.slice(3).map((e) => (
              <Row key={e.player.id} e={e} mine={e.player.id === b.me?.player.id} />
            ))}
          </ol>
        </section>
      )}
      {b.provisional.length > 0 && (
        <details className="rounded-2xl border border-line/12 bg-court-deep/25 p-4">
          <summary className="cursor-pointer font-semibold">
            Not ranked yet ({b.provisional.length})
            <span className="ml-2 text-sm font-normal text-line-dim">
              fewer than {b.minimum_matches} rated {label} matches
            </span>
          </summary>
          <ul className="mt-3 divide-y divide-line/10">
            {b.provisional.map((e) => (
              <li key={e.player.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <Link
                  to={pagePath("players", e.player.id)}
                  className="flex min-w-0 items-center gap-2.5 font-semibold hover:text-accent"
                >
                  <PlayerAvatar
                    name={e.player.name}
                    src={e.player.avatar_url}
                    style={e.player.avatar_style}
                    frame={e.player.avatar_frame}
                    size="sm"
                  />
                  <span className="truncate">{e.player.name}</span>
                </Link>
                <span className="shrink-0 text-right text-line-dim">
                  <span className="text-base font-condensed text-line tabular-nums">{e.rating}</span>
                  <span className="ml-2 rounded-full border border-line/12 bg-court-raised/50 px-2 py-0.5 text-xs">
                    {b.minimum_matches - e.games} more
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

const podiumTiers = {
  1: {
    placement: "col-start-2",
    pedestal: "h-20 border-ball/35 from-ball/25 via-ball/12 to-ball/5 sm:h-24",
    rankText: "text-3xl text-accent sm:text-4xl",
    badge: "border-ball/40 bg-ball/20 text-accent",
    label: "1st",
  },
  2: {
    placement: "col-start-1",
    pedestal: "h-14 border-slate-300/30 from-slate-300/18 via-slate-400/8 to-transparent sm:h-16",
    rankText: "text-2xl text-slate-200 sm:text-3xl",
    badge: "border-slate-300/35 bg-slate-300/15 text-slate-200",
    label: "2nd",
  },
  3: {
    placement: "col-start-3",
    pedestal: "h-10 border-amber-600/35 from-amber-600/20 via-amber-700/8 to-transparent sm:h-12",
    rankText: "text-xl text-amber-400 sm:text-2xl",
    badge: "border-amber-500/35 bg-amber-600/15 text-amber-300",
    label: "3rd",
  },
} as const;

function Podium({ entries }: { entries: RankingEntry[] }) {
  const slots = [
    { rank: 1 as const, entry: entries[0] ?? null },
    { rank: 2 as const, entry: entries[1] ?? null },
    { rank: 3 as const, entry: entries[2] ?? null },
  ];
  return (
    <section
      aria-label="Top three leaderboard positions"
      className="relative overflow-hidden rounded-[28px] border border-line/15 bg-linear-to-b from-court-surface/95 via-court-deep/80 to-court-deep/95 px-2 pt-11 sm:px-6 sm:pt-14"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,rgb(5_150_105/0.2),transparent_68%)]"
      />
      <div className="relative grid grid-cols-3 items-end gap-2 sm:gap-5">
        {slots.map(({ rank, entry }) => (
          <PodiumPlayer key={rank} rank={rank} entry={entry} />
        ))}
      </div>
    </section>
  );
}

function PodiumPlayer({ rank, entry }: { rank: 1 | 2 | 3; entry: RankingEntry | null }) {
  const first = rank === 1;
  const tier = podiumTiers[rank];
  const wr = entry ? winRateOf(entry.wins, entry.losses) : null;
  const content = (
    <>
      <span className="relative mb-3 inline-flex shrink-0">
        {first && entry && (
          <Crown
            aria-hidden
            className="absolute -top-6 left-1/2 z-10 size-7 -translate-x-1/2 -rotate-6 text-accent drop-shadow-[0_4px_12px_rgb(5_150_105/0.55)] sm:-top-8 sm:size-9"
            fill="currentColor"
          />
        )}
        {entry ? (
          <PlayerAvatar
            name={entry.player.name}
            src={entry.player.avatar_url}
            style={entry.player.avatar_style}
            frame={entry.player.avatar_frame}
            size={first ? "lg" : "md"}
            className={cn(first && "sm:size-24")}
          />
        ) : (
          <span className="grid size-12 place-items-center rounded-full border-2 border-dashed border-line/15 bg-transparent text-sm text-line-dim/50 sm:size-16">
            ?
          </span>
        )}
        {entry && (
          <span
            className={cn(
              "absolute -bottom-1.5 left-1/2 -translate-x-1/2 rounded-full border px-2 py-0.5 text-2xs font-extrabold tracking-wide shadow-sm backdrop-blur-sm",
              tier.badge,
            )}
          >
            #{rank}
          </span>
        )}
      </span>
      <span
        className={cn(
          "mt-1.5 w-full truncate font-bold transition-colors group-hover:text-accent",
          first ? "text-sm text-line sm:text-base" : "text-xs text-line/85 sm:text-sm",
          !entry && "font-medium text-line-dim italic group-hover:text-line-dim/70",
        )}
      >
        {entry?.player.name ?? "Open spot"}
      </span>
      {entry?.player.city && (
        <span className="hidden max-w-full truncate text-2xs text-line-dim sm:block">
          {entry.player.city.replace(/^City of /, "")}
        </span>
      )}
      <span
        className={cn(
          "mt-0.5 font-extrabold font-condensed tabular-nums",
          first ? "text-2xl text-accent sm:text-3xl" : "text-lg text-line/90 sm:text-2xl",
          !entry && "font-semibold text-line-dim/50",
        )}
      >
        {entry?.rating ?? "—"}
      </span>
      <span className="mt-1 hidden items-center gap-1.5 text-2xs text-line-dim tabular-nums sm:inline-flex">
        {entry ? (
          <>
            <span>
              {entry.wins}–{entry.losses}
            </span>
            {wr !== null ? (
              <span className="rounded-full bg-field/12 px-1.5 py-0.5 text-2xs font-bold text-success">
                {wr}% WR
              </span>
            ) : entry.provisional ? (
              <span className="rounded-full border border-line/15 bg-court-raised/60 px-1.5 py-0.5 text-2xs font-semibold text-line-dim">
                Provisional
              </span>
            ) : null}
          </>
        ) : (
          "Unclaimed"
        )}
      </span>
      <span
        className={cn(
          "mt-3 flex w-full items-center justify-center rounded-t-2xl border border-b-0 bg-linear-to-b px-1",
          tier.pedestal,
          !entry && "border-dashed border-line/10 from-transparent",
        )}
      >
        <span
          className={cn(
            "leading-none font-expanded font-extrabold",
            tier.rankText,
            !entry && "text-line-dim/40",
          )}
        >
          <span className="sr-only">Rank </span>
          {rank}
        </span>
      </span>
    </>
  );

  if (!entry)
    return (
      <div
        aria-label={`Rank ${rank}: open spot`}
        className={cn(
          "flex min-w-0 flex-col items-center justify-end rounded-t-2xl text-center opacity-70",
          tier.placement,
        )}
      >
        {content}
      </div>
    );

  return (
    <Link
      to={pagePath("players", entry.player.id)}
      aria-label={`Rank ${rank}: ${entry.player.name}`}
      className={cn(
        "group flex min-w-0 flex-col items-center justify-end rounded-t-2xl text-center transition-transform duration-200 outline-none hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ball/60",
        tier.placement,
      )}
    >
      {content}
    </Link>
  );
}

function MyPosition({ me, min, area }: { me: RankingEntry; min: number; area: string }) {
  const wr = winRateOf(me.wins, me.losses);
  const progress = Math.min(100, Math.round((me.games / Math.max(1, min)) * 100));
  return (
    <section
      aria-label="Your position"
      className="relative overflow-hidden rounded-2xl border border-ball/40 bg-linear-to-r from-ball/12 via-ball/6 to-court-raised/50 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <PlayerAvatar
            name={me.player.name}
            src={me.player.avatar_url}
            style={me.player.avatar_style}
            frame={me.player.avatar_frame}
            size="md"
          />
          <div className="min-w-0">
            {me.rank !== null ? (
              <div>
                <p className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-xs font-bold tracking-[0.12em] text-accent uppercase">Your rank</span>
                  <span className="text-3xl font-extrabold font-condensed text-line tabular-nums">
                    #{me.rank}
                  </span>
                  <span className="truncate text-sm text-line-dim">in {area}</span>
                  {me.provisional && (
                    <span className="rounded-full border border-line/15 bg-court-raised/60 px-2 py-0.5 text-2xs font-semibold text-line-dim">
                      Provisional
                    </span>
                  )}
                </p>
                {me.provisional && (
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1.5 w-28 overflow-hidden rounded-full bg-court-deep/70">
                      <div
                        className="h-full rounded-full bg-linear-to-r from-field to-ball transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold text-line-dim tabular-nums">
                      {me.games}/{min} confirmed
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div>
                <p className="text-sm font-bold text-line">
                  Unranked in {area}
                  <span className="ml-2 font-normal text-line-dim">
                    · {Math.max(0, min - me.games)} more confirmed{" "}
                    {min - me.games === 1 ? "match" : "matches"}
                  </span>
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <div className="h-1.5 w-32 overflow-hidden rounded-full bg-court-deep/70">
                    <div
                      className="h-full rounded-full bg-linear-to-r from-field to-ball transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-line-dim tabular-nums">
                    {me.games}/{min}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <p className="text-2xs font-bold tracking-[0.12em] text-line-dim uppercase">Rating</p>
            <p className="text-2xl font-extrabold font-condensed text-accent tabular-nums">{me.rating}</p>
          </div>
          <div className="h-8 w-px bg-line/12" aria-hidden />
          <div className="text-right">
            <p className="text-2xs font-bold tracking-[0.12em] text-line-dim uppercase">Record</p>
            <p className="flex items-center gap-1.5 text-sm font-bold text-line tabular-nums">
              {me.wins}–{me.losses}
              {wr !== null && (
                <span className="rounded-full bg-field/15 px-2 py-0.5 text-2xs font-bold text-success">
                  {wr}%
                </span>
              )}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function Row({ e, mine }: { e: RankingEntry; mine: boolean }) {
  const wr = winRateOf(e.wins, e.losses);
  return (
    <li
      aria-current={mine ? "true" : undefined}
      className={cn(
        "group grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border px-3 py-3 transition-all duration-150 sm:grid-cols-[3rem_minmax(0,1fr)_5.5rem_6.5rem_3.75rem] sm:gap-4 sm:px-4",
        mine
          ? "border-ball/45 bg-ball/10 shadow-[0_8px_24px_-16px_rgb(5_150_105/0.6)]"
          : "border-line/10 bg-court-deep/30 hover:border-line/25 hover:bg-court-raised/55",
      )}
    >
      <span className="inline-flex items-center justify-center text-lg font-bold font-condensed text-line-dim tabular-nums">
        #{e.rank}
      </span>
      <Link to={pagePath("players", e.player.id)} className="flex min-w-0 items-center gap-3">
        <PlayerAvatar
          name={e.player.name}
          src={e.player.avatar_url}
          style={e.player.avatar_style}
          frame={e.player.avatar_frame}
          size="sm"
        />
        <span className="min-w-0">
          <span className="flex items-center gap-1.5 truncate font-semibold text-line transition-colors group-hover:text-accent">
            <span className="truncate">{e.player.name}</span>
            {mine && (
              <span className="shrink-0 rounded-full bg-ball/20 px-2 py-0.5 text-2xs font-bold text-accent uppercase">
                You
              </span>
            )}
            {e.provisional && (
              <span className="shrink-0 rounded-full border border-line/15 bg-court-raised/55 px-1.5 py-0.5 text-2xs font-semibold text-line-dim">
                Provisional
              </span>
            )}
          </span>
          <span className="block truncate text-xs text-line-dim">
            {e.player.city?.replace(/^City of /, "") ?? ""}
            <span className="sm:hidden">
              {e.player.city ? " · " : ""}
              {e.wins}–{e.losses}
              {wr !== null ? ` (${wr}%)` : ""}
            </span>
          </span>
        </span>
      </Link>
      <span className="text-right text-xl font-extrabold font-condensed text-line tabular-nums">
        {e.rating}
      </span>
      <span className="hidden items-center justify-end gap-1.5 text-xs text-line-dim tabular-nums sm:flex">
        <span>
          {e.wins}–{e.losses}
        </span>
        {wr !== null && (
          <span className="rounded-full bg-field/12 px-1.5 py-0.5 text-2xs font-bold text-success">
            {wr}%
          </span>
        )}
      </span>
      <Movement m={e.movement} />
    </li>
  );
}

function Movement({ m }: { m: number | null }) {
  const base = "hidden items-center justify-end gap-0.5 text-xs font-bold tabular-nums sm:flex";
  if (m === null)
    return (
      <span
        className={cn(
          base,
          "justify-self-end rounded-full border border-ball/25 bg-ball/10 px-2 py-0.5 text-2xs text-accent",
        )}
        aria-label="New this week"
      >
        New
      </span>
    );
  if (m === 0)
    return (
      <span className={cn(base, "text-line-dim")} aria-label="No change this week">
        <Minus className="size-3.5" aria-hidden />
      </span>
    );
  return (
    <span
      className={cn(
        base,
        "justify-self-end rounded-full px-2 py-0.5",
        m > 0 ? "bg-field/12 text-success" : "bg-court-raised/70 text-line-dim",
      )}
      aria-label={m > 0 ? `Up ${m} this week` : `Down ${-m} this week`}
    >
      {m > 0 ? <ArrowUp className="size-3" aria-hidden /> : <ArrowDown className="size-3" aria-hidden />}
      {Math.abs(m)}
    </span>
  );
}
