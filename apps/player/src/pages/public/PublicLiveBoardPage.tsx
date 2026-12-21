import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import type { PublicLiveBoard } from "@courtflex/api";
import { usePublicLiveBoard } from "@courtflex/api";
import { useSeo } from "@courtflex/features";
import { cn, ErrorState, Skeleton, useMinuteTick } from "@courtflex/ui";

const minutesSince = (iso: string, now: number) =>
  Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));

export function PublicLiveBoardPage() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const token = params.get("token");
  const [live, setLive] = useState(true);
  const query = usePublicLiveBoard(slug!, live, token);

  useEffect(() => {
    const nextLive = query.data?.session.is_live;
    if (nextLive === undefined) return;
    queueMicrotask(() => setLive(nextLive));
  }, [query.data?.session.is_live]);

  useSeo({
    title: query.data
      ? `${query.data.session.title} — Live Board | CourtFlex`
      : "Live Session Board | CourtFlex",
    description: query.data
      ? `Watch live courts, standings, and queue for ${query.data.session.title}.`
      : "Follow a live Open Play session on CourtFlex.",
  });

  if (query.isPending) {
    return (
      <div className="mx-auto max-w-6xl space-y-5 p-5 lg:p-8">
        <Skeleton className="h-24 rounded-[20px]" />
        <div className="grid gap-5 lg:grid-cols-2">
          <Skeleton className="h-56 rounded-[20px]" />
          <Skeleton className="h-56 rounded-[20px]" />
        </div>
        <Skeleton className="h-48 rounded-[20px]" />
      </div>
    );
  }

  if (query.error || !query.data) {
    return (
      <div className="mx-auto max-w-xl pt-12">
        <ErrorState
          message={query.error?.message ?? "This live board is unavailable or the session is private."}
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  return <Board data={query.data} />;
}

function Board({ data: d }: { data: PublicLiveBoard }) {
  const now = useMinuteTick();
  const s = d.session;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-5 lg:gap-8 lg:p-8">
      {/* Header */}
      <header className="app-panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-center gap-3">
          {s.is_live ? (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-ball/60 bg-ball px-3 text-xs font-bold text-ball-ink">
              <span className="size-1.5 animate-pulse rounded-full bg-ball-ink" aria-hidden />
              LIVE
            </span>
          ) : (
            <span className="inline-flex h-7 items-center rounded-full border border-line/15 px-3 text-xs font-bold text-line-dim">
              {s.status_label.toUpperCase()}
            </span>
          )}
          <h1 className="text-2xl font-expanded font-bold tracking-[-0.025em]">{s.title}</h1>
        </div>
        <span className="text-sm font-semibold text-line-dim">
          {s.participant_count} players
        </span>
      </header>

      {/* Courts */}
      <section aria-label="Courts" className="grid gap-4 lg:grid-cols-2">
        {d.courts.map((c) => {
          const inPlay = c.status === "in_play" && c.current_match;
          return (
            <article
              key={c.court_name}
              className={cn("app-card flex flex-col overflow-hidden", inPlay && "border-field/25")}
              aria-label={c.court_name}
            >
              <header className="flex items-center justify-between px-5 py-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className={cn(
                      "size-2.5 rounded-full",
                      inPlay ? "animate-pulse bg-field" : "bg-line-dim/40",
                    )}
                    aria-hidden
                  />
                  <h3 className="text-base font-expanded font-bold tracking-[-0.02em]">{c.court_name}</h3>
                </div>
                <span
                  className={cn(
                    "inline-flex h-6 items-center rounded-full border px-2.5 text-[0.68rem] font-bold",
                    inPlay
                      ? "border-field/30 bg-field/8 text-success"
                      : "border-line/15 bg-court-deep/25 text-line-dim",
                  )}
                >
                  {c.current_match?.started_at
                    ? `${minutesSince(c.current_match.started_at, now)} min`
                    : inPlay
                      ? "In play"
                      : "Open"}
                </span>
              </header>

              {c.current_match ? (
                <div className="relative mx-3 mb-4 overflow-hidden rounded-[12px] border border-line/10 bg-court-outer">
                  <span
                    aria-hidden
                    className="absolute inset-y-0 left-1/2 w-0 -translate-x-px border-l-2 border-dashed border-line/50"
                  />
                  <div className="grid grid-cols-2">
                    <div className="flex min-h-[7rem] flex-col justify-center gap-1.5 px-5 py-4">
                      {c.current_match.team_a.map((name) => (
                        <span key={name} className="text-xl leading-tight font-bold tracking-[-0.01em]">
                          {name}
                        </span>
                      ))}
                    </div>
                    <div className="flex min-h-[7rem] flex-col justify-center gap-1.5 px-5 py-4 text-right">
                      {c.current_match.team_b.map((name) => (
                        <span key={name} className="text-xl leading-tight font-bold tracking-[-0.01em]">
                          {name}
                        </span>
                      ))}
                    </div>
                  </div>
                  {c.current_match.score && (
                    <div className="border-t border-line/10 bg-court-deep/60 py-2.5 text-center">
                      <span className="text-3xl font-extrabold font-condensed tabular-nums tracking-tight">
                        {c.current_match.score}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mx-3 mb-4 grid min-h-[7rem] place-items-center rounded-[12px] border border-dashed border-line-faint bg-court-deep/40 text-sm font-semibold text-line-dim">
                  Court is open
                </div>
              )}
            </article>
          );
        })}
      </section>

      {/* Up Next */}
      {d.up_next.length > 0 && (
        <section aria-labelledby="pub-upnext-h" className="app-card p-5 sm:p-6">
          <p className="app-eyebrow">Coming up</p>
          <h2 id="pub-upnext-h" className="mt-1 text-base font-bold tracking-[-0.02em]">
            Up Next
          </h2>
          <div className="mt-4 flex flex-col gap-2.5">
            {d.up_next.map((m, i) => (
              <div
                key={i}
                className={cn(
                  "flex items-center gap-3 rounded-[12px] border p-3.5",
                  m.status === "called"
                    ? "border-signal-amber/30 bg-signal-amber/5"
                    : "border-line/10 bg-court-deep/25",
                )}
              >
                <span className="text-xs font-semibold text-line-dim">Match {i + 1}</span>
                <span className="font-bold">{m.team_a.join(" & ")}</span>
                <span className="text-[0.62rem] font-bold tracking-[0.14em] text-line-dim uppercase">vs</span>
                <span className="font-bold">{m.team_b.join(" & ")}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Standings */}
        {d.standings.length > 0 && (
          <section aria-labelledby="pub-standings-h" className="app-card overflow-hidden p-5 sm:p-6">
            <p className="app-eyebrow">Leaderboard</p>
            <h2 id="pub-standings-h" className="mt-1 text-base font-bold tracking-[-0.02em]">
              Standings
            </h2>
            <div className="mt-4 overflow-x-auto rounded-[10px] border border-line/10">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line/10 bg-court-deep/30 text-left">
                    <th className="py-2 pl-3 pr-1 text-[0.62rem] font-bold tracking-[0.12em] text-line-dim uppercase">
                      #
                    </th>
                    <th className="py-2 pr-2 text-[0.62rem] font-bold tracking-[0.12em] text-line-dim uppercase">
                      Player
                    </th>
                    <th className="py-2 text-center text-[0.62rem] font-bold tracking-[0.12em] text-line-dim uppercase">
                      W
                    </th>
                    <th className="py-2 pr-3 text-center text-[0.62rem] font-bold tracking-[0.12em] text-line-dim uppercase">
                      GP
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {d.standings.map((entry, i) => (
                    <tr key={entry.name} className="border-b border-line/5 last:border-b-0">
                      <td className="py-2.5 pl-3 pr-1 font-extrabold font-condensed">{i + 1}</td>
                      <td className="py-2.5 pr-2 font-semibold">{entry.name}</td>
                      <td className="py-2.5 text-center font-bold font-condensed tabular-nums text-success">
                        {entry.wins}
                      </td>
                      <td className="py-2.5 pr-3 text-center font-condensed tabular-nums text-line-dim">
                        {entry.games}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Queue */}
        {d.queue && d.queue.count > 0 && (
          <section aria-labelledby="pub-queue-h" className="app-card overflow-hidden p-5 sm:p-6">
            <div className="flex items-start justify-between">
              <div>
                <p className="app-eyebrow">Rotation</p>
                <h2 id="pub-queue-h" className="mt-1 text-base font-bold tracking-[-0.02em]">
                  In Line
                </h2>
              </div>
              <span className="text-xl font-extrabold font-condensed">{d.queue.count}</span>
            </div>
            <ol className="mt-4">
              {d.queue.names.map((name, i) => (
                <li
                  key={name}
                  className={cn(
                    "flex items-center gap-3 rounded-[10px] px-2 py-2.5",
                    i < 4 && "bg-court-surface/60",
                    i === 3 && "mb-2",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-8 shrink-0 place-items-center rounded-full text-sm font-extrabold font-condensed",
                      i < 4
                        ? "border border-ball/25 bg-ball/10 text-accent"
                        : "border border-line-faint text-line-dim",
                    )}
                  >
                    {i + 1}
                  </span>
                  <span className="text-sm font-semibold">{name}</span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>

      {/* Recent Results */}
      {d.recent_results.length > 0 && (
        <section aria-labelledby="pub-recent-h" className="app-card overflow-hidden p-5 sm:p-6">
          <p className="app-eyebrow">Completed</p>
          <h2 id="pub-recent-h" className="mt-1 text-base font-bold tracking-[-0.02em]">
            Recent Results
          </h2>
          <ul className="mt-4">
            {d.recent_results.map((m, i) => (
              <li
                key={i}
                className="flex items-center gap-2 border-b border-line-faint py-3 text-sm last:border-b-0"
              >
                <span className={cn("truncate", m.winner_side === 0 && "font-bold text-accent")}>
                  {m.team_a.join(" & ")}
                </span>
                <span className="shrink-0 text-[0.62rem] font-bold tracking-[0.14em] text-line-dim uppercase">
                  vs
                </span>
                <span className={cn("truncate", m.winner_side === 1 && "font-bold text-accent")}>
                  {m.team_b.join(" & ")}
                </span>
                {m.score && (
                  <span className="ml-auto shrink-0 text-base font-bold font-condensed tabular-nums text-line-dim">
                    {m.score}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

