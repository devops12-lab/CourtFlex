import { useState } from "react";
import { Link } from "react-router";
import { ArrowRight, CalendarDays, History, MapPin, Plus, Radio, Search, ShieldCheck, X } from "lucide-react";
import type { MatchSummary, PersonRef } from "@courtflex/api";
import { useMe, useMyMatches, usePlayerDirectory } from "@courtflex/api";
import { cn, EmptyState, ErrorState, Input, PageHeader, Skeleton } from "@courtflex/ui";
import { sideTone, statusText } from "./MatchPage";

const names = (team: PersonRef[]) => team.map((p) => p.name.split(" ")[0]).join(" & ");

export function MatchesPage() {
  const q = useMyMatches();
  const me = useMe();
  const uid = me.data?.id;
  // Results waiting for me (I'm on the side that confirms).
  const toConfirm =
    q.data?.filter((m) => m.awaiting_side !== null && m.teams[m.awaiting_side].some((p) => p.id === uid)) ??
    [];
  const live = q.data?.filter((m) => m.status === "in_progress") ?? [];
  const upcoming = q.data?.filter((m) => m.status === "scheduled") ?? [];
  const done =
    q.data?.filter((m) => m.status !== "in_progress" && m.status !== "scheduled" && !toConfirm.includes(m)) ??
    [];
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-7">
      <PageHeader
        eyebrow="Every rally counts"
        title="Matches"
        description={
          <>
            Games you played, are playing, or keep score for.{" "}
            <Link to="/players/me" className="font-semibold text-accent underline underline-offset-4">
              See my stats
            </Link>
          </>
        }
        actions={
          <Link
            to="/matches/new"
            className="inline-flex h-11 items-center gap-2 rounded-full bg-linear-to-b from-ball-bright to-ball px-5 font-semibold text-ball-ink shadow-[0_10px_28px_-14px_rgb(252_191_14/0.6)] transition hover:brightness-105"
          >
            <Plus className="size-4" aria-hidden />
            Log a match
          </Link>
        }
      />

      <MatchPulse
        live={live.length}
        pending={toConfirm.length}
        upcoming={upcoming.length}
        recent={done.length}
      />

      {q.isPending ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : q.error ? (
        <ErrorState message={q.error.message} onRetry={() => q.refetch()} />
      ) : q.data.length === 0 ? (
        <EmptyState
          title="No matches yet"
          body="Log one you're about to play, and keep score from your phone. Anyone with the link can watch."
          action={
            <Link
              to="/matches/new"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ball px-4 text-sm font-semibold text-ball-ink transition hover:bg-ball-bright"
            >
              Log a match
              <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          }
        />
      ) : (
        <>
          {toConfirm.length > 0 && (
            <MatchList
              title="Needs your confirmation"
              note="Confirm the score if it's right, or dispute it. It's official in 48 hours if no one disputes it."
              list={toConfirm}
            />
          )}
          {live.length > 0 && <MatchList title="Live now" list={live} />}
          {upcoming.length > 0 && <MatchList title="Ready to start" list={upcoming} />}
          {done.length > 0 && <MatchList title="Recent" list={done} />}
        </>
      )}
    </div>
  );
}

function MatchList({ title, list, note }: { title: string; list: MatchSummary[]; note?: string }) {
  return (
    <section aria-labelledby={`${title.toLowerCase().replace(/\W+/g, "-")}-h`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id={`${title.toLowerCase().replace(/\W+/g, "-")}-h`} className="text-xl font-expanded">
            {title}
          </h2>
          {note && <p className="mt-1 max-w-2xl text-sm leading-relaxed text-line-dim">{note}</p>}
        </div>
        <span className="shrink-0 rounded-full border border-line/15 px-2.5 py-1 text-xs font-semibold font-condensed text-line-dim tabular-nums">
          {list.length}
        </span>
      </div>
      <ul className="mt-3 flex flex-col gap-3">
        {list.map((m) => (
          <li key={m.id}>
            <MatchCard m={m} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function MatchCard({ m }: { m: MatchSummary }) {
  const games = m.score ? m.score.split(", ") : [];
  const live = m.status === "in_progress";
  const waiting = m.awaiting_side !== null;
  const where =
    m.court && m.venue ? `${m.court.name}, ${m.venue.name}` : (m.venue?.name ?? "CourtFlex match");

  return (
    <Link
      to={`/matches/${m.id}`}
      aria-label={`${names(m.teams[0])} versus ${names(m.teams[1])}. ${statusText[m.status]}. Open match.`}
      className="app-card app-card-hover group block overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/10 bg-court-deep/20 px-4 py-2.5 text-xs text-line-dim sm:px-5">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 font-semibold",
            live && "text-line",
            waiting && "text-signal-amber",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "size-1.5 rounded-full",
              live ? "animate-pulse bg-signal-red" : waiting ? "bg-signal-amber" : "bg-line-dim/60",
            )}
          />
          {statusText[m.status]}
        </span>
        <span className="font-medium">
          {m.match_type === "singles" ? "Singles" : "Doubles"} · {m.category}
        </span>
      </div>

      <div className="p-4 sm:p-5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2">
          {([0, 1] as const).map((side) => (
            <div key={side} className="contents">
              <p
                className={cn(
                  "flex min-w-0 items-center gap-2.5 font-semibold",
                  m.winner === side ? "text-line" : m.winner !== null ? "text-line-dim" : "text-line/85",
                )}
              >
                <span aria-hidden className={cn("size-2.5 shrink-0 rounded-full", sideTone[side].dot)} />
                <span className="truncate">{names(m.teams[side])}</span>
                {m.winner === side && (
                  <span className="shrink-0 text-[0.62rem] font-bold tracking-[0.1em] text-accent uppercase">
                    Won
                  </span>
                )}
              </p>
              <p className="flex justify-end gap-3 text-lg font-condensed tabular-nums">
                {games.length === 0 ? (
                  <span className="text-line-dim">–</span>
                ) : (
                  games.map((g, i) => (
                    <span
                      key={i}
                      className={cn(
                        Number(g.split("-")[side]) > Number(g.split("-")[side === 0 ? 1 : 0])
                          ? "font-semibold text-line"
                          : "text-line-dim",
                      )}
                    >
                      {g.split("-")[side]}
                    </span>
                  ))
                )}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-line/10 pt-3 text-xs text-line-dim">
          <span className="flex min-w-0 items-center gap-1.5">
            <MapPin className="size-3.5 shrink-0 text-success" aria-hidden />
            <span className="truncate">{where}</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-semibold transition-colors group-hover:text-accent">
            {live ? "Open live match" : "Open match"}
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </span>
        </div>
      </div>
    </Link>
  );
}

function MatchPulse({
  live,
  pending,
  upcoming,
  recent,
}: {
  live: number;
  pending: number;
  upcoming: number;
  recent: number;
}) {
  const items = [
    { label: "Live now", value: live, icon: Radio, tone: "text-signal-red" },
    { label: "Needs you", value: pending, icon: ShieldCheck, tone: "text-signal-amber" },
    { label: "Ready to start", value: upcoming, icon: CalendarDays, tone: "text-accent" },
    { label: "Recent", value: recent, icon: History, tone: "text-line-dim" },
  ] as const;
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Match overview">
      {items.map(({ label, value, icon: Icon, tone }) => (
        <div
          key={label}
          className="flex items-center gap-3 rounded-2xl border border-line/10 bg-court-surface/45 p-3"
        >
          <span className={cn("grid size-8 shrink-0 place-items-center rounded-xl bg-court-deep/35", tone)}>
            <Icon className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <dd className="text-xl leading-none font-extrabold font-condensed tabular-nums">{value}</dd>
            <dt className="mt-1 text-[0.58rem] leading-tight font-semibold tracking-[0.06em] text-line-dim uppercase min-[380px]:text-[0.6rem]">
              {label}
            </dt>
          </div>
        </div>
      ))}
    </dl>
  );
}

// ── Log a match ───────────────────────────────────────────

export function PlayerPicker({
  label,
  chosen,
  onAdd,
  onRemove,
  max,
  exclude,
}: {
  label: string;
  chosen: PersonRef[];
  onAdd: (p: PersonRef) => void;
  onRemove: (id: string) => void;
  max: number;
  exclude: string[];
}) {
  const [q, setQ] = useState("");
  const found = usePlayerDirectory(q);
  const results = (found.data ?? []).filter((p) => !exclude.includes(p.id));
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1 text-sm font-medium">{label}</legend>
      <ul className="flex flex-wrap gap-2">
        {chosen.map((p) => (
          <li
            key={p.id}
            className="inline-flex h-11 items-center gap-1 rounded-full border border-line-faint pr-1 pl-4 text-sm font-semibold"
          >
            {p.name}
            <button
              type="button"
              onClick={() => onRemove(p.id)}
              className="grid size-11 place-items-center rounded-full text-line-dim hover:bg-court-raised hover:text-line"
              aria-label={`Remove ${p.name}`}
            >
              <X className="size-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {chosen.length < max && (
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
            aria-hidden
          />
          <Input
            type="search"
            aria-label={`Find a player for ${label}`}
            className="pl-9"
            placeholder="Type a name"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {q.trim().length >= 2 && (
            <ul className="mt-1 overflow-hidden rounded-xl border border-line-faint bg-court-raised">
              {results.length === 0 ? (
                <li className="p-3 text-sm text-line-dim">
                  {found.isPending ? "Searching…" : "No players with that name."}
                </li>
              ) : (
                results.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-court-surface"
                      onClick={() => {
                        onAdd({ id: p.id, name: p.name });
                        setQ("");
                      }}
                    >
                      <span className="font-semibold">{p.name}</span>
                      <span className="text-sm text-line-dim">{p.home_city ?? ""}</span>
                    </button>
                  </li>
                ))
              )}
            </ul>
          )}
        </div>
      )}
    </fieldset>
  );
}

export { NewMatchPage } from "./NewMatchPage";
