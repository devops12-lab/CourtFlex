import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ChevronDown, Search, X } from "lucide-react";
import type {
  DirectoryOrganizer,
  DirectoryOwner,
  DirectoryPlayer,
  DirectorySort,
  DirectoryTab,
  FormatRating,
  SubscriptionSummary,
  UserDirectoryFilters,
} from "@courtflex/api";
import { formatDateShort, subscriptionStatuses, useUserDirectory } from "@courtflex/api";
import { Button, cn, EmptyState, ErrorState, Field, Input, Select } from "@courtflex/ui";
import { PlayerAvatar } from "@courtflex/features";
import { PAGE_SIZE, Pager } from "../../shared/pagination";
import { ListSkeleton } from "../../shared/rows";
import { ago, TZ } from "../../shared/time";

export const subscriptionStatusLabels: Record<(typeof subscriptionStatuses)[number], string> = {
  trialing: "Trial",
  active: "Active",
  past_due: "Payment due",
  grace_period: "Grace period",
  cancelled: "Cancelled",
  expired: "Expired",
  suspended: "Suspended",
};

const statusLabels = {
  active: "Active",
  suspended: "Suspended",
  unverified: "Email not confirmed",
  removed: "Removed",
} as const;
const rankingLabels = { unranked: "Unranked", provisional: "Provisional", ranked: "Ranked" } as const;
const staffRoleLabels: Record<string, string> = {
  manager: "Manager",
  frontdesk: "Front desk",
  scorer: "Umpire / Scorer",
};

const sortLabels: Record<DirectorySort, string> = {
  name: "Name",
  newest: "Newest first",
  oldest: "Oldest first",
  last_active: "Last active",
};

const units: Record<DirectoryTab, string> = {
  players: "players",
  owners: "owners",
  organizers: "organizers",
};
const clubLabels: Record<DirectoryTab, string> = {
  players: "Club",
  owners: "Venue",
  organizers: "Organization",
};

const pill =
  "inline-flex h-6 items-center rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap";

function StatusPill({ status }: { status: keyof typeof statusLabels }) {
  return (
    <span
      className={cn(
        pill,
        status === "active"
          ? "border-field/60 text-success"
          : status === "suspended"
            ? "border-signal-red/70 text-signal-red"
            : "border-dashed border-signal-amber text-signal-amber",
      )}
    >
      {statusLabels[status]}
    </span>
  );
}

const when = (iso: string | null) => (iso ? formatDateShort(iso, TZ) : "—");
const lastSeen = (iso: string | null) => (iso ? ago(iso) : "Not since tracking began");

/** The filters live in the address, so a list can be bookmarked or shared. */
function useFilters(tab: DirectoryTab) {
  const [params, setParams] = useSearchParams();
  const read = (key: string) => params.get(key) ?? "";
  const filters: UserDirectoryFilters = {
    q: read("q"),
    status: read("status") as UserDirectoryFilters["status"],
    verified: read("verified") as UserDirectoryFilters["verified"],
    registered_from: read("from"),
    registered_to: read("to"),
    location: tab === "players" ? read("location") : "",
    club: read("club"),
    plan: tab === "owners" ? read("plan") : "",
    subscription_status:
      tab === "owners" ? (read("subscription") as UserDirectoryFilters["subscription_status"]) : "",
    sort: (read("sort") || "name") as DirectorySort,
    page: Math.max(1, Number(read("page")) || 1),
  };
  const set = (changes: Record<string, string>) =>
    setParams(() => {
      // From the address as it is now, so quick changes in a row don't undo each other.
      const p = new URLSearchParams(window.location.search);
      for (const [key, value] of Object.entries(changes)) {
        if (value) p.set(key, value);
        else p.delete(key);
      }
      if (!("page" in changes)) p.delete("page");
      return p;
    });
  const clear = () => setParams(new URLSearchParams({ tab }), { replace: true });
  const isFiltered = [
    "q",
    "status",
    "verified",
    "from",
    "to",
    "location",
    "club",
    "plan",
    "subscription",
  ].some((key) => read(key) !== "");
  return { filters, set, clear, isFiltered };
}

/** Players, owners with their staff, or organizers: searched and paged on the server. */
export function DirectoryView({ tab }: { tab: DirectoryTab }) {
  const { filters, set, clear, isFiltered } = useFilters(tab);
  const [q, setQ] = useState(filters.q ?? "");
  useEffect(() => {
    if (q.trim() === (filters.q ?? "")) return;
    const t = setTimeout(() => set({ q: q.trim() }), 300);
    return () => clearTimeout(t);
    // Only the typed text starts a search; `set` reads the address itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);
  const list = useUserDirectory(tab, filters);
  const meta = list.data?.meta;
  const rows = list.data?.data ?? [];
  const from = meta ? (meta.page - 1) * (meta.per_page ?? PAGE_SIZE) + 1 : 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="app-card grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="relative min-w-0 sm:col-span-2">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
            aria-hidden
          />
          <Input
            type="search"
            className="pl-9"
            aria-label={`Search ${units[tab]}`}
            placeholder="Name, email or mobile number"
            value={q}
            maxLength={100}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <Field label="Account">
          {(p) => (
            <Select {...p} value={filters.status ?? ""} onChange={(e) => set({ status: e.target.value })}>
              <option value="">Any status</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="unverified">Email not confirmed</option>
            </Select>
          )}
        </Field>
        <Field label="Sort by">
          {(p) => (
            <Select
              {...p}
              value={filters.sort}
              onChange={(e) => set({ sort: e.target.value === "name" ? "" : e.target.value })}
            >
              {(Object.keys(sortLabels) as DirectorySort[]).map((key) => (
                <option key={key} value={key}>
                  {sortLabels[key]}
                </option>
              ))}
            </Select>
          )}
        </Field>
        {tab === "players" && (
          <Field label="Place" hint="A barangay or city.">
            {(p) => (
              <Input
                {...p}
                key={filters.location}
                maxLength={100}
                defaultValue={filters.location}
                onBlur={(e) => set({ location: e.target.value.trim() })}
              />
            )}
          </Field>
        )}
        <Field label={clubLabels[tab]}>
          {(p) => (
            <Input
              {...p}
              key={filters.club}
              maxLength={100}
              defaultValue={filters.club}
              onBlur={(e) => set({ club: e.target.value.trim() })}
            />
          )}
        </Field>
        {tab === "owners" && (
          <>
            <Field label="Plan" hint="The plan's code, e.g. starter.">
              {(p) => (
                <Input
                  {...p}
                  key={filters.plan}
                  maxLength={60}
                  defaultValue={filters.plan}
                  onBlur={(e) => set({ plan: e.target.value.trim() })}
                />
              )}
            </Field>
            <Field label="Subscription">
              {(p) => (
                <Select
                  {...p}
                  value={filters.subscription_status ?? ""}
                  onChange={(e) => set({ subscription: e.target.value })}
                >
                  <option value="">Any</option>
                  {subscriptionStatuses.map((value) => (
                    <option key={value} value={value}>
                      {subscriptionStatusLabels[value]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </>
        )}
        <Field label="Email confirmed">
          {(p) => (
            <Select {...p} value={filters.verified ?? ""} onChange={(e) => set({ verified: e.target.value })}>
              <option value="">Either</option>
              <option value="yes">Confirmed</option>
              <option value="no">Not confirmed</option>
            </Select>
          )}
        </Field>
        <Field label="Joined from">
          {(p) => (
            <Input
              {...p}
              type="date"
              value={filters.registered_from}
              onChange={(e) => set({ from: e.target.value })}
            />
          )}
        </Field>
        <Field label="Joined until">
          {(p) => (
            <Input
              {...p}
              type="date"
              value={filters.registered_to}
              onChange={(e) => set({ to: e.target.value })}
            />
          )}
        </Field>
      </div>

      <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="text-xs text-line-dim">
          {list.isPending ? `Loading ${units[tab]}…` : meta ? `${meta.total} ${units[tab]}` : ""}
        </p>
        {isFiltered && (
          <button
            type="button"
            onClick={() => {
              setQ("");
              clear();
            }}
            className="tap inline-flex items-center gap-1.5 rounded-full border border-line/15 px-3 py-1 text-xs font-semibold text-line-dim transition hover:border-line/30 hover:text-line"
          >
            <X className="size-3.5" aria-hidden />
            Clear filters
          </button>
        )}
      </div>

      {list.error ? (
        <ErrorState message={list.error.message} onRetry={() => void list.refetch()} />
      ) : list.isPending ? (
        <ListSkeleton />
      ) : rows.length === 0 ? (
        <EmptyState
          title={`No ${units[tab]} match`}
          body={isFiltered ? "Try other filters, or clear them." : `No ${units[tab]} have signed up yet.`}
          action={
            isFiltered ? (
              <Button
                onClick={() => {
                  setQ("");
                  clear();
                }}
              >
                Clear filters
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <ul
            className={cn(
              "app-card divide-y divide-line/10 overflow-hidden",
              list.isFetching && "opacity-70",
            )}
          >
            {tab === "players" &&
              (rows as DirectoryPlayer[]).map((row) => <PlayerRow key={row.id} row={row} />)}
            {tab === "owners" && (rows as DirectoryOwner[]).map((row) => <OwnerRow key={row.id} row={row} />)}
            {tab === "organizers" &&
              (rows as DirectoryOrganizer[]).map((row) => <OrganizerRow key={row.id} row={row} />)}
          </ul>
          {meta && (
            <Pager
              page={meta.page}
              pages={meta.pages}
              total={meta.total}
              from={from}
              to={from + rows.length - 1}
              unit={units[tab]}
              onPage={(page) => set({ page: page > 1 ? String(page) : "" })}
              label={`Pages of ${units[tab]}`}
            />
          )}
        </>
      )}
    </div>
  );
}

/** Name, photo, status and contact: the same at the start of every row. */
function Person({ row }: { row: DirectoryPlayer | DirectoryOwner | DirectoryOrganizer }) {
  return (
    <Link to={`/users/${row.id}`} className="group flex min-w-0 flex-1 items-center gap-3.5">
      <PlayerAvatar name={row.name} src={row.avatar_url} style={row.avatar_style} size="sm" preview={false} />
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2">
          <span className="truncate font-semibold group-hover:text-accent">{row.name}</span>
          <StatusPill status={row.status} />
        </span>
        <span className="block truncate text-sm text-line-dim">
          {row.email}
          {row.phone ? ` · ${row.phone}` : ""}
        </span>
        <span className="block text-xs text-line-dim">
          Joined {when(row.registered_at)} · Last active {lastSeen(row.last_active_at)}
        </span>
      </span>
    </Link>
  );
}

function Rating({ label, rating }: { label: string; rating: FormatRating }) {
  return (
    <span className="block">
      <span className="text-2xs font-semibold tracking-[0.1em] text-line-dim uppercase">{label}</span>
      <span className="block text-sm font-semibold tabular-nums">
        {rating.status === "unranked" ? "—" : rating.rating}{" "}
        <span className="font-normal text-line-dim">
          {rankingLabels[rating.status]}
          {rating.matches > 0 ? ` · ${rating.wins}–${rating.losses}` : ""}
        </span>
      </span>
    </span>
  );
}

function PlayerRow({ row }: { row: DirectoryPlayer }) {
  return (
    <li className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-5">
      <Person row={row} />
      <div className="grid shrink-0 grid-cols-3 gap-4 sm:w-96">
        <span className="block min-w-0">
          <span className="text-2xs font-semibold tracking-[0.1em] text-line-dim uppercase">Place</span>
          <span className="block truncate text-sm font-semibold">{row.location ?? "Not set"}</span>
        </span>
        <Rating label="Singles" rating={row.ratings.singles} />
        <Rating label="Doubles" rating={row.ratings.doubles} />
      </div>
    </li>
  );
}

export function SubscriptionLine({ subscription }: { subscription: SubscriptionSummary | null }) {
  if (!subscription) return <span className="text-line-dim">No subscription</span>;
  const days = subscription.days_left;
  return (
    <span>
      <span className="font-semibold">{subscription.plan.name || "Plan"}</span>{" "}
      <span className={cn(subscription.overdue ? "text-signal-red" : "text-line-dim")}>
        · {subscriptionStatusLabels[subscription.status]}
        {subscription.status === "trialing" && subscription.trial_ends_at
          ? ` until ${when(subscription.trial_ends_at)}`
          : ""}
        {days !== null && subscription.status !== "trialing"
          ? ` · ${days} ${days === 1 ? "day" : "days"} left`
          : ""}
        {subscription.overdue ? " · overdue" : ""}
      </span>
    </span>
  );
}

function OwnerRow({ row }: { row: DirectoryOwner }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="px-4 py-4 sm:px-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Person row={row} />
        <div className="flex shrink-0 items-center gap-4 text-sm">
          <span className="text-line-dim tabular-nums">
            {row.totals.venues} {row.totals.venues === 1 ? "venue" : "venues"} · {row.totals.courts} courts ·{" "}
            {row.totals.staff} staff
          </span>
          <button
            type="button"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="tap inline-flex min-h-10 items-center gap-1 rounded-full border border-line/15 px-3 text-xs font-semibold hover:border-line/30"
          >
            Venues and staff
            <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
          </button>
        </div>
      </div>
      <ul className="mt-3 flex flex-col gap-1.5 text-sm sm:pl-12">
        {row.venues.map((venue) => (
          <li key={venue.id} className="flex flex-wrap items-baseline gap-x-2">
            <Link to={`/venues/${venue.id}`} className="font-semibold hover:text-accent">
              {venue.name}
            </Link>
            <SubscriptionLine subscription={venue.subscription} />
          </li>
        ))}
      </ul>
      {open && (
        <div className="mt-3 rounded-xl border border-line/10 bg-court-deep/25 p-3 sm:ml-12">
          {row.staff.length === 0 ? (
            <p className="text-sm text-line-dim">No staff yet.</p>
          ) : (
            <ul aria-label={`Staff of ${row.name}`} className="flex flex-col divide-y divide-line/10">
              {row.staff.map((person) => (
                <li
                  key={`${person.venue.id}-${person.id}`}
                  className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm"
                >
                  <Link to={`/users/${person.id}`} className="font-semibold hover:text-accent">
                    {person.name}
                  </Link>
                  <span className="text-line-dim">
                    {staffRoleLabels[person.staff_role] ?? person.staff_role} at {person.venue.name}
                  </span>
                  <StatusPill status={person.status} />
                  <span className="text-xs text-line-dim sm:ml-auto">
                    Last active {lastSeen(person.last_active_at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

function OrganizerRow({ row }: { row: DirectoryOrganizer }) {
  return (
    <li className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-5">
      <Person row={row} />
      <div className="grid shrink-0 grid-cols-3 gap-4 text-sm sm:w-96">
        <span className="block min-w-0">
          <span className="text-2xs font-semibold tracking-[0.1em] text-line-dim uppercase">
            Organization
          </span>
          <span className="block truncate font-semibold">{row.organization ?? "None yet"}</span>
        </span>
        <span className="block">
          <span className="text-2xs font-semibold tracking-[0.1em] text-line-dim uppercase">Running now</span>
          <span className="block font-semibold tabular-nums">
            {row.events.active_open_play} open play · {row.events.active_tournaments} tournaments
          </span>
        </span>
        <span className="block">
          <span className="text-2xs font-semibold tracking-[0.1em] text-line-dim uppercase">Plan</span>
          <span className="block text-line-dim">No subscription</span>
        </span>
      </div>
    </li>
  );
}
