import { useState } from "react";
import { ArrowUpRight, Clock, Crown, MapPin, Play, RefreshCw, RotateCw, Share2, Users } from "lucide-react";
import type { OpenPlayBracketMatch, OpenPlayBracketPayload } from "@courtflex/api";
import { Button, cn, Sheet } from "@courtflex/ui";
import { ShareBracketSheet } from "./ShareBracketSheet";

export function OpenPlayMatchBoard({
  data,
  canManage = false,
  onGenerate,
  onSubmitResult,
  onRotate,
  onPublish,
  onUnpublish,
  onRefresh,
  busy = false,
}: {
  data: OpenPlayBracketPayload;
  canManage?: boolean;
  onGenerate?: () => void;
  onSubmitResult?: (input: { matchId: string; winner_side: 0 | 1; score?: string }) => void;
  onRotate?: (matchId: string) => void;
  onPublish?: (visibility: "public" | "unlisted") => void;
  onUnpublish?: () => void;
  onRefresh?: () => void;
  busy?: boolean;
}) {
  const [selectedMatch, setSelectedMatch] = useState<OpenPlayBracketMatch | null>(null);
  const [score, setScore] = useState("");
  const [winnerSide, setWinnerSide] = useState<0 | 1>(0);
  const [shareOpen, setShareOpen] = useState(false);

  const activeMatches = data.matches.filter((m) => m.status !== "completed" && m.status !== "cancelled");
  const completedMatches = data.matches.filter((m) => m.status === "completed");
  const isKingOfCourt = data.session.match_format === "king_of_the_court";

  return (
    <div className="flex flex-col gap-6">
      {/* Session Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-line/12 bg-court-surface p-4 sm:p-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-ball/25 bg-ball/10 px-2.5 py-0.5 text-[0.68rem] font-bold tracking-wider text-accent uppercase">
              {data.session.match_format.replace(/_/g, " ")}
            </span>
            <span className="rounded-full border border-line/15 px-2.5 py-0.5 text-[0.68rem] font-semibold text-line-dim uppercase">
              {data.session.play_mode}
            </span>
          </div>
          <h2 className="mt-2 text-xl font-extrabold tracking-tight sm:text-2xl">{data.session.title}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-line-dim">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden />
              {data.session.venue.name}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5" aria-hidden />
              {data.participants_count} players · {data.waiting_queue.length} waiting
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden />
              Updated {new Date(data.last_updated_at).toLocaleTimeString()}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && onGenerate && (
            <Button size="sm" variant="primary" disabled={busy} onClick={onGenerate}>
              <Play className="size-3.5" aria-hidden />
              Generate round
            </Button>
          )}
          {onRefresh && (
            <Button size="sm" variant="secondary" onClick={onRefresh}>
              <RefreshCw className="size-3.5" aria-hidden />
              Refresh
            </Button>
          )}
          <Button size="sm" variant="secondary" onClick={() => setShareOpen(true)}>
            <Share2 className="size-3.5" aria-hidden />
            Share
          </Button>
        </div>
      </div>

      {/* Active Courts */}
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-bold tracking-wider text-line-dim uppercase">
          Active & Upcoming Matches ({activeMatches.length})
        </h3>
        {activeMatches.length === 0 ? (
          <div className="rounded-2xl border border-line/12 bg-court-deep/30 p-5 text-sm text-line-dim">
            No active matches on court right now.
            {canManage ? " Click Generate round to assign waiting players to courts." : ""}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {activeMatches.map((m) => (
              <div
                key={m.id}
                className="flex flex-col gap-3 rounded-2xl border border-line/15 bg-court-surface p-4"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    {isKingOfCourt && m.court_tier === 1 && (
                      <Crown className="size-4 text-accent" aria-hidden />
                    )}
                    {m.court?.name ?? `Court ${m.court_tier}`}
                    {isKingOfCourt && (
                      <span className="rounded bg-ball/12 px-1.5 py-0.5 text-[0.65rem] text-accent">
                        {m.court_tier === 1 ? "King Court" : `Tier ${m.court_tier}`}
                      </span>
                    )}
                  </span>
                  <span className="font-mono text-line-dim">
                    R{m.round} · M{m.match_number}
                  </span>
                </div>

                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-xl bg-court-deep/40 p-3 text-xs">
                  <div className="font-semibold">
                    {m.team_a.map((p) => p.name).join(" / ")}
                  </div>
                  <span className="rounded-full bg-court-raised px-2 py-0.5 text-[0.65rem] font-bold text-line-dim">
                    VS
                  </span>
                  <div className="text-right font-semibold">
                    {m.team_b.map((p) => p.name).join(" / ")}
                  </div>
                </div>

                {canManage && onSubmitResult && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setSelectedMatch(m);
                      setScore(m.score ?? "");
                      setWinnerSide(0);
                    }}
                  >
                    Record score
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Waiting Queue + Standings */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-line/12 bg-court-surface p-4">
          <h3 className="mb-3 text-xs font-bold tracking-wider text-line-dim uppercase">
            Waiting Queue ({data.waiting_queue.length})
          </h3>
          {data.waiting_queue.length === 0 ? (
            <p className="text-xs text-line-dim">Everyone checked in is currently playing.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {data.waiting_queue.map((w, idx) => (
                <li
                  key={w.id}
                  className="flex items-center justify-between rounded-lg bg-court-deep/35 px-3 py-2 text-xs"
                >
                  <span className="font-semibold">
                    #{idx + 1} {w.name}
                  </span>
                  <span className="text-line-dim">{w.games_played} played</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-2xl border border-line/12 bg-court-surface p-4">
          <h3 className="mb-3 text-xs font-bold tracking-wider text-line-dim uppercase">
            Session Standings
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line/10 text-line-dim">
                  <th className="py-1.5">Player</th>
                  <th className="py-1.5 text-right">Played</th>
                  <th className="py-1.5 text-right">W-L</th>
                </tr>
              </thead>
              <tbody>
                {data.standings.slice(0, 12).map((row) => (
                  <tr key={row.participant_id} className="border-b border-line/8 last:border-0">
                    <td className="py-1.5 font-semibold">{row.name}</td>
                    <td className="py-1.5 text-right font-mono">{row.played}</td>
                    <td className="py-1.5 text-right font-mono">
                      {row.wins}-{row.losses}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Completed Matches */}
      {completedMatches.length > 0 && (
        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-bold tracking-wider text-line-dim uppercase">
            Completed Matches ({completedMatches.length})
          </h3>
          <div className="flex flex-col gap-2">
            {completedMatches.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line/10 bg-court-surface px-4 py-2.5 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <span className={cn(m.winner_side === 0 && "font-bold text-success")}>
                    {m.team_a.map((p) => p.name).join(" / ")}
                  </span>
                  <span className="mx-2 text-line-dim">vs</span>
                  <span className={cn(m.winner_side === 1 && "font-bold text-success")}>
                    {m.team_b.map((p) => p.name).join(" / ")}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold">{m.score ?? "Completed"}</span>
                  {canManage && onRotate && (
                    <Button size="sm" variant="ghost" disabled={busy} onClick={() => onRotate(m.id)}>
                      <RotateCw className="size-3.5" aria-hidden />
                      Next court rotation
                      <ArrowUpRight className="size-3.5" aria-hidden />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Score Entry Modal */}
      <Sheet
        open={Boolean(selectedMatch)}
        onClose={() => setSelectedMatch(null)}
        title={selectedMatch ? `Record Score · Match #${selectedMatch.match_number}` : "Record Score"}
      >
        {selectedMatch && (
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold" htmlFor="op-winner">
                Winning Side
              </label>
              <select
                id="op-winner"
                value={winnerSide}
                onChange={(e) => setWinnerSide(Number(e.target.value) as 0 | 1)}
                className="rounded-lg border border-line/15 bg-court-deep px-3 py-2 text-sm text-line"
              >
                <option value={0}>{selectedMatch.team_a.map((p) => p.name).join(" / ")}</option>
                <option value={1}>{selectedMatch.team_b.map((p) => p.name).join(" / ")}</option>
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold" htmlFor="op-score">
                Score (e.g. 11-7)
              </label>
              <input
                id="op-score"
                type="text"
                value={score}
                onChange={(e) => setScore(e.target.value)}
                placeholder="11-7"
                className="rounded-lg border border-line/15 bg-court-deep px-3 py-2 text-sm text-line"
              />
            </div>
            <Button
              size="sm"
              variant="primary"
              disabled={busy}
              onClick={() => {
                onSubmitResult?.({
                  matchId: selectedMatch.id,
                  winner_side: winnerSide,
                  score: score.trim() || undefined,
                });
                setSelectedMatch(null);
              }}
            >
              Save result
            </Button>
          </div>
        )}
      </Sheet>

      <ShareBracketSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title={data.session.title}
        shareUrl={data.session.share_url}
        visibility={data.session.visibility}
        canManage={canManage}
        busy={busy}
        onPublish={onPublish}
        onUnpublish={onUnpublish}
      />
    </div>
  );
}
