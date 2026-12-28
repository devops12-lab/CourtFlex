import { useState, type ReactNode } from "react";
import { Trophy } from "lucide-react";
import type { EventReport, EventType, ReportMatch, ReportSide, ReportStats } from "@courtflex/api";
import { formatDateShort, formatTime, useEventReport } from "@courtflex/api";
import { Button, cn, ErrorState, Skeleton } from "@courtflex/ui";
import { pesos } from "../labels";
import { exactTime } from "../feed/feed-rules";

const TZ = "Asia/Manila";
const MATCHES_SHOWN = 20;

const minutesText = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [hours > 0 && `${hours} h`, (rest > 0 || hours === 0) && `${rest} min`].filter(Boolean).join(" ");
};

const nameOf = (report: EventReport, side: Pick<ReportSide, "ids" | "name">) =>
  side.name ?? (side.ids.map((id) => report.people[id]?.name ?? "Player").join(" & ") || "Player");

/** The final report of a finished session or tournament, loaded by itself. */
export function EventReportPanel({
  type,
  eventId,
  token,
}: {
  type: EventType;
  eventId: string;
  token?: string | null;
}) {
  const report = useEventReport(type, eventId, token);
  if (report.isPending)
    return (
      <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading the report">
        <Skeleton className="h-28 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  if (report.error)
    return <ErrorState message={report.error.message} onRetry={() => void report.refetch()} />;
  return <EventReportView report={report.data} />;
}

export function EventReportView({ report }: { report: EventReport }) {
  const { summary: s } = report;
  const facts: Array<[string, ReactNode]> = [
    ["Players", s.participants],
    ...(s.entries !== undefined ? [["Entries", s.entries] as [string, ReactNode]] : []),
    ["Matches", s.matches],
    ["Rounds", s.rounds],
    ["Courts", report.courts.length],
    ...(s.groups.length > 0 ? [["Groups", s.groups.length] as [string, ReactNode]] : []),
    ["Length", s.duration_minutes === null ? "Not timed" : minutesText(s.duration_minutes)],
    ...(s.no_shows ? [["No-shows", s.no_shows] as [string, ReactNode]] : []),
  ];

  return (
    <div className="flex min-w-0 flex-col gap-5">
      {report.corrected_at && (
        <p
          role="note"
          className="rounded-xl border border-signal-amber/30 bg-signal-amber/6 px-4 py-3 text-sm"
        >
          A result was corrected after the event, so this report was updated on{" "}
          {exactTime(report.corrected_at)}.
        </p>
      )}

      {report.winners.length > 0 && (
        <section aria-labelledby="report-winners" className="app-panel p-5">
          <Heading id="report-winners">Winners</Heading>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {report.winners.map((winner, index) => (
              <li
                key={index}
                className={cn(
                  "flex min-w-0 items-center gap-3 rounded-xl border p-3",
                  winner.place === 1 ? "border-ball/45 bg-ball/8" : "border-line/12",
                )}
              >
                <Trophy
                  className={cn("size-5 shrink-0", winner.place === 1 ? "text-accent" : "text-line-dim")}
                  aria-hidden
                />
                <span className="min-w-0">
                  <span className="block text-xs text-line-dim">
                    {winner.label}
                    {winner.group ? ` · ${winner.group}` : ""}
                  </span>
                  <span className="block font-bold break-words">{nameOf(report, winner)}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="report-summary" className="app-panel p-5">
        <Heading id="report-summary">Summary</Heading>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-line-dim">{label}</dt>
              <dd className="mt-0.5 text-lg font-bold font-condensed tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-xs text-line-dim">
          {s.started_at && `${formatDateShort(s.started_at, TZ)}, ${formatTime(s.started_at, TZ)}`}
          {s.started_at && s.ended_at && ` to ${formatTime(s.ended_at, TZ)}`}
          {". "}
          {s.is_ranked ? "Results counted toward rankings." : "Results didn't count toward rankings."}
        </p>
      </section>

      {report.payments && (
        <section aria-labelledby="report-money" className="app-panel p-5">
          <Heading id="report-money">Payments</Heading>
          <p className="mt-1 text-xs text-line-dim">Only people who handle this event's money see this.</p>
          <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Money label="Collected" value={report.payments.collected} />
            <Money label="Refunded" value={report.payments.refunded} />
            <Money label={`To check (${report.payments.waiting_count})`} value={report.payments.waiting} />
          </dl>
        </section>
      )}

      {report.standings.map((board, index) => (
        <StatsTable
          key={board.name ?? index}
          title={board.name ? `${board.name} final standings` : "Final standings"}
          report={report}
          rows={board.rows}
          ranked
        />
      ))}

      {/* With one table for everyone, the standings already are the player statistics. */}
      {report.player_stats.length > 0 &&
        (report.standings.length > 1 || report.standings.some((b) => b.name)) && (
          <StatsTable title="Every player" report={report} rows={report.player_stats} />
        )}

      <section aria-labelledby="report-courts" className="app-panel p-5">
        <Heading id="report-courts">Court use</Heading>
        <ul className="mt-3 divide-y divide-line/8">
          {report.courts.map((court) => (
            <li key={court.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span className="min-w-0 font-semibold break-words">{court.name}</span>
              <span className="shrink-0 text-line-dim tabular-nums">
                {court.matches} {court.matches === 1 ? "match" : "matches"}
                {court.minutes > 0 && ` · ${minutesText(court.minutes)} played`}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <MatchHistory report={report} />
    </div>
  );
}

function Heading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="text-base font-bold tracking-[-0.02em]">
      {children}
    </h2>
  );
}

function Money({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-line-dim">{label}</dt>
      <dd className="mt-0.5 text-lg font-bold font-condensed tabular-nums">
        {Number(value) === 0 ? "₱0" : pesos(value)}
      </dd>
    </div>
  );
}

function StatsTable({
  title,
  report,
  rows,
  ranked = false,
}: {
  title: string;
  report: EventReport;
  rows: ReportStats[];
  ranked?: boolean;
}) {
  const head = "px-2 py-2.5 text-right";
  return (
    <section aria-label={title} className="app-panel min-w-0 overflow-hidden">
      <h2 className="px-5 pt-5 pb-3 text-base font-bold tracking-[-0.02em]">{title}</h2>
      {rows.length === 0 ? (
        <p className="px-5 pb-5 text-sm text-line-dim">Nobody played.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">{title}</caption>
            <thead>
              <tr className="border-y border-line/10 text-left text-2xs font-bold tracking-[0.08em] text-line-dim uppercase">
                {ranked && (
                  <th scope="col" className="py-2.5 pr-1 pl-5">
                    Rank
                  </th>
                )}
                <th scope="col" className={cn("py-2.5 pr-3", !ranked && "pl-5")}>
                  Name
                </th>
                <th scope="col" className={cn(head, "max-sm:hidden")}>
                  Games
                </th>
                <th scope="col" className={head}>
                  W–L
                </th>
                <th scope="col" className={cn(head, "max-sm:hidden")}>
                  Win %
                </th>
                <th scope="col" className={cn(head, "max-md:hidden")}>
                  For
                </th>
                <th scope="col" className={cn(head, "max-md:hidden")}>
                  Against
                </th>
                <th scope="col" className={cn(head, "pr-5")}>
                  Diff
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/8 tabular-nums">
              {rows.map((row, index) => (
                <tr key={index}>
                  {ranked && <td className="py-2.5 pr-1 pl-5 font-bold font-condensed">{index + 1}</td>}
                  <th
                    scope="row"
                    className={cn("py-2.5 pr-3 text-left font-semibold break-words", !ranked && "pl-5")}
                  >
                    {nameOf(report, row)}
                  </th>
                  <td className={cn(head, "font-condensed max-sm:hidden")}>{row.games}</td>
                  <td className={cn(head, "font-condensed whitespace-nowrap")}>
                    {row.wins}–{row.losses}
                  </td>
                  <td className={cn(head, "font-condensed max-sm:hidden")}>{row.win_pct}%</td>
                  <td className={cn(head, "font-condensed max-md:hidden")}>{row.points_for}</td>
                  <td className={cn(head, "font-condensed max-md:hidden")}>{row.points_against}</td>
                  <td className={cn(head, "pr-5 font-condensed")}>
                    {row.point_diff > 0 ? `+${row.point_diff}` : row.point_diff}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function MatchHistory({ report }: { report: EventReport }) {
  const [all, setAll] = useState(false);
  const courts = new Map(report.courts.map((court) => [court.id, court.name]));
  const shown = all ? report.matches : report.matches.slice(0, MATCHES_SHOWN);
  const about = (match: ReportMatch) =>
    [
      match.group,
      match.label ?? (match.round !== null ? `Round ${match.round}` : null),
      match.court_id ? courts.get(match.court_id) : null,
      match.ended_at ? formatTime(match.ended_at, TZ) : null,
    ]
      .filter(Boolean)
      .join(" · ");
  return (
    <section aria-labelledby="report-matches" className="app-panel p-5">
      <Heading id="report-matches">Every match</Heading>
      {report.matches.length === 0 ? (
        <p className="mt-3 text-sm text-line-dim">No matches were played.</p>
      ) : (
        <ol className="mt-3 divide-y divide-line/8">
          {shown.map((match) => (
            <li key={match.id} className="flex min-w-0 items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-line-dim">{about(match)}</p>
                {match.sides.map((side, index) => (
                  <p
                    key={index}
                    className={cn(
                      "mt-0.5 text-sm break-words",
                      match.winner_side === index ? "font-bold" : "text-line-dim",
                    )}
                  >
                    {nameOf(report, side)}
                    {match.winner_side === index && <span className="sr-only"> won</span>}
                  </p>
                ))}
              </div>
              <span className="shrink-0 text-right font-bold font-condensed tabular-nums">
                {match.score || "No score"}
              </span>
            </li>
          ))}
        </ol>
      )}
      {!all && report.matches.length > MATCHES_SHOWN && (
        <Button className="mt-3 w-full" onClick={() => setAll(true)}>
          Show all {report.matches.length} matches
        </Button>
      )}
    </section>
  );
}
