import { useMemo, useState } from "react";
import { AlertTriangle, Award, Clock, Crown, MapPin, RefreshCw, Share2, ZoomIn, ZoomOut } from "lucide-react";
import type { TournamentBracketMatch, TournamentBracketPayload, TournamentFormat } from "@courtflex/api";
import { tournamentFormatLabels } from "@courtflex/api";
import { Button, cn, Sheet } from "@courtflex/ui";
import { RecordSyncBadge } from "../offline/RecordSyncBadge";
import { ShareBracketSheet } from "./ShareBracketSheet";

const STATUS_BADGE: Record<string, string> = {
  completed: "border-field/40 bg-field/12 text-success",
  walkover: "border-field/40 bg-field/12 text-success",
  in_progress: "border-ball/45 bg-ball/15 text-accent",
  ready: "border-info/40 bg-info/12 text-info",
  disputed: "border-signal-amber/45 bg-signal-amber/12 text-signal-amber",
  cancelled: "border-signal-red/40 bg-signal-red/12 text-signal-red",
  bye: "border-line-faint bg-court-raised/50 text-line-dim",
  pending: "border-line-faint bg-court-raised/50 text-line-dim",
  scheduled: "border-line-faint bg-court-surface text-line-dim",
};

export function TournamentBracketBoard({
  data,
  canManage = false,
  onSubmitResult,
  onDispute,
  onPublish,
  onUnpublish,
  onRefresh,
  busy = false,
}: {
  data: TournamentBracketPayload;
  canManage?: boolean;
  onSubmitResult?: (input: {
    matchId: string;
    winner_id: number;
    score?: string;
    walkover?: boolean;
    is_correction?: boolean;
  }) => void;
  onDispute?: (input: { matchId: string; reason: string }) => void;
  onPublish?: (visibility: "public" | "unlisted") => void;
  onUnpublish?: () => void;
  onRefresh?: () => void;
  busy?: boolean;
}) {
  const [zoom, setZoom] = useState(1);
  const [selectedMatch, setSelectedMatch] = useState<TournamentBracketMatch | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [bracketTab, setBracketTab] = useState<"all" | "winners" | "losers" | "grand_final">("all");
  const [scoreInput, setScoreInput] = useState("");
  const [winnerInput, setWinnerInput] = useState<string>("");
  const [disputeReason, setDisputeReason] = useState("");

  const divisions = data.divisions ?? [];
  const [divisionId, setDivisionId] = useState<string | null>(divisions[0]?.id ?? null);
  const division = divisions.find((d) => d.id === divisionId);
  const matches = useMemo(
    () => (divisionId ? data.matches.filter((m) => m.division_id === divisionId) : data.matches),
    [data.matches, divisionId],
  );
  const standings = divisionId
    ? data.standings.filter((group) => group.division_id === divisionId)
    : data.standings;
  const champion = division
    ? (division.podium.find((place) => place.position === 1)?.entry ?? null)
    : data.champion;
  const format = division?.format ?? data.tournament.format;

  const hasDoubleElim = useMemo(
    () => matches.some((m) => m.bracket_side === "losers" || m.bracket_side === "grand_final"),
    [matches],
  );

  const visibleMatches = useMemo(() => {
    if (bracketTab === "all" || !hasDoubleElim) return matches;
    return matches.filter(
      (m) =>
        m.bracket_side === bracketTab ||
        (bracketTab === "grand_final" && m.bracket_side === "grand_final_reset"),
    );
  }, [matches, bracketTab, hasDoubleElim]);

  const rounds = useMemo(() => {
    const map = new Map<string, { key: string; label: string; matches: TournamentBracketMatch[] }>();
    for (const m of visibleMatches) {
      const key = `${m.stage}:${m.bracket_side}:${m.pool ?? ""}:${m.round}`;
      const existing = map.get(key);
      if (existing) {
        existing.matches.push(m);
      } else {
        map.set(key, { key, label: m.round_name, matches: [m] });
      }
    }
    return [...map.values()];
  }, [visibleMatches]);

  const openMatchModal = (m: TournamentBracketMatch) => {
    setSelectedMatch(m);
    setScoreInput(m.score ?? "");
    setWinnerInput(m.winner_id ?? m.entries[0]?.id ?? "");
    setDisputeReason("");
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-line/12 bg-court-surface p-4 sm:p-5">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-ball/25 bg-ball/10 px-2.5 py-0.5 text-2xs font-bold tracking-wider text-accent uppercase">
              {format in tournamentFormatLabels
                ? tournamentFormatLabels[format as TournamentFormat]
                : format.replace(/_/g, " ")}
            </span>
            <span className="rounded-full border border-line/15 px-2.5 py-0.5 text-2xs font-semibold text-line-dim uppercase">
              {data.tournament.status.replace(/_/g, " ")}
            </span>
          </div>
          <h1 className="mt-2 text-xl font-extrabold tracking-tight sm:text-2xl">{data.tournament.name}</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-line-dim">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" aria-hidden />
              {data.tournament.venue.name}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden />
              Updated {new Date(data.last_updated_at).toLocaleTimeString()}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-lg border border-line/15 bg-court-deep/40 p-0.5">
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => setZoom((z) => Math.max(0.65, Math.round((z - 0.1) * 100) / 100))}
              className="grid size-8 place-items-center rounded-md text-line-dim hover:bg-court-raised hover:text-line"
            >
              <ZoomOut className="size-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              aria-label="Reset zoom to 100%"
              className="h-8 px-2 text-xs font-semibold text-line-dim hover:text-line"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => setZoom((z) => Math.min(1.4, Math.round((z + 0.1) * 100) / 100))}
              className="grid size-8 place-items-center rounded-md text-line-dim hover:bg-court-raised hover:text-line"
            >
              <ZoomIn className="size-4" />
            </button>
          </div>
          {onRefresh && (
            <Button size="sm" variant="secondary" onClick={onRefresh}>
              <RefreshCw className="size-3.5" aria-hidden />
              Refresh
            </Button>
          )}
          <Button size="sm" variant="primary" onClick={() => setShareOpen(true)}>
            <Share2 className="size-3.5" aria-hidden />
            Share
          </Button>
        </div>
      </div>

      {divisions.length > 0 && (
        <div role="group" aria-label="Choose a division" className="flex flex-wrap gap-2">
          {divisions.map((d) => (
            <button
              key={d.id}
              type="button"
              aria-pressed={d.id === divisionId}
              onClick={() => {
                setDivisionId(d.id);
                setBracketTab("all");
              }}
              className={cn(
                "min-h-10 max-w-full truncate rounded-full border px-3.5 text-sm font-semibold transition-colors",
                d.id === divisionId
                  ? "border-ball/40 bg-ball/15 text-accent"
                  : "border-line/15 bg-court-surface text-line-dim hover:text-line",
              )}
            >
              {d.name}
            </button>
          ))}
        </div>
      )}

      {/* Champion Banner */}
      {champion && (
        <div className="flex items-center gap-3 rounded-2xl border border-ball/40 bg-ball/12 p-4">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-ball text-ball-ink">
            <Crown className="size-5" aria-hidden />
          </span>
          <div>
            <p className="text-2xs font-bold tracking-widest text-accent uppercase">
              {division ? `${division.name} champion` : "Tournament Champion"}
            </p>
            <p className="text-lg font-extrabold">{champion.name}</p>
          </div>
        </div>
      )}

      {/* Double Elimination Bracket Side Filter */}
      {hasDoubleElim && (
        <div className="flex flex-wrap gap-2">
          {(["all", "winners", "losers", "grand_final"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setBracketTab(tab)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs font-semibold capitalize transition-colors",
                bracketTab === tab
                  ? "border-ball/40 bg-ball/15 text-accent"
                  : "border-line/15 bg-court-surface text-line-dim hover:text-line",
              )}
            >
              {tab.replace("_", " ")}
            </button>
          ))}
        </div>
      )}

      {/* Pool / Round Robin Standings */}
      {standings.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {standings.map((group) => (
            <div
              key={group.pool ?? "all"}
              className="overflow-hidden rounded-2xl border border-line/12 bg-court-surface"
            >
              <div className="border-b border-line/10 px-4 py-2.5 text-xs font-bold tracking-wider text-line-dim uppercase">
                {group.pool ? `Pool ${group.pool} Standings` : "Round Robin Standings"}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line/10 text-line-dim">
                      <th className="px-4 py-2">#</th>
                      <th className="px-2 py-2">Participant</th>
                      <th className="px-2 py-2 text-right">W-L</th>
                      <th className="px-4 py-2 text-right">Diff</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.rows.map((row, idx) => (
                      <tr key={row.id} className="border-b border-line/8 last:border-0">
                        <td className="px-4 py-2 font-bold text-line-dim">{idx + 1}</td>
                        <td className="px-2 py-2 font-semibold">{row.entry?.name ?? "TBD"}</td>
                        <td className="px-2 py-2 text-right font-mono">
                          {row.wins}-{row.losses}
                        </td>
                        <td className="px-4 py-2 text-right font-mono">
                          {row.diff > 0 ? `+${row.diff}` : row.diff}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Zoomable, Pannable Bracket Canvas */}
      <div className="overflow-auto rounded-2xl border border-line/12 bg-court-deep/30 p-4">
        <div
          className="flex min-w-max origin-top-left items-start gap-6 transition-transform"
          style={{ transform: `scale(${zoom})` }}
        >
          {rounds.map((round) => (
            <div key={round.key} className="flex w-64 shrink-0 flex-col gap-3">
              <div className="rounded-lg bg-court-surface px-3 py-1.5 text-center text-xs font-bold tracking-wider text-line-dim uppercase">
                {round.label}
              </div>
              {round.matches.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => openMatchModal(m)}
                  className={cn(
                    "flex flex-col gap-2 rounded-xl border bg-court-surface p-3 text-left transition-all hover:border-ball/40",
                    m.status === "in_progress"
                      ? "border-ball/60 ring-1 ring-ball/30"
                      : m.status === "disputed"
                        ? "border-signal-red/50"
                        : "border-line/12",
                  )}
                >
                  <div className="flex items-center justify-between gap-2 text-2xs">
                    <span className="font-mono text-line-dim">M{m.match_number}</span>
                    <span
                      className={cn(
                        "rounded-full border px-2 py-0.5 font-bold uppercase",
                        STATUS_BADGE[m.status] ?? STATUS_BADGE.pending,
                      )}
                    >
                      {m.status.replace(/_/g, " ")}
                    </span>
                  </div>

                  {m._provisional && <RecordSyncBadge status="pending_update" />}

                  <div className="flex flex-col gap-1">
                    {([0, 1] as const).map((side) => {
                      const entry = m.entries[side];
                      const isWinner = entry && m.winner_id === entry.id;
                      return (
                        <div
                          key={side}
                          className={cn(
                            "flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-xs",
                            isWinner ? "bg-field/12 font-bold text-line" : "bg-court-deep/40 text-line-dim",
                          )}
                        >
                          <span className="truncate">
                            {entry?.seed ? `#${entry.seed} ` : ""}
                            {entry?.name ?? (m.bye ? "BYE" : "TBD")}
                          </span>
                          {isWinner && <Award className="size-3.5 shrink-0 text-success" aria-hidden />}
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between text-2xs text-line-dim">
                    <span>{m.court?.name ?? "Court TBD"}</span>
                    <span className="font-mono font-semibold text-line">{m.score ?? "—"}</span>
                  </div>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Match Detail & Score Sheet */}
      <Sheet
        open={Boolean(selectedMatch)}
        onClose={() => setSelectedMatch(null)}
        title={selectedMatch ? `Match #${selectedMatch.match_number} · ${selectedMatch.round_name}` : "Match"}
        description={
          selectedMatch?.court?.name ? `Assigned to ${selectedMatch.court.name}` : "Court assignment pending"
        }
      >
        {selectedMatch && (
          <div className="flex flex-col gap-4">
            <div className="rounded-xl border border-line/12 bg-court-deep/35 p-3.5 text-sm">
              <p className="font-semibold">
                {selectedMatch.entries[0]?.name ?? "TBD"} vs {selectedMatch.entries[1]?.name ?? "TBD"}
              </p>
              <p className="mt-1 text-xs text-line-dim">
                Status: <strong className="uppercase">{selectedMatch.status}</strong> · Score:{" "}
                <strong className="font-mono">{selectedMatch.score ?? "Not recorded"}</strong>
              </p>
              {selectedMatch.dispute_reason && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-signal-red">
                  <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
                  Dispute: {selectedMatch.dispute_reason}
                </p>
              )}
            </div>

            {canManage && onSubmitResult && selectedMatch.entries[0] && selectedMatch.entries[1] && (
              <div className="flex flex-col gap-3 rounded-xl border border-line/12 bg-court-surface p-4">
                <p className="text-xs font-bold tracking-wider text-line-dim uppercase">
                  {selectedMatch.status === "completed" ? "Correct Official Score" : "Record Match Result"}
                </p>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold" htmlFor="bracket-winner">
                    Winner
                  </label>
                  <select
                    id="bracket-winner"
                    value={winnerInput}
                    onChange={(e) => setWinnerInput(e.target.value)}
                    className="rounded-lg border border-line/15 bg-court-deep px-3 py-2 text-sm text-line"
                  >
                    <option value={selectedMatch.entries[0].id}>{selectedMatch.entries[0].name}</option>
                    <option value={selectedMatch.entries[1].id}>{selectedMatch.entries[1].name}</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-semibold" htmlFor="bracket-score">
                    Score (e.g. 11-7 or 11-8, 9-11, 11-6)
                  </label>
                  <input
                    id="bracket-score"
                    type="text"
                    value={scoreInput}
                    onChange={(e) => setScoreInput(e.target.value)}
                    placeholder="11-7, 11-9"
                    className="rounded-lg border border-line/15 bg-court-deep px-3 py-2 text-sm text-line"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="primary"
                    disabled={busy || !winnerInput}
                    onClick={() => {
                      onSubmitResult({
                        matchId: selectedMatch.id,
                        winner_id: Number(winnerInput),
                        score: scoreInput,
                        is_correction: selectedMatch.status === "completed",
                      });
                      setSelectedMatch(null);
                    }}
                  >
                    Save & advance winner
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy || !winnerInput}
                    onClick={() => {
                      onSubmitResult({
                        matchId: selectedMatch.id,
                        winner_id: Number(winnerInput),
                        walkover: true,
                        is_correction: selectedMatch.status === "completed",
                      });
                      setSelectedMatch(null);
                    }}
                  >
                    Record walkover
                  </Button>
                </div>
              </div>
            )}

            {canManage && onDispute && selectedMatch.status === "completed" && (
              <div className="flex flex-col gap-2 rounded-xl border border-signal-red/25 bg-signal-red/5 p-4">
                <label className="text-xs font-bold text-signal-red uppercase" htmlFor="dispute-reason">
                  Dispute Result
                </label>
                <input
                  id="dispute-reason"
                  type="text"
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  placeholder="Describe the scoring discrepancy…"
                  className="rounded-lg border border-line/15 bg-court-deep px-3 py-2 text-sm text-line"
                />
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy || disputeReason.trim().length < 5}
                  onClick={() => {
                    onDispute({ matchId: selectedMatch.id, reason: disputeReason.trim() });
                    setSelectedMatch(null);
                  }}
                >
                  Flag as disputed
                </Button>
              </div>
            )}
          </div>
        )}
      </Sheet>

      <ShareBracketSheet
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title={data.tournament.name}
        shareUrl={data.tournament.share_url}
        visibility={data.tournament.visibility}
        canManage={canManage}
        busy={busy}
        onPublish={onPublish}
        onUnpublish={onUnpublish}
      />
    </div>
  );
}
