import { useDeferredValue, useState } from "react";
import { ChevronLeft, ChevronRight, Search, Trophy } from "lucide-react";
import type { LeaderboardFilter, LeaderboardSort, StandingsEntry } from "@courtflex/api";
import { useSessionLeaderboard } from "@courtflex/api";
import { cn, Sheet, Skeleton } from "@courtflex/ui";
import { PlayerAvatar } from "./avatar/PlayerAvatar";
import { GroupBoardTable } from "./GroupBoardTable";

/** Gold, silver, bronze — then the plain rank for everyone else. */
const rankStyle = [
  "border-ball/25 bg-ball/10 text-accent",
  "border-line/20 bg-line/5 text-line",
  "border-signal-amber/25 bg-signal-amber/8 text-signal-amber",
];

const statusStyle: Record<string, string> = {
  waiting: "bg-signal-amber/15 text-signal-amber",
  playing: "bg-success/15 text-success",
  resting: "bg-line/10 text-line-dim",
  active: "bg-line/10 text-line-dim",
  completed: "bg-line/10 text-line-dim",
  withdrawn: "bg-signal-red/15 text-signal-red",
};

const FILTERS: Array<{ value: LeaderboardFilter; label: string }> = [
  { value: "all", label: "All participants" },
  { value: "winners", label: "Winners" },
  { value: "losses", label: "With losses" },
  { value: "playing", label: "Playing" },
  { value: "waiting", label: "Waiting" },
  { value: "qualified", label: "Qualified" },
  { value: "eliminated", label: "Eliminated" },
  { value: "withdrawn", label: "Withdrawn" },
];

const PER_PAGE = 25;

const winRate = (entry: StandingsEntry) => (entry.games > 0 ? Math.round(entry.win_pct) : 0);

/** A thin bar so the win rate reads at a glance, not only as a number. */
function WinRateBar({ pct }: { pct: number }) {
  return (
    <span className="flex items-center justify-end gap-1.5">
      <span className="h-1.5 w-10 overflow-hidden rounded-full bg-line/10" aria-hidden>
        <span
          className={cn("block h-full rounded-full", pct >= 50 ? "bg-success" : "bg-signal-amber")}
          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
        />
      </span>
      <span className="w-9 text-right text-xs font-bold tabular-nums">{pct > 0 ? `${pct}%` : "—"}</span>
    </span>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   Full leaderboard: every participant, with search, filters and pages.
   Lives in the right sidebar so the board stays measurable with 100 players.
   ═══════════════════════════════════════════════════════════════════════ */
export function LeaderboardSheet({
  sessionId,
  open,
  onClose,
}: {
  sessionId: string;
  open: boolean;
  onClose: () => void;
}) {
  const [filter, setFilter] = useState<LeaderboardFilter>("all");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<LeaderboardSort>("rank");
  const [page, setPage] = useState(1);
  const [boardName, setBoardName] = useState<string | null>(null);

  // Typing must not fire a request for every letter.
  const deferredSearch = useDeferredValue(search.trim());

  const board = useSessionLeaderboard(
    sessionId,
    { filter, search: deferredSearch, sort, page, per_page: PER_PAGE },
    open,
  );

  const entries = board.data?.entries ?? [];
  const meta = board.data?.meta;
  const groups = board.data?.groups ?? [];
  const group = groups.find((g) => g.name === boardName);

  const chooseFilter = (value: LeaderboardFilter) => {
    setFilter(value);
    setPage(1);
  };

  const chooseSort = (value: LeaderboardSort) => {
    setSort(value);
    setPage(1);
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      wide
      title="Leaderboard"
      description={
        meta
          ? `${meta.counts.all} registered ${meta.counts.all === 1 ? "player" : "players"}. A win scores ${meta.config.win_points} ${meta.config.win_points === 1 ? "point" : "points"}.`
          : "Every registered player, including those who have not played yet."
      }
    >
      {groups.length > 0 && (
        <BoardPicker groups={groups} chosen={group?.name ?? null} onChoose={setBoardName} />
      )}
      {group && <GroupBoardTable board={group} />}
      <div className={cn("flex flex-col gap-3", group && "hidden")}>
        {/* Search */}
        <label className="relative block">
          <span className="sr-only">Search players</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
            aria-hidden
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search a player"
            className="h-10 w-full rounded-full border border-line/15 bg-court-deep/40 pr-3 pl-9 text-sm placeholder:text-line-dim/70 focus-visible:border-ball focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ball"
          />
        </label>

        {/* Filters */}
        <div
          role="group"
          aria-label="Leaderboard filters"
          className="scrollbar-thin -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"
        >
          {FILTERS.map((f) => {
            const count = meta?.counts[f.value] ?? 0;
            const active = filter === f.value;
            return (
              <button
                key={f.value}
                type="button"
                aria-pressed={active}
                onClick={() => chooseFilter(f.value)}
                className={cn(
                  "flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-bold whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ball",
                  active
                    ? "border-line bg-line text-court-deep"
                    : "border-line/15 text-line-dim hover:bg-court-raised hover:text-line",
                )}
              >
                {f.label}
                <span className="tabular-nums opacity-70">{count}</span>
              </button>
            );
          })}
        </div>

        {/* Sort */}
        <label className="flex items-center gap-2 text-xs text-line-dim">
          <span className="font-bold tracking-[0.08em] uppercase">Sort</span>
          <select
            value={sort}
            onChange={(e) => chooseSort(e.target.value as LeaderboardSort)}
            className="h-9 flex-1 rounded-full border border-line/15 bg-court-deep/40 px-3 text-sm font-semibold text-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ball"
          >
            <option value="rank">Rank</option>
            <option value="points">Points</option>
            <option value="wins">Wins</option>
            <option value="losses">Losses</option>
            <option value="win_pct">Win rate</option>
            <option value="games">Matches played</option>
            <option value="name">Name</option>
          </select>
        </label>

        {board.isPending ? (
          <div className="flex flex-col gap-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-12 rounded-[10px]" />
            ))}
          </div>
        ) : board.error ? (
          <p className="rounded-[10px] border border-signal-red/30 bg-signal-red/10 px-3 py-2 text-sm text-signal-red">
            {board.error.message}
          </p>
        ) : entries.length === 0 ? (
          <p className="py-8 text-center text-sm text-line-dim">No players match this filter.</p>
        ) : (
          <>
            {/* Desktop table */}
            <table className="hidden w-full text-sm sm:table">
              <caption className="sr-only">Leaderboard, sorted by {meta?.sort ?? "rank"}</caption>
              <thead>
                <tr className="text-left">
                  {[
                    { key: null, label: "#", className: "w-10 pl-2" },
                    { key: "name" as const, label: "Player", className: "" },
                    { key: "games" as const, label: "GP", className: "w-12 text-center" },
                    { key: "wins" as const, label: "W", className: "w-12 text-center" },
                    { key: "losses" as const, label: "L", className: "w-12 text-center" },
                    { key: "points" as const, label: "Pts", className: "w-14 text-center" },
                    { key: "win_pct" as const, label: "Win%", className: "w-28 text-right pr-2" },
                  ].map((col) => (
                    <th
                      key={col.label}
                      scope="col"
                      className={cn(
                        "border-b border-line/10 py-2 text-2xs font-bold tracking-[0.12em] text-line-dim uppercase",
                        col.className,
                      )}
                    >
                      {col.key ? (
                        <button
                          type="button"
                          onClick={() => chooseSort(col.key!)}
                          className={cn(
                            "rounded px-1 py-0.5 transition-colors hover:text-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ball",
                            sort === col.key && "text-accent",
                          )}
                          aria-pressed={sort === col.key}
                        >
                          {col.label}
                        </button>
                      ) : (
                        col.label
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {entries.map((s) => (
                  <tr key={s.participant_id} className="border-b border-line/5 last:border-b-0">
                    <td className="py-2 pl-2">
                      <span
                        className={cn(
                          "inline-flex size-6 items-center justify-center rounded-full border text-xs font-extrabold font-condensed tabular-nums",
                          (s.rank ?? 99) <= 3 && s.rank
                            ? rankStyle[(s.rank ?? 1) - 1]
                            : "border-transparent text-line-dim",
                        )}
                      >
                        {s.rank ?? "—"}
                      </span>
                    </td>
                    <td className="max-w-[16rem] py-2 pr-2">
                      <div className="flex items-center gap-2.5">
                        <PlayerAvatar
                          name={s.player.name}
                          src={s.player.avatar_url}
                          style={s.player.avatar_style}
                          frame={s.player.avatar_frame}
                          size="sm"
                          className="size-7 text-2xs"
                        />
                        <span className="min-w-0 flex-1 truncate font-semibold" title={s.player.name}>
                          {s.player.name}
                        </span>
                        {s.status && (
                          <span
                            className={cn(
                              "shrink-0 rounded-full px-1.5 py-0.5 text-2xs font-bold tracking-[0.04em] uppercase",
                              statusStyle[s.status] ?? statusStyle.active,
                            )}
                          >
                            {s.status_label ?? s.status}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="text-center font-condensed text-line-dim tabular-nums">{s.games}</td>
                    <td className="text-center font-bold font-condensed text-success tabular-nums">
                      {s.wins}
                    </td>
                    <td className="text-center font-condensed text-line-dim tabular-nums">{s.losses}</td>
                    <td className="text-center font-bold font-condensed tabular-nums">{s.points ?? 0}</td>
                    <td className="pr-2">
                      <WinRateBar pct={winRate(s)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Phone cards */}
            <ul className="flex flex-col gap-1.5 sm:hidden">
              {entries.map((s) => (
                <li
                  key={s.participant_id}
                  className="flex items-center gap-2.5 rounded-[10px] border border-line/10 bg-court-deep/25 px-2.5 py-2"
                >
                  <span
                    className={cn(
                      "grid size-6 shrink-0 place-items-center rounded-full border text-[0.7rem] font-extrabold font-condensed tabular-nums",
                      (s.rank ?? 99) <= 3 && s.rank
                        ? rankStyle[(s.rank ?? 1) - 1]
                        : "border-transparent text-line-dim",
                    )}
                  >
                    {s.rank ?? "—"}
                  </span>
                  <PlayerAvatar
                    name={s.player.name}
                    src={s.player.avatar_url}
                    style={s.player.avatar_style}
                    frame={s.player.avatar_frame}
                    size="sm"
                    className="size-8 text-2xs"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold" title={s.player.name}>
                      {s.player.name}
                    </p>
                    <p className="mt-0.5 text-2xs text-line-dim">
                      <span className="tabular-nums">{s.games} GP</span> &middot;{" "}
                      <span className="font-semibold text-success tabular-nums">{s.wins}W</span>{" "}
                      <span className="tabular-nums">{s.losses}L</span>
                      {s.status === "withdrawn" && " · Withdrawn"}
                    </p>
                  </div>
                  <WinRateBar pct={winRate(s)} />
                </li>
              ))}
            </ul>
          </>
        )}

        {/* Pages */}
        {meta && meta.last_page > 1 && (
          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={meta.page <= 1}
              className="flex h-10 items-center gap-1 rounded-full border border-line/15 px-3 text-xs font-bold text-line-dim transition-colors hover:bg-court-raised hover:text-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ball disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="size-4" aria-hidden />
              Back
            </button>
            <span className="text-xs text-line-dim tabular-nums">
              Page {meta.page} of {meta.last_page}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(meta.last_page, p + 1))}
              disabled={meta.page >= meta.last_page}
              className="flex h-10 items-center gap-1 rounded-full border border-line/15 px-3 text-xs font-bold text-line-dim transition-colors hover:bg-court-raised hover:text-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ball disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
        )}

        {meta && meta.last_page > 1 && (
          <p className="text-center text-2xs text-line-dim">
            Showing {(meta.page - 1) * meta.per_page + 1}–{Math.min(meta.page * meta.per_page, meta.total)} of{" "}
            {meta.total}
          </p>
        )}
      </div>
    </Sheet>
  );
}

/** Everyone together, or one group's own standings. Groups never share a ranking. */
export function BoardPicker({
  groups,
  chosen,
  onChoose,
  hideAll = false,
}: {
  groups: Array<{ name: string }>;
  chosen: string | null;
  onChoose: (name: string | null) => void;
  hideAll?: boolean;
}) {
  return (
    <div role="group" aria-label="Standings" className="mb-3 flex flex-wrap gap-1.5">
      {[...(hideAll ? [] : [null]), ...groups.map((g) => g.name)].map((name) => (
        <button
          key={name ?? "all"}
          type="button"
          aria-pressed={chosen === name}
          onClick={() => onChoose(name)}
          className={cn(
            "min-h-9 rounded-full border px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ball",
            chosen === name
              ? "border-ball/60 bg-ball/12 text-accent"
              : "border-line/15 text-line-dim hover:border-line/35",
          )}
        >
          {name ?? "Whole session"}
        </button>
      ))}
    </div>
  );
}

/** The sidebar trigger. The board itself only loads when it opens. */
export function LeaderboardButton({ total, onOpen }: { total: number; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="app-card flex min-h-12 min-w-0 items-center gap-2 px-3 py-2.5 text-left transition-colors hover:bg-court-raised/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ball active:scale-[0.99] sm:gap-3 sm:px-3.5"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-full border border-ball/25 bg-ball/10 text-accent max-[24rem]:hidden">
        <Trophy className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">Leaderboard</span>
        <span className="block truncate text-xs text-line-dim">
          {total} {total === 1 ? "player" : "players"}
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-line-dim" aria-hidden />
    </button>
  );
}
