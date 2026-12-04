import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { Building2, Search, Users, X } from "lucide-react";
import type { AdminClubRow, AdminVenueRow, OrgStatus } from "@courtflex/api";
import { formatDateShort, useAdminClubs, useAdminVenues } from "@courtflex/api";
import { Button, EmptyState, ErrorState, Field, Input, PageHeader, Select } from "@courtflex/ui";
import { OrgStatusBadge, place, statusLabels } from "../../shared/org";
import { Pager, paginate, usePageParam } from "../../shared/pagination";
import { ListRow, ListSkeleton, RowAside } from "../../shared/rows";
import { ago, TZ } from "../../shared/time";

type StatusFilter = "" | OrgStatus;
const filters: Array<{ value: StatusFilter; label: string }> = [
  { value: "", label: "All" },
  { value: "pending_review", label: "Waiting" },
  { value: "active", label: "Active" },
  { value: "suspended", label: "Suspended" },
  { value: "rejected", label: "Declined" },
];

/** Search text and status live in the address, so a filtered list can be shared or revisited. */
function useFilters() {
  const [params, setParams] = useSearchParams();
  const status = (params.get("status") ?? "") as StatusFilter;
  const [q, setQ] = useState(params.get("q") ?? "");
  const [debounced, setDebounced] = useState(q);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const current = params.get("q") ?? "";
  useEffect(() => {
    if (debounced === current) return;
    setParams(
      () => {
        // From the address as it is now, so quick changes in a row don't undo each other.
        const p = new URLSearchParams(window.location.search);
        if (debounced) p.set("q", debounced);
        else p.delete("q");
        p.delete("page");
        return p;
      },
      { replace: true },
    );
  }, [debounced, current, setParams]);
  const setStatus = (s: StatusFilter) =>
    setParams(() => {
      // From the address as it is now, so quick changes in a row don't undo each other.
      const p = new URLSearchParams(window.location.search);
      if (s) p.set("status", s);
      else p.delete("status");
      p.delete("page");
      return p;
    });
  const clear = () => {
    setQ("");
    setParams(() => new URLSearchParams(), { replace: true });
  };
  return { q, setQ, search: debounced, status, setStatus, clear };
}

function FilterBar({
  label,
  placeholder,
  f,
  options = filters,
}: {
  label: string;
  placeholder: string;
  f: ReturnType<typeof useFilters>;
  options?: Array<{ value: StatusFilter; label: string }>;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
      <label className="relative block sm:w-80">
        <span className="sr-only">{label}</span>
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
          aria-hidden
        />
        <Input
          type="search"
          className="pl-9"
          placeholder={placeholder}
          value={f.q}
          onChange={(e) => f.setQ(e.target.value)}
        />
      </label>
      <Field label="Status" className="sm:w-56">
        {(p) => (
          <Select {...p} value={f.status} onChange={(e) => f.setStatus(e.target.value as StatusFilter)}>
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        )}
      </Field>
    </div>
  );
}

type Counts = Record<StatusFilter, number>;

/** How many venues or clubs sit in each status, for the filter's own labels. */
function tally(rows: Array<{ status: OrgStatus }>): Counts {
  const counts: Counts = { "": rows.length, pending_review: 0, active: 0, suspended: 0, rejected: 0 };
  for (const r of rows) counts[r.status] += 1;
  return counts;
}

/** A row's monogram takes the colour of what it needs from you. */
const monogramTone: Record<OrgStatus, string> = {
  pending_review: "border-signal-amber/30 bg-signal-amber/10 text-signal-amber",
  active: "border-field/25 bg-field/10 text-success",
  suspended: "border-signal-red/25 bg-signal-red/8 text-signal-red",
  rejected: "border-line/15 bg-court-raised/40 text-line-dim",
};

function VenueRow({ venue }: { venue: AdminVenueRow }) {
  return (
    <ListRow
      to={`/venues/${venue.id}`}
      name={venue.name}
      tone={monogramTone[venue.status]}
      badge={<OrgStatusBadge status={venue.status} />}
      rail={venue.status === "pending_review"}
      meta={
        <>
          {place(venue.city, venue.province)} · {venue.courts} {venue.courts === 1 ? "court" : "courts"} ·{" "}
          {venue.plan || "No plan"}
          {venue.status === "pending_review" && venue.submitted_at && (
            <span className="text-signal-amber/90"> · sent {ago(venue.submitted_at)}</span>
          )}
        </>
      }
      sub={venue.owner ? `${venue.owner.name} · ${venue.owner.email}` : "No owner linked"}
      aside={
        <RowAside label="Subscription">{venue.subscription_status.replace("_", " ") || "None"}</RowAside>
      }
    />
  );
}

function ClubRow({ club }: { club: AdminClubRow }) {
  return (
    <ListRow
      to={`/clubs/${club.id}`}
      name={club.name}
      tone={monogramTone[club.status]}
      badge={<OrgStatusBadge status={club.status} />}
      rail={club.status === "pending_review"}
      meta={
        <>
          {place(club.city, club.province)} · {club.members} {club.members === 1 ? "member" : "members"}
          {club.status === "pending_review" && (
            <span className="text-signal-amber/90"> · sent {ago(club.submitted_at)}</span>
          )}
        </>
      }
      sub={club.created_by ? `${club.created_by.name} · ${club.created_by.email}` : "No creator linked"}
      aside={<RowAside label="Created">{formatDateShort(club.submitted_at, TZ)}</RowAside>}
    />
  );
}

export function VenuesPage() {
  const f = useFilters();
  const list = useAdminVenues({ q: f.search, status: f.status });
  // A second, unfiltered read keeps the filter's counts true while a filter is on.
  const all = useAdminVenues({ q: "", status: "" });
  const counts = useMemo(() => (all.data ? tally(all.data) : null), [all.data]);

  const statusOptions = filters.map((o) => ({
    ...o,
    label: counts ? `${o.label} (${counts[o.value]})` : o.label,
  }));
  const total = counts?.[""] ?? null;
  const pending = counts?.pending_review ?? 0;
  const shown = list.data?.length ?? 0;
  const filtered = Boolean(f.status || f.search);
  const { page, setPage } = usePageParam();
  const paged = paginate(list.data ?? [], page);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="The network"
        title="Venues"
        description={
          total === null ? (
            "Court businesses on CourtFlex. Waiting sign-ups come first."
          ) : (
            <>
              {total} {total === 1 ? "court business" : "court businesses"}
              {pending > 0 ? `, ${pending} waiting for a decision.` : " on CourtFlex, all reviewed."}
              {pending > 0 && " They come first below."}
            </>
          )
        }
      />

      <div className="app-card p-4">
        <FilterBar label="Search venues" placeholder="Name, city or owner" f={f} options={statusOptions} />
      </div>

      <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="text-xs text-line-dim">
          {list.error
            ? ""
            : list.isPending
              ? "Loading venues…"
              : `${shown} ${shown === 1 ? "venue" : "venues"}${
                  f.status ? ` · ${statusLabels[f.status].toLowerCase()}` : ""
                }`}
        </p>
        {filtered && (
          <button
            type="button"
            onClick={f.clear}
            className="tap inline-flex items-center gap-1.5 rounded-full border border-line/15 px-3 py-1 text-xs font-semibold text-line-dim transition hover:border-line/30 hover:text-line"
          >
            <X className="size-3.5" aria-hidden />
            Clear filters
          </button>
        )}
      </div>

      {list.error ? (
        <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
      ) : list.isPending ? (
        <ListSkeleton />
      ) : shown === 0 ? (
        <EmptyState
          title="No venues match"
          body={
            filtered
              ? "Nothing matches this search and status. Clear the filters to see the whole network."
              : "No court businesses have signed up yet. New sign-ups land here first."
          }
          action={
            filtered ? (
              <Button variant="secondary" onClick={f.clear}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <ul className="app-card divide-y divide-line/10 overflow-hidden">
            {paged.visible.map((venue) => (
              <VenueRow key={venue.id} venue={venue} />
            ))}
          </ul>
          <Pager
            page={paged.page}
            pages={paged.pages}
            total={shown}
            from={paged.from}
            to={paged.to}
            unit="venues"
            onPage={setPage}
            label="Venue pages"
          />
          <p className="flex items-center gap-1.5 text-xs text-line-dim">
            <Building2 className="size-3.5" aria-hidden />
            Open a venue to see its courts, owner and decision history.
          </p>
        </>
      )}
    </div>
  );
}

export function ClubsPage() {
  const f = useFilters();
  const list = useAdminClubs({ q: f.search, status: f.status });
  // A second, unfiltered read keeps the filter's counts true while a filter is on.
  const all = useAdminClubs({ q: "", status: "" });
  const counts = useMemo(() => (all.data ? tally(all.data) : null), [all.data]);

  const statusOptions = filters.map((o) => ({
    ...o,
    label: counts ? `${o.label} (${counts[o.value]})` : o.label,
  }));
  const total = counts?.[""] ?? null;
  const pending = counts?.pending_review ?? 0;
  const shown = list.data?.length ?? 0;
  const filtered = Boolean(f.status || f.search);
  const { page, setPage } = usePageParam();
  const paged = paginate(list.data ?? [], page);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Community network"
        title="Clubs"
        description={
          total === null ? (
            "Player communities on CourtFlex. Waiting sign-ups come first."
          ) : (
            <>
              {total} {total === 1 ? "player community" : "player communities"}
              {pending > 0 ? `, ${pending} waiting for a decision.` : " on CourtFlex, all reviewed."}
              {pending > 0 && " They come first below."}
            </>
          )
        }
      />

      <div className="app-card p-4">
        <FilterBar label="Search clubs" placeholder="Name, city or creator" f={f} options={statusOptions} />
      </div>

      <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="text-xs text-line-dim">
          {list.error
            ? ""
            : list.isPending
              ? "Loading clubs…"
              : `${shown} ${shown === 1 ? "club" : "clubs"}${
                  f.status ? ` · ${statusLabels[f.status].toLowerCase()}` : ""
                }`}
        </p>
        {filtered && (
          <button
            type="button"
            onClick={f.clear}
            className="tap inline-flex items-center gap-1.5 rounded-full border border-line/15 px-3 py-1 text-xs font-semibold text-line-dim transition hover:border-line/30 hover:text-line"
          >
            <X className="size-3.5" aria-hidden />
            Clear filters
          </button>
        )}
      </div>

      {list.error ? (
        <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
      ) : list.isPending ? (
        <ListSkeleton />
      ) : shown === 0 ? (
        <EmptyState
          title="No clubs match"
          body={
            filtered
              ? "Nothing matches this search and status. Clear the filters to see every community."
              : "No player communities yet. New clubs land here first."
          }
          action={
            filtered ? (
              <Button variant="secondary" onClick={f.clear}>
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <ul className="app-card divide-y divide-line/10 overflow-hidden">
            {paged.visible.map((club) => (
              <ClubRow key={club.id} club={club} />
            ))}
          </ul>
          <Pager
            page={paged.page}
            pages={paged.pages}
            total={shown}
            from={paged.from}
            to={paged.to}
            unit="clubs"
            onPage={setPage}
            label="Club pages"
          />
          <p className="flex items-center gap-1.5 text-xs text-line-dim">
            <Users className="size-3.5" aria-hidden />
            Open a club to see its home venue, creator and decision history.
          </p>
        </>
      )}
    </div>
  );
}
