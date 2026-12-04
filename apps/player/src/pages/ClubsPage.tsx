import { useState } from "react";
import { Link } from "react-router";
import { Plus, Search, Sparkles, UsersRound, X } from "lucide-react";
import { useClubDirectory, useMe } from "@courtflex/api";
import { EmptyState, ErrorState, Input, PageHeader, Select, Skeleton } from "@courtflex/ui";
import { ClubCard } from "@courtflex/features";

/** Find a club: a player community to join and play with. Venues are under Courts. */
export function ClubsPage() {
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const me = useMe();
  const canStart = !!me.data?.can_start_club;
  const all = useClubDirectory({});
  const clubs = useClubDirectory({ search, city, type: "community" });
  const cities = [...new Set((all.data ?? []).map((c) => c.city))].sort();
  const total = all.data?.filter((c) => c.type === "community").length;
  const filtered = !!search || !!city;

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        eyebrow={
          <>
            <Sparkles className="size-3.5" aria-hidden /> Find your people
          </>
        }
        title="Clubs"
        description="Groups of players who play together, post sessions and make the sport feel local."
        actions={
          canStart ? (
            <Link
              to="/organizer/clubs/new"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-line/25 bg-court-raised/45 px-5 text-sm font-semibold transition hover:border-line/40 hover:bg-court-raised"
            >
              <Plus className="size-4" aria-hidden />
              Start a club
            </Link>
          ) : undefined
        }
      />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 rounded-2xl border border-line/10 bg-court-surface/45 px-4 py-3 text-xs text-line-dim">
        <span className="inline-flex items-center gap-2 font-semibold text-line">
          <UsersRound className="size-3.5 text-accent" aria-hidden />
          {total === undefined
            ? "Loading the club directory"
            : `${total} player ${total === 1 ? "club" : "clubs"}`}
        </span>
        <span>Play locally. Join a club.</span>
      </div>

      <section aria-labelledby="find-club-h" className="app-card mt-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[0.64rem] font-bold tracking-[0.14em] text-line-dim uppercase">
              Club directory
            </p>
            <h2 id="find-club-h" className="mt-1 text-lg font-bold tracking-[-0.02em]">
              Find a club near you
            </h2>
          </div>
          {filtered && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setCity("");
              }}
              className="inline-flex h-11 items-center gap-1 rounded-full border border-line/15 px-3 text-xs font-semibold text-line-dim transition hover:border-line/30 hover:text-line"
            >
              <X className="size-3" aria-hidden />
              Clear filters
            </button>
          )}
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
              aria-hidden
            />
            <Input
              aria-label="Search clubs"
              placeholder="Search clubs or cities"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-12 pr-12 pl-10"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute top-1/2 right-1 grid size-11 -translate-y-1/2 place-items-center rounded-full text-line-dim transition hover:bg-court-raised hover:text-line"
              >
                <X className="size-3.5" aria-hidden />
              </button>
            )}
          </div>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            City
            <Select value={city} onChange={(e) => setCity(e.target.value)} className="sm:w-44">
              <option value="">Anywhere</option>
              {cities.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </label>
        </div>
      </section>

      <div className="mt-7">
        {clubs.isPending && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-72 rounded-[22px]" />
            ))}
          </div>
        )}
        {clubs.error && <ErrorState message={clubs.error.message} onRetry={() => clubs.refetch()} />}
        {clubs.data?.length === 0 && (
          <EmptyState
            title="No clubs match"
            body={
              canStart
                ? "Try another city, or start a club for your group."
                : "Try another city, or clear the filters."
            }
            action={
              canStart ? (
                <Link
                  to="/organizer/clubs/new"
                  className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ball px-4 text-sm font-semibold text-ball-ink transition hover:bg-ball-bright"
                >
                  Start a club
                </Link>
              ) : undefined
            }
          />
        )}
        {clubs.data && clubs.data.length > 0 && (
          <>
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-sm text-line-dim">
                {clubs.data.length} {clubs.data.length === 1 ? "club" : "clubs"} found
              </p>
              <span className="rounded-full border border-line/15 px-2.5 py-1 text-[0.65rem] font-semibold text-line-dim">
                Community clubs
              </span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {clubs.data.map((c) => (
                <ClubCard key={`${c.type}-${c.id}`} club={c} to={`/clubs/${c.type}/${c.slug}`} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
