import { useMemo, useState } from "react";
import { Link } from "react-router";
import type { MatchSummary, PersonRef } from "@courtflex/api";
import { formatDateShort, useVenueMatches } from "@courtflex/api";
import { ArrowRight, MapPin, Search, Swords, X } from "lucide-react";
import { cn, EmptyState, ErrorState, Input, PageHeader, PaginationBar, Skeleton, usePagination } from "@courtflex/ui";
import { useClubContext } from "../../app/club-context";
import { PortalEyebrow, PortalPage, portalPrimaryLink } from "../../shared/PageChrome";

const names = (team: PersonRef[]) => team.map((p) => p.name).join(" & ");

const statusText: Record<MatchSummary["status"], string> = {
  scheduled: "Ready to start",
  in_progress: "Live",
  awaiting_confirmation: "Waiting for confirmation",
  completed: "Final",
  disputed: "Disputed",
  voided: "Void",
};

const statusTone: Record<MatchSummary["status"], string> = {
  scheduled: "border-line/20 bg-court-raised/35 text-line-dim",
  in_progress: "border-signal-red/30 bg-signal-red/10 text-signal-red",
  awaiting_confirmation: "border-signal-amber/30 bg-signal-amber/10 text-signal-amber",
  completed: "border-field/30 bg-field/10 text-success",
  disputed: "border-signal-amber/30 bg-signal-amber/10 text-signal-amber",
  voided: "border-line/10 bg-court-deep/30 text-line-dim",
};

/**
 * Matches on this venue's courts, live first. Starting one and keeping score
 * happen in the portal: the venue's staff run games on its courts, and the
 * player app is where players follow along.
 */
export function MatchesPage() {
  const { club } = useClubContext();
  const q = useVenueMatches(club.id);
  const rows = q.data ?? [];
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "in_progress" | "awaiting_confirmation" | "completed">("all");

  const searchedRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return rows;
    return rows.filter((m) =>
      [
        ...m.teams[0].map((p) => p.name),
        ...m.teams[1].map((p) => p.name),
        m.court?.name,
        m.session?.title,
        m.tournament?.name,
        m.scorer?.name,
        m.match_type,
        m.category,
        m.score,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(term),
    );
  }, [rows, search]);

  const live = rows.filter((m) => m.status === "in_progress").length;
  const waiting = rows.filter((m) => m.status === "awaiting_confirmation").length;
  const finished = rows.filter((m) => m.status === "completed").length;

  const visible =
    statusFilter === "all" ? searchedRows : searchedRows.filter((m) => m.status === statusFilter);
  const pagination = usePagination(visible, 12);

  return (
    <PortalPage>
      <PageHeader
        eyebrow={<PortalEyebrow icon={Swords}>Live from your courts</PortalEyebrow>}
        title="Matches"
        description="Games scored on your courts, sorted newest first. To score an open play game, use 'Score this game' on its court in the session."
        actions={
          <Link to="new" className={portalPrimaryLink}>
            <Swords className="size-4" aria-hidden />
            New match on a court
          </Link>
        }
      />

      {q.data && rows.length > 0 && (
        <div className="app-card mt-6 grid grid-cols-3 divide-x divide-line/10 overflow-hidden">
          <MatchCount label="Live now" value={live} live={live > 0} />
          <MatchCount label="Awaiting result" value={waiting} />
          <MatchCount label="Finished" value={finished} />
        </div>
      )}

      {q.data && rows.length > 0 && (
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-line-dim"
              aria-hidden="true"
            />
            <Input
              type="search"
              aria-label="Search venue matches"
              placeholder="Live search by player, court, session, or scorer..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11 pr-10 pl-10"
            />
            {search.trim().length > 0 && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-1.5 grid size-8 -translate-y-1/2 place-items-center rounded-full text-line-dim transition hover:bg-court-raised hover:text-line"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter matches by status">
            {(
              [
                { value: "all", label: "All" },
                { value: "in_progress", label: "Live" },
                { value: "awaiting_confirmation", label: "Awaiting" },
                { value: "completed", label: "Final" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={cn(
                  "h-9 rounded-full border px-3 text-xs font-semibold transition",
                  statusFilter === opt.value
                    ? "border-ball/45 bg-ball/12 text-accent"
                    : "border-line/15 text-line-dim hover:border-line/30 hover:text-line",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-5">
        {q.isPending ? (
          <div className="grid gap-3 xl:grid-cols-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-44 rounded-lg" />
            ))}
          </div>
        ) : q.error ? (
          <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No matches on your courts yet"
            body="When a game is scored on one of your courts, it shows here, live."
          />
        ) : visible.length === 0 ? (
          <div className="app-panel flex flex-col items-start gap-2 p-5 text-sm text-line-dim">
            <p className="font-semibold text-line">
              {search.trim() ? `No matches matched "${search.trim()}"` : "No matches in this filter."}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setStatusFilter("all");
              }}
              className="text-xs font-semibold text-accent hover:underline"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <>
            <ul className="grid gap-3 xl:grid-cols-2">
              {(pagination.pageItems ?? []).map((m) => (
                <li key={m.id} className="min-w-0">
                  <MatchCard m={m} timeZone={club.timezone} />
                </li>
              ))}
            </ul>
            <PaginationBar
              page={pagination.page}
              totalItems={pagination.totalItems}
              pageSize={pagination.pageSize}
              onPageChange={pagination.setPage}
              itemLabel="matches"
            />
          </>
        )}
      </div>
    </PortalPage>
  );
}

function MatchCount({ label, value, live }: { label: string; value: number; live?: boolean }) {
  return (
    <div className="min-w-0 px-3 py-3.5 sm:px-5">
      <p className="flex items-center gap-1.5 truncate text-[0.6rem] font-bold tracking-[0.12em] text-line-dim uppercase">
        {live && <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-signal-red" aria-hidden />}
        {label}
      </p>
      <p
        className={cn("mt-1 text-2xl leading-none font-extrabold font-condensed", live && "text-signal-red")}
      >
        {value}
      </p>
    </div>
  );
}

function MatchCard({ m, timeZone }: { m: MatchSummary; timeZone: string }) {
  return (
    <Link to={m.id} className="app-card app-card-hover group flex h-full flex-col overflow-hidden p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={cn(
            "inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-[0.66rem] font-bold",
            statusTone[m.status],
          )}
        >
          {m.status === "in_progress" && (
            <span className="size-1.5 animate-pulse rounded-full bg-current" aria-hidden />
          )}
          {statusText[m.status]}
        </span>
        <span className="text-xs text-line-dim">
          {m.match_type}, {m.category}
          {m.ended_at ? ` · ${formatDateShort(m.ended_at, timeZone)}` : ""}
        </span>
      </div>

      <div className="mt-4 grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0 space-y-1">
          <p className={cn("truncate text-lg font-bold tracking-[-0.02em]", m.winner === 0 && "text-success")}>
            {names(m.teams[0])}
          </p>
          <p className="text-[0.62rem] font-bold tracking-[0.16em] text-line-dim/70 uppercase">versus</p>
          <p className={cn("truncate text-lg font-bold tracking-[-0.02em]", m.winner === 1 && "text-accent")}>
            {names(m.teams[1])}
          </p>
        </div>
        <p className="text-3xl leading-none font-extrabold font-condensed tabular-nums">{m.score || "–"}</p>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/10 pt-3 text-xs text-line-dim">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <MapPin className="size-3.5 shrink-0 text-success" aria-hidden />
          <span className="truncate">
            {m.court?.name ?? "No court"}
            {m.session ? ` · ${m.session.title}` : ""}
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5 font-semibold text-line-dim transition-colors group-hover:text-accent">
          Scored by {m.scorer.name}
          <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </span>
      </div>
    </Link>
  );
}
