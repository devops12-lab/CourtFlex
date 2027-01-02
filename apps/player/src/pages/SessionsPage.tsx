import { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Plus, Sparkles } from "lucide-react";
import type { MatchmakingFormat, SessionScope } from "@courtflex/api";
import { useMe, useMyClubs, useSessionDiscovery, pagePath } from "@courtflex/api";
import { Field, PageHeader, PaginationBar, Select, Tabs } from "@courtflex/ui";
import {
  EventFilterPanel,
  matchFormatLabels,
  OpenPlayGuide,
  noEventFilters,
  SessionGrid,
  useDebouncedValue,
  useNearMe,
  whenRange,
  type EventFilterValues,
} from "@courtflex/features";

const PER_PAGE = 12;

export function SessionsPage() {
  const [scope, setScope] = useState<SessionScope>("upcoming");
  const [filters, setFilters] = useState<EventFilterValues>(noEventFilters);
  const [format, setFormat] = useState<MatchmakingFormat | "">("");
  const [playMode, setPlayMode] = useState<"" | "singles" | "doubles">("");
  const [page, setPage] = useState(1);
  const nearMe = useNearMe(filters.radiusKm);
  const search = useDebouncedValue(filters.search);
  const me = useMe();
  const signedIn = !!me.data;
  const isPlayerAccount =
    signedIn &&
    !me.data!.is_organizer &&
    !me.data!.global_roles.includes("admin") &&
    !me.data!.global_roles.includes("sysadmin") &&
    me.data!.memberships.length === 0;
  const sessions = useSessionDiscovery({
    scope: signedIn ? scope : "upcoming",
    search,
    ...whenRange(filters),
    price: filters.price,
    openSpots: filters.openSpots,
    level: filters.level,
    near: nearMe.near,
    format,
    playMode,
    page,
    perPage: PER_PAGE,
  });
  const myClubs = useMyClubs(isPlayerAccount);
  // Organizers can host under their own name even before they run a club.
  // Players host too: a venue approves the courts first.
  const canHost =
    isPlayerAccount ||
    myClubs.data?.some((c) => c.can_host) ||
    !!me.data?.can_start_club ||
    !!me.data?.can_organize;
  const total = sessions.data?.meta.total;
  const isFiltered = JSON.stringify(filters) !== JSON.stringify(noEventFilters) || !!format || !!playMode;

  const change = (next: EventFilterValues) => {
    setFilters(next);
    setPage(1);
  };
  const clear = () => {
    change(noEventFilters);
    setFormat("");
    setPlayMode("");
  };
  const noMatch = {
    title: "No sessions match",
    body: "Try other days, another level or a wider distance.",
  };

  const list = (empty: Parameters<typeof SessionGrid>[0]["empty"]) => (
    <>
      <SessionGrid
        sessions={sessions.data?.data}
        loading={sessions.isPending}
        error={sessions.data ? null : sessions.error}
        onRetry={() => sessions.refetch()}
        linkTo={(s) => pagePath("sessions", s.id)}
        empty={isFiltered ? noMatch : empty}
      />
      <PaginationBar
        page={page}
        totalItems={total ?? 0}
        pageSize={PER_PAGE}
        onPageChange={(next) => {
          setPage(next);
          window.scrollTo({ top: 0 });
        }}
        itemLabel="sessions"
      />
    </>
  );

  return (
    <div className="mx-auto w-full max-w-6xl">
      <PageHeader
        eyebrow={
          <>
            <Sparkles className="size-3.5" aria-hidden /> Pickup games, made easy
          </>
        }
        title="Open play"
        description={
          signedIn
            ? "Find a session that fits your level and your day. The queue takes care of the rest."
            : "Browse pickup sessions near you. Sign in when you're ready to reserve a spot."
        }
        actions={
          canHost ? (
            <Link
              to="/sessions/new"
              data-guide="New session"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-linear-to-b from-ball-bright to-ball px-5 text-sm font-semibold text-ball-ink shadow-[0_10px_28px_-14px_rgb(5_150_105/0.6)] transition hover:brightness-105"
            >
              <Plus className="size-4" aria-hidden />
              Host open play
            </Link>
          ) : !signedIn ? (
            <Link
              to="/register?next=%2Fsessions"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-linear-to-b from-ball-bright to-ball px-5 text-sm font-semibold text-ball-ink shadow-[0_10px_28px_-14px_rgb(5_150_105/0.6)] transition hover:brightness-105"
            >
              Create free account
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          ) : undefined
        }
      />

      <OpenPlayGuide page="list" role="player" />

      <div className="mt-4">
        <EventFilterPanel
          title="Search sessions"
          placeholder="Search by session, host, venue or city"
          values={filters}
          onChange={change}
          nearMe={nearMe}
          extraCount={Number(!!format) + Number(!!playMode)}
          onClear={clear}
        >
          <Field label="How matches are made">
            {(p) => (
              <Select
                {...p}
                value={format}
                onChange={(e) => {
                  setFormat(e.target.value as MatchmakingFormat | "");
                  setPage(1);
                }}
              >
                <option value="">Any format</option>
                {(Object.keys(matchFormatLabels) as MatchmakingFormat[]).map((value) => (
                  <option key={value} value={value}>
                    {matchFormatLabels[value]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Singles or doubles">
            {(p) => (
              <Select
                {...p}
                value={playMode}
                onChange={(e) => {
                  setPlayMode(e.target.value as typeof playMode);
                  setPage(1);
                }}
              >
                <option value="">Either</option>
                <option value="singles">Singles</option>
                <option value="doubles">Doubles</option>
              </Select>
            )}
          </Field>
        </EventFilterPanel>
      </div>

      <p role="status" className="mt-4 text-xs font-medium text-line-dim tabular-nums">
        {total === undefined ? "Loading sessions" : `${total} ${total === 1 ? "session" : "sessions"}`}
      </p>

      {signedIn ? (
        <Tabs
          className="mt-3"
          label="Which sessions"
          value={scope}
          onChange={(next) => {
            setScope(next);
            setPage(1);
          }}
          items={[
            { value: "upcoming", label: "Upcoming" },
            { value: "joined", label: "Joined" },
            { value: "hosted", label: "Hosting" },
            { value: "past", label: "Past" },
          ]}
        >
          {() =>
            list(
              scope === "joined"
                ? {
                    title: "You haven't joined any sessions yet",
                    body: "Pick one from Upcoming.",
                  }
                : scope === "hosted"
                  ? {
                      title: "You're not hosting anything",
                      body: canHost
                        ? "Host a session at a venue that takes outside sessions."
                        : "Organizers and club admins can host sessions.",
                    }
                  : scope === "past"
                    ? { title: "No past sessions yet" }
                    : { title: "No sessions coming up", body: "Check back soon, or host one yourself." },
            )
          }
        </Tabs>
      ) : (
        <section aria-labelledby="public-sessions-h" className="mt-5">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="app-eyebrow">Open to everyone</p>
              <h2 id="public-sessions-h" className="mt-2 text-2xl font-bold tracking-[-0.025em]">
                Upcoming sessions
              </h2>
            </div>
            <p className="max-w-sm text-sm text-line-dim">
              Browse freely. Sign in to register and your spot is held instantly.
            </p>
          </div>
          {list({
            title: "No open sessions posted yet",
            body: "Check back soon, or find a court for your own game.",
            action: (
              <Link
                to="/courts"
                className="inline-flex h-10 items-center rounded-full border border-line/25 px-4 text-sm font-semibold transition-colors hover:border-line/40 hover:bg-court-raised/50"
              >
                Find a court
              </Link>
            ),
          })}
        </section>
      )}
    </div>
  );
}
