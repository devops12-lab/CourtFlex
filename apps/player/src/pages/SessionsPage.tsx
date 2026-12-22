import { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Plus, Search, Sparkles, X } from "lucide-react";
import type { SkillLevel } from "@courtflex/api";
import { useMe, useMyClubs, useSessions, type SessionScope } from "@courtflex/api";
import { cn, Input, PageHeader, PaginationBar, Tabs, usePagination } from "@courtflex/ui";
import { SessionGrid, skillLabels } from "@courtflex/features";

const levels: Array<SkillLevel | ""> = ["", "beginner", "novice", "intermediate", "advanced", "pro"];

export function SessionsPage() {
  const [scope, setScope] = useState<SessionScope>("upcoming");
  const [level, setLevel] = useState<SkillLevel | "">("");
  const [search, setSearch] = useState("");
  const me = useMe();
  const signedIn = !!me.data;
  const isPlayerAccount =
    signedIn &&
    !me.data!.is_organizer &&
    !me.data!.global_roles.includes("admin") &&
    !me.data!.global_roles.includes("sysadmin") &&
    me.data!.memberships.length === 0;
  const sessions = useSessions({ scope: signedIn ? scope : "upcoming", level, search });
  const pagination = usePagination(sessions.data, 12);
  const myClubs = useMyClubs(isPlayerAccount);
  // Organizers can host under their own name even before they run a club.
  const canHost =
    myClubs.data?.some((c) => c.can_host) || !!me.data?.can_start_club || !!me.data?.can_organize;
  const count = sessions.data?.length;
  const live = sessions.data?.filter((s) => s.status === "live").length ?? 0;
  const filtered = !!search || !!level;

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
              to="/organizer/sessions/new"
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-linear-to-b from-ball-bright to-ball px-5 text-sm font-semibold text-ball-ink shadow-[0_10px_28px_-14px_rgb(5_150_105/0.6)] transition hover:brightness-105"
            >
              <Plus className="size-4" aria-hidden />
              Host a session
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

      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 rounded-2xl border border-line/10 bg-court-surface/45 px-4 py-3 text-xs text-line-dim">
        <span className="inline-flex items-center gap-2 font-semibold text-line">
          <span
            className={cn("size-1.5 rounded-full", live > 0 ? "animate-pulse bg-signal-red" : "bg-field")}
            aria-hidden
          />
          {live > 0
            ? `${live} live ${live === 1 ? "session" : "sessions"}`
            : "Live queues and upcoming sessions"}
        </span>
        <span className="font-condensed tabular-nums">
          {count === undefined ? "Loading sessions" : `${count} in this view`}
        </span>
      </div>

      <section aria-labelledby="find-session-h" className="app-card mt-4 flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[0.64rem] font-bold tracking-[0.14em] text-line-dim uppercase">
              Search the board
            </p>
            <h2 id="find-session-h" className="mt-1 text-lg font-bold tracking-[-0.02em]">
              Find your next game
            </h2>
          </div>
          {filtered && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setLevel("");
              }}
              className="inline-flex h-11 items-center gap-1 rounded-full border border-line/15 px-3 text-xs font-semibold text-line-dim transition hover:border-line/30 hover:text-line"
            >
              <X className="size-3" aria-hidden />
              Clear filters
            </button>
          )}
        </div>

        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
            aria-hidden
          />
          <Input
            aria-label="Search sessions"
            placeholder="Search sessions or clubs"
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

        <div role="group" aria-label="Skill level" className="flex flex-wrap gap-2">
          {levels.map((l) => (
            <button
              key={l || "all"}
              type="button"
              aria-pressed={level === l}
              onClick={() => setLevel(l)}
              className={cn(
                "h-11 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors",
                level === l
                  ? "border-line bg-line text-court-deep"
                  : "border-line-faint/70 text-line-dim hover:border-line/30 hover:text-line",
              )}
            >
              {l ? skillLabels[l] : "All levels"}
            </button>
          ))}
        </div>
      </section>

      {signedIn ? (
        <Tabs
          className="mt-7"
          label="Which sessions"
          value={scope}
          onChange={setScope}
          items={[
            { value: "upcoming", label: "Upcoming" },
            { value: "joined", label: "Joined" },
            { value: "hosted", label: "Hosting" },
            { value: "past", label: "Past" },
          ]}
        >
          {() => (
            <>
              <SessionGrid
                sessions={pagination.pageItems}
                loading={sessions.isPending}
                error={sessions.error}
                onRetry={() => sessions.refetch()}
                linkTo={(s) => `/sessions/${s.id}`}
                empty={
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
                        : { title: "No sessions match", body: "Try another level or search." }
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
      ) : (
        <section aria-labelledby="public-sessions-h" className="mt-7">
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
          <SessionGrid
            sessions={pagination.pageItems}
            loading={sessions.isPending}
            error={sessions.error}
            onRetry={() => sessions.refetch()}
            linkTo={(s) => `/sessions/${s.id}`}
            empty={{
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
            }}
          />
          <PaginationBar
            page={pagination.page}
            totalItems={pagination.totalItems}
            pageSize={pagination.pageSize}
            onPageChange={pagination.setPage}
            itemLabel="sessions"
          />
        </section>
      )}
    </div>
  );
}
