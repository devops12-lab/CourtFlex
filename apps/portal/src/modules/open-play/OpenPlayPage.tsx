import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Plus, Search, Trophy, X } from "lucide-react";
import type { OpenPlaySession } from "@courtflex/api";
import { useOrganizerSessions } from "@courtflex/api";
import { Input, PageHeader, PaginationBar, Tabs, usePagination } from "@courtflex/ui";
import { OpenPlayGuide, SessionGrid } from "@courtflex/features";
import { useClubContext } from "../../app/club-context";
import { ReadOnlyNote } from "../../shared/FormFeedback";
import { PortalEyebrow, PortalPage, portalPrimaryLink } from "../../shared/PageChrome";

type Tab = "upcoming" | "pending" | "past";

function filterSessions(list: OpenPlaySession[] | undefined, query: string): OpenPlaySession[] | undefined {
  if (!list) return undefined;
  const q = query.trim().toLowerCase();
  if (!q) return list;
  return list.filter((s) => {
    const haystack = [
      s.title,
      s.organizer.name,
      s.venue.name,
      s.skill_level,
      s.session_type,
      s.status,
      ...s.courts.map((c) => c.name),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}

/** Every open play session on this venue's courts: its own, and community clubs' sessions, latest first. */
export function OpenPlayPage() {
  const { club, membership, can } = useClubContext();
  const [tab, setTab] = useState<Tab>("upcoming");
  const [search, setSearch] = useState("");
  const upcoming = useOrganizerSessions("venue", club.id, "upcoming");
  const pending = useOrganizerSessions("venue", club.id, "pending");
  const past = useOrganizerSessions("venue", club.id, "past");
  const lists = { upcoming, pending, past };
  const current = lists[tab];
  // Everyone who works here can host; sessions by staff wait for the owner.
  const canCreate = !club.read_only;
  const canApprove = can("approvePlayerOpenPlay");
  const toAnswer = pending.data?.filter((s) => s.can_approve).length ?? 0;

  const filteredUpcoming = useMemo(() => filterSessions(upcoming.data, search), [upcoming.data, search]);
  const filteredPending = useMemo(() => filterSessions(pending.data, search), [pending.data, search]);
  const filteredPast = useMemo(() => filterSessions(past.data, search), [past.data, search]);
  const visibleSessions =
    tab === "upcoming" ? filteredUpcoming : tab === "pending" ? filteredPending : filteredPast;
  const pagination = usePagination(visibleSessions, 12);
  const hasSearch = search.trim().length > 0;

  return (
    <PortalPage>
      <PageHeader
        eyebrow={<PortalEyebrow icon={Trophy}>Sessions on your courts</PortalEyebrow>}
        title="Open play"
        description={
          club.settings.allow_player_open_play
            ? "Your sessions, and the ones players, clubs and organizers host on your courts."
            : "Your sessions. Hosting by players, clubs and organizers is turned off in Settings."
        }
        actions={
          canCreate ? (
            <Link to="new" data-guide="New session" className={portalPrimaryLink}>
              <Plus className="size-4" aria-hidden />
              New session
            </Link>
          ) : undefined
        }
      />
      <OpenPlayGuide page="list" role={membership.role_key === "owner" ? "owner" : "staff"} />
      <div className="mt-4">
        <ReadOnlyNote />
      </div>

      {/* ── Live Search Bar ── */}
      <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div data-guide="search" className="relative w-full sm:max-w-md">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-line-dim"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label="Search open play sessions"
            placeholder="Live search by title, organizer, court, or level..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-11 pr-10 pl-10"
          />
          {hasSearch && (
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
        {visibleSessions !== undefined && (
          <span className="text-xs font-medium text-line-dim tabular-nums">
            {hasSearch
              ? `${visibleSessions.length} matching ${visibleSessions.length === 1 ? "session" : "sessions"}`
              : `Latest first · ${visibleSessions.length} ${visibleSessions.length === 1 ? "session" : "sessions"}`}
          </span>
        )}
      </div>

      <Tabs
        className="mt-5"
        label="Sessions"
        value={tab}
        onChange={setTab}
        items={[
          { value: "upcoming", label: "Upcoming and live", count: filteredUpcoming?.length },
          {
            value: "pending" as const,
            label: toAnswer > 0 ? "Needs approval" : "Waiting",
            count: filteredPending?.length,
          },
          { value: "past", label: "Past", count: filteredPast?.length },
        ]}
      >
        {() => (
          <>
            <SessionGrid
              sessions={pagination.pageItems}
              loading={current.isPending}
              error={current.error}
              onRetry={() => current.refetch()}
              linkTo={(s) => s.id}
              empty={
                hasSearch
                  ? {
                      title: "No matching sessions",
                      body: `No open play sessions matched "${search.trim()}". Try another keyword or clear your search.`,
                    }
                  : tab === "pending"
                    ? {
                        title: canApprove ? "Nothing to approve" : "Nothing waiting",
                        body: "Sessions that need a yes before players can join show up here.",
                      }
                    : tab === "past"
                      ? { title: "No past sessions yet" }
                      : {
                          title: "No sessions coming up",
                          body: canCreate
                            ? "Create one, or let players and clubs host on your courts."
                            : undefined,
                        }
              }
            />
            <PaginationBar
              page={pagination.page}
              totalItems={pagination.totalItems}
              pageSize={pagination.pageSize}
              onPageChange={pagination.setPage}
              itemLabel="sessions"
            />
          </>
        )}
      </Tabs>
    </PortalPage>
  );
}
