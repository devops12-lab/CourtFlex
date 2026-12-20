import { Trophy } from "lucide-react";
import type { StandingsEntry } from "@courtflex/api";
import { cn } from "@courtflex/ui";

const rankStyle = [
  "border-ball/25 bg-ball/10 text-accent",    // 1st — gold
  "border-line/20 bg-line/5 text-line",        // 2nd — silver
  "border-signal-amber/25 bg-signal-amber/8 text-signal-amber", // 3rd — bronze
];

export function StandingsPanel({ standings }: { standings: StandingsEntry[] }) {
  return (
    <section aria-labelledby="standings-h" className="app-card overflow-hidden">
      <div className="flex items-start justify-between px-5 pt-5 pb-3 sm:px-6 sm:pt-6">
        <div>
          <p className="app-eyebrow">
            <Trophy className="size-3.5" aria-hidden />
            Leaderboard
          </p>
          <h3 id="standings-h" className="mt-1 text-base font-bold tracking-[-0.02em]">
            Standings
          </h3>
        </div>
      </div>

      <div className="px-3 pb-4 sm:px-4">
        {/* Podium — top 3 */}
        {standings.length >= 3 && (
          <div className="mb-3 grid grid-cols-3 gap-2">
            {standings.slice(0, 3).map((s, i) => (
              <div
                key={s.participant_id}
                className={cn(
                  "flex flex-col items-center gap-1 rounded-[12px] border p-3 text-center",
                  rankStyle[i],
                )}
              >
                <span className="text-xl font-extrabold font-condensed">{i + 1}</span>
                <p className="w-full truncate text-xs font-bold">{s.player.name}</p>
                <p className="text-lg font-extrabold font-condensed tabular-nums">
                  {s.wins}
                  <span className="text-[0.62rem] font-bold tracking-[0.08em] uppercase opacity-60">
                    {" "}W
                  </span>
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Full table */}
        <div className="max-h-[22rem] overflow-auto rounded-[10px] border border-line/10 overscroll-contain scrollbar-thin">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line/10 bg-court-deep/30 text-left">
                <th className="w-10 py-2 pl-3 pr-1 text-[0.62rem] font-bold tracking-[0.12em] text-line-dim uppercase">
                  #
                </th>
                <th className="py-2 pr-2 text-[0.62rem] font-bold tracking-[0.12em] text-line-dim uppercase">
                  Player
                </th>
                <th className="w-10 py-2 text-center text-[0.62rem] font-bold tracking-[0.12em] text-line-dim uppercase">
                  W
                </th>
                <th className="w-10 py-2 text-center text-[0.62rem] font-bold tracking-[0.12em] text-line-dim uppercase">
                  L
                </th>
                <th className="w-14 py-2 pr-3 text-right text-[0.62rem] font-bold tracking-[0.12em] text-line-dim uppercase">
                  Win%
                </th>
              </tr>
            </thead>
            <tbody>
              {standings.map((s, i) => (
                <tr
                  key={s.participant_id}
                  className={cn(
                    "border-b border-line/5 last:border-b-0 transition-colors",
                    i < 3 && "bg-court-surface/30",
                  )}
                >
                  <td className="py-2 pl-3 pr-1">
                    <span
                      className={cn(
                        "inline-flex size-6 items-center justify-center rounded-full text-xs font-extrabold font-condensed",
                        i < 3 ? rankStyle[i] : "text-line-dim",
                      )}
                    >
                      {i + 1}
                    </span>
                  </td>
                  <td className="max-w-[120px] truncate py-2 pr-2 text-sm font-semibold">
                    {s.player.name}
                  </td>
                  <td className="py-2 text-center font-bold font-condensed tabular-nums text-success">
                    {s.wins}
                  </td>
                  <td className="py-2 text-center font-condensed tabular-nums text-line-dim">
                    {s.losses}
                  </td>
                  <td className="py-2 pr-3 text-right font-bold font-condensed tabular-nums">
                    {s.games > 0 ? `${Math.round(s.win_pct)}%` : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
