import { useState, type ReactNode } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { CalendarDays, MapPin, Users } from "lucide-react";
import type {
  CourtHold,
  PublicLiveBoard,
  PublicPlayer,
  PublicStanding,
  StandingsTieBreaker,
} from "@courtflex/api";
import { ApiError, formatDateShort, formatTime, usePublicLiveBoard, pagePath } from "@courtflex/api";
import {
  AvatarStack,
  BoardPicker,
  courtHoldLabel,
  GroupBoardTable,
  hasPlayoffBracket,
  LiveStatus,
  PlayerAvatar,
  PlayoffBracketView,
  useSeo,
} from "@courtflex/features";
import { cn, ErrorState, Skeleton, useMinuteTick } from "@courtflex/ui";

const TZ = "Asia/Manila";

const minutesSince = (iso: string, now: number) =>
  Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));

const tieBreakers: Record<StandingsTieBreaker, string> = {
  points: "points",
  wins: "wins",
  win_pct: "win rate",
  point_diff: "point difference",
  points_for: "points scored",
};

export function PublicLiveBoardPage() {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const token = params.get("token");
  const query = usePublicLiveBoard(slug!, token);
  const d = query.data;

  useSeo({
    title: d ? `${d.session.title} — Live Board | CourtFlex` : "Live Session Board | CourtFlex",
    description: d
      ? `Live courts, scores and standings for ${d.session.title} at ${d.session.venue.name}.`
      : "Follow a live Open Play session on CourtFlex.",
    noIndex: !d || !!token,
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

  // A refresh that fails keeps the last scores; a board that was hidden goes away.
  const hidden = query.error instanceof ApiError && query.error.status === 404;
  if (!d || hidden) {
    return (
      <div className="mx-auto max-w-xl p-5 pt-12">
        <ErrorState
          message={
            hidden
              ? "This live page isn't available. The host may have made it private, or the link is incomplete."
              : (query.error?.message ?? "This live page couldn't be opened.")
          }
          onRetry={() => void query.refetch()}
        />
      </div>
    );
  }

  return (
    <Board
      data={d}
      status={
        <LiveStatus
          updatedAt={query.dataUpdatedAt}
          failing={query.failureCount > 0 || query.isError}
          live={d.session.is_live}
          onRefresh={() => void query.refetch()}
        />
      }
    />
  );
}

function Board({ data: d, status }: { data: PublicLiveBoard; status: ReactNode }) {
  const now = useMinuteTick();
  const s = d.session;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-5 p-4 sm:p-5 lg:gap-8 lg:p-8">
      <header className="app-panel flex flex-col gap-3 p-4 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          {s.is_live ? (
            <span className="inline-flex h-7 items-center gap-1.5 rounded-full border border-ball/60 bg-ball px-3 text-xs font-bold text-ball-ink">
              <span className="size-1.5 animate-pulse rounded-full bg-ball-ink" aria-hidden />
              Live
            </span>
          ) : (
            <span className="inline-flex h-7 items-center rounded-full border border-line/15 px-3 text-xs font-bold text-line-dim">
              {s.status_label}
            </span>
          )}
          <span className="text-xs font-semibold text-line-dim">Open play</span>
        </div>
        <div className="min-w-0">
          <h1 className="text-2xl font-expanded font-bold tracking-[-0.025em] [overflow-wrap:anywhere]">
            {s.title}
          </h1>
          <p className="mt-1 text-sm text-line-dim">
            Hosted by <span className="font-semibold text-line">{s.host.name}</span>
          </p>
          {s.description && <p className="mt-2 max-w-2xl text-sm text-line/80">{s.description}</p>}
        </div>
        <ul className="flex flex-col gap-1.5 text-sm sm:flex-row sm:flex-wrap sm:gap-x-5">
          <li className="flex min-w-0 items-start gap-2">
            <CalendarDays className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
            {formatDateShort(s.starts_at, TZ)}, {formatTime(s.starts_at, TZ)} to {formatTime(s.ends_at, TZ)}
          </li>
          <li className="flex min-w-0 items-start gap-2">
            <MapPin className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
            <span className="min-w-0">
              {[s.venue.name, s.venue.city].filter(Boolean).join(", ")}
              {s.court_names.length > 0 && (
                <span className="text-line-dim"> · {s.court_names.join(", ")}</span>
              )}
            </span>
          </li>
          <li className="flex items-center gap-2">
            <Users className="size-4 shrink-0 text-line-dim" aria-hidden />
            {s.participant_count} {s.participant_count === 1 ? "player" : "players"}
          </li>
        </ul>
        {status}
      </header>

      {!s.is_over && d.courts.length > 0 && (
        <section aria-label="Courts" className="grid gap-4 lg:grid-cols-2">
          {d.courts.map((c) => (
            <CourtCard key={c.court_name} court={c} now={now} />
          ))}
        </section>
      )}

      {!s.is_over && d.courts.length === 0 && (
        <p className="app-card p-5 text-sm text-line-dim">
          Courts and scores appear here when the host starts the session.
        </p>
      )}

      {d.up_next.length > 0 && (
        <Section eyebrow="Coming up" title="Up next">
          <ol className="flex flex-col gap-2.5">
            {d.up_next.map((m, i) => (
              <li
                key={i}
                className={cn(
                  "rounded-[12px] border p-3",
                  m.status === "called"
                    ? "border-signal-amber/30 bg-signal-amber/5"
                    : "border-line/10 bg-court-deep/25",
                )}
              >
                <p className="mb-2 text-xs font-semibold text-line-dim">
                  {m.round_name ?? `Match ${i + 1}`}
                  {m.status === "called" && " · Called to court"}
                </p>
                <Matchup a={m.players_a} b={m.players_b} />
              </li>
            ))}
          </ol>
        </Section>
      )}

      {(d.group_playoffs ?? []).map((bracket) => (
        <section key={bracket.group_id} aria-label={bracket.name ?? "Playoffs"}>
          <PlayoffBracketView bracket={bracket} />
        </section>
      ))}
      {(hasPlayoffBracket(d.playoffs) || d.playoffs.teams.length > 0) && (
        <section aria-label="Playoffs">
          <PlayoffBracketView bracket={d.playoffs} />
        </section>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-2 lg:gap-6">
        {(d.group_standings?.length ?? 0) > 0 && <GroupStandings boards={d.group_standings!} />}
        {d.standings.length > 0 && (
          <Standings
            rows={d.standings}
            rule={d.standings_rule}
            hasPlayoffs={d.playoffs.teams.length > 0}
            hasGroups={(d.group_standings?.length ?? 0) > 0}
          />
        )}

        {!s.is_over && d.queue && d.queue.count > 0 && (
          <Section eyebrow="Rotation" title="In line" aside={String(d.queue.count)}>
            <ol className="flex flex-col gap-1">
              {d.queue.players.map((p, i) => (
                <li
                  key={i}
                  className={cn(
                    "flex items-center gap-3 rounded-[10px] px-2 py-2",
                    i < 4 && "bg-court-surface/60",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-7 shrink-0 place-items-center rounded-full text-xs font-extrabold font-condensed tabular-nums",
                      i < 4
                        ? "border border-ball/25 bg-ball/10 text-accent"
                        : "border border-line-faint text-line-dim",
                    )}
                  >
                    {i + 1}
                  </span>
                  <Avatar player={p} />
                  <span className="min-w-0 truncate text-sm font-semibold">{p.name}</span>
                </li>
              ))}
            </ol>
          </Section>
        )}
      </div>

      {d.recent_results.length > 0 && (
        <Section eyebrow="Completed" title="Results">
          <ul>
            {d.recent_results.map((m, i) => (
              <li key={i} className="border-b border-line-faint py-3 last:border-b-0">
                <Matchup a={m.players_a} b={m.players_b} winner={m.winner_side} score={m.score} />
                <p className="mt-1.5 text-xs text-line-dim">
                  {[m.round_name, m.court_name, m.ended_at && formatTime(m.ended_at, TZ)]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

function Section({
  eyebrow,
  title,
  aside,
  children,
}: {
  eyebrow: string;
  title: string;
  aside?: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={title} className="app-card min-w-0 overflow-hidden p-4 sm:p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <p className="app-eyebrow">{eyebrow}</p>
          <h2 className="mt-1 text-base font-bold tracking-[-0.02em]">{title}</h2>
        </div>
        {aside && <span className="text-xl font-extrabold font-condensed tabular-nums">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

function Avatar({ player }: { player: PublicPlayer }) {
  return (
    <PlayerAvatar
      name={player.name}
      src={player.avatar_url}
      style={player.avatar_style}
      frame={player.avatar_frame}
      size="sm"
      preview={false}
    />
  );
}

const names = (team: PublicPlayer[]) => team.map((p) => p.name).join(" & ") || "To be decided";

/** Two sides stacked, so long doubles names fit a small phone. */
function Matchup({
  a,
  b,
  winner,
  score,
}: {
  a: PublicPlayer[];
  b: PublicPlayer[];
  winner?: number | null;
  score?: string | null;
}) {
  return (
    <div className="flex items-center gap-3 text-sm">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        {[a, b].map((team, side) => (
          <p key={side} className="flex min-w-0 items-center gap-2">
            <AvatarStack players={team} />
            <span className={cn("truncate", winner === side ? "font-bold text-accent" : "font-semibold")}>
              {names(team)}
            </span>
            {winner === side && <span className="sr-only">won</span>}
          </p>
        ))}
      </div>
      {score && <span className="shrink-0 text-base font-bold font-condensed tabular-nums">{score}</span>}
    </div>
  );
}

function CourtCard({ court: c, now }: { court: PublicLiveBoard["courts"][number]; now: number }) {
  const match = c.current_match;
  const inPlay = c.status === "in_play" && !!match;
  const hold = c.status in courtHoldLabel ? (c.status as CourtHold) : null;
  return (
    <article
      className={cn("app-card flex min-w-0 flex-col overflow-hidden", inPlay && "border-field/25")}
      aria-label={c.court_name}
    >
      <header className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              "size-2.5 shrink-0 rounded-full",
              inPlay ? "animate-pulse bg-field" : "bg-line-dim/40",
            )}
            aria-hidden
          />
          <h2 className="truncate text-base font-expanded font-bold tracking-[-0.02em]">{c.court_name}</h2>
        </div>
        <span
          className={cn(
            "inline-flex h-6 shrink-0 items-center rounded-full border px-2.5 text-2xs font-bold",
            inPlay
              ? "border-field/30 bg-field/8 text-success"
              : "border-line/15 bg-court-deep/25 text-line-dim",
          )}
        >
          {match?.started_at
            ? `${minutesSince(match.started_at, now)} min`
            : inPlay
              ? "In play"
              : match
                ? "Called"
                : hold
                  ? courtHoldLabel[hold]
                  : "Open"}
        </span>
      </header>

      {match ? (
        <div className="relative mx-3 mb-4 overflow-hidden rounded-[12px] border border-line/10 bg-court-outer">
          <span
            aria-hidden
            className="absolute inset-y-0 left-1/2 w-0 -translate-x-px border-l-2 border-dashed border-line/50"
          />
          <div className="grid grid-cols-2">
            {[match.players_a, match.players_b].map((team, side) => (
              <ul
                key={side}
                className="flex min-h-[7rem] min-w-0 flex-col justify-center gap-2 px-3 py-4 sm:px-5"
              >
                {team.map((p, i) => (
                  <li
                    key={i}
                    className={cn("flex min-w-0 items-center gap-2", side === 1 && "flex-row-reverse")}
                  >
                    <Avatar player={p} />
                    <span
                      className={cn(
                        "line-clamp-2 min-w-0 text-sm leading-tight font-bold sm:text-lg",
                        side === 1 && "text-right",
                      )}
                    >
                      {p.name}
                    </span>
                  </li>
                ))}
              </ul>
            ))}
          </div>
          {match.score && (
            <div className="relative border-t border-line/10 bg-court-deep py-2.5 text-center">
              <span className="sr-only">Score </span>
              <span className="text-3xl font-extrabold font-condensed tracking-tight tabular-nums">
                {match.score}
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="mx-3 mb-4 grid min-h-[5rem] place-items-center rounded-[12px] border border-dashed border-line-faint bg-court-deep/40 text-sm font-semibold text-line-dim">
          {hold ? "No matches here for now" : "Court is open"}
        </div>
      )}
    </article>
  );
}

/** Each skill group ranks on its own, so visitors choose which one to read. */
function GroupStandings({ boards }: { boards: NonNullable<PublicLiveBoard["group_standings"]> }) {
  const [name, setName] = useState<string | null>(null);
  const board = boards.find((b) => b.name === name) ?? boards[0]!;
  return (
    <Section eyebrow="Skill groups" title={`${board.name} standings`}>
      {boards.length > 1 && <BoardPicker groups={boards} chosen={board.name} onChoose={setName} hideAll />}
      <GroupBoardTable
        board={board}
        renderName={(p) =>
          p.profile_open && p.id ? (
            <Link to={pagePath("players", p.id)} className="hover:text-accent hover:underline">
              {p.name}
            </Link>
          ) : (
            p.name
          )
        }
      />
    </Section>
  );
}

function Standings({
  rows,
  rule,
  hasPlayoffs,
  hasGroups,
}: {
  rows: PublicStanding[];
  rule: PublicLiveBoard["standings_rule"];
  hasPlayoffs: boolean;
  hasGroups: boolean;
}) {
  const th = "py-2 text-center text-2xs font-bold tracking-[0.08em] text-line-dim uppercase";
  const td = "py-2.5 text-center font-condensed tabular-nums";
  return (
    <Section eyebrow="Leaderboard" title={hasGroups ? "Whole session" : "Standings"}>
      <table className="w-full text-sm">
        <caption className="sr-only">Session standings</caption>
        <thead>
          <tr className="border-b border-line/10 text-left">
            <th scope="col" className={cn(th, "w-7 text-left")}>
              #
            </th>
            <th scope="col" className={cn(th, "text-left")}>
              Player
            </th>
            <th scope="col" className={cn(th, "hidden w-8 sm:table-cell")}>
              <abbr title="Matches played" className="no-underline">
                P
              </abbr>
            </th>
            <th scope="col" className={cn(th, "hidden w-8 sm:table-cell")}>
              <abbr title="Wins" className="no-underline">
                W
              </abbr>
            </th>
            <th scope="col" className={cn(th, "hidden w-8 sm:table-cell")}>
              <abbr title="Losses" className="no-underline">
                L
              </abbr>
            </th>
            <th scope="col" className={cn(th, "hidden w-16 sm:table-cell")}>
              <abbr title="Points scored and conceded" className="no-underline">
                PF–PA
              </abbr>
            </th>
            <th scope="col" className={cn(th, "w-10")}>
              <abbr title="Point difference" className="no-underline">
                +/−
              </abbr>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.rank}
              className={cn("border-b border-line/5 last:border-b-0", r.qualified && "bg-field/6")}
            >
              <td className="py-2.5 pl-1 font-extrabold font-condensed tabular-nums">{r.rank}</td>
              <td className="max-w-0 py-2.5 pr-1">
                <span className="flex min-w-0 items-center gap-2">
                  <AvatarStack players={[r.player]} />
                  <span className="min-w-0">
                    {r.player.profile_open && r.player.id ? (
                      <Link
                        to={pagePath("players", r.player.id)}
                        className="block truncate font-semibold hover:text-accent hover:underline"
                      >
                        {r.name}
                      </Link>
                    ) : (
                      <span className="block truncate font-semibold">{r.name}</span>
                    )}
                    {/* Phones keep the full record, just not in columns of its own. */}
                    <span className="block text-[0.7rem] text-line-dim tabular-nums sm:hidden">
                      {r.games} played, {r.wins}W {r.losses}L · {r.points_for}–{r.points_against}
                    </span>
                    {r.qualified && (
                      <span className="block text-2xs font-bold text-success">Playoff place</span>
                    )}
                  </span>
                </span>
              </td>
              <td className={cn(td, "hidden text-line-dim sm:table-cell")}>{r.games}</td>
              <td className={cn(td, "hidden font-bold text-success sm:table-cell")}>{r.wins}</td>
              <td className={cn(td, "hidden text-line-dim sm:table-cell")}>{r.losses}</td>
              <td className={cn(td, "hidden text-line-dim sm:table-cell")}>
                {r.points_for}–{r.points_against}
              </td>
              <td className={td}>{r.point_diff > 0 ? `+${r.point_diff}` : r.point_diff}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-line-dim">
        Ranked by {rule.tie_breakers.map((key) => tieBreakers[key]).join(", then ")}.
        {hasPlayoffs && " Playoff matches don't count here."}
      </p>
    </Section>
  );
}
