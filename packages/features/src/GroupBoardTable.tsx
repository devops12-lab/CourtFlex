import type { ReactNode } from "react";
import type { GroupBoard, GroupTieBreaker, PersonWithAvatar } from "@courtflex/api";
import { cn } from "@courtflex/ui";
import { AvatarStack } from "./avatar/AvatarStack";

export const groupTieBreakers: Record<GroupTieBreaker, string> = {
  win_pct: "win rate",
  wins: "wins",
  point_diff: "point difference",
  points_for: "points scored",
  head_to_head: "matches between the tied sides",
};

/** One skill group's standings: its players, or its teams when partners are fixed. */
export function GroupBoardTable<P extends PersonWithAvatar>({
  board,
  highlightId,
  renderName,
}: {
  board: GroupBoard<P>;
  /** This person's row stands out. */
  highlightId?: string;
  renderName?: (person: P) => ReactNode;
}) {
  const rows = board.teams.length > 0 ? board.teams : board.players;
  const isTeams = board.teams.length > 0;
  const th = "py-2 text-center text-2xs font-bold tracking-[0.08em] text-line-dim uppercase";
  const td = "py-2.5 text-center font-condensed tabular-nums";

  if (rows.length === 0) {
    return <p className="py-6 text-center text-sm text-line-dim">No players in this group yet.</p>;
  }

  return (
    <div>
      <table className="w-full text-sm">
        <caption className="sr-only">{board.name} standings</caption>
        <thead>
          <tr className="border-b border-line/10">
            <th scope="col" className={cn(th, "w-7 text-left")}>
              #
            </th>
            <th scope="col" className={cn(th, "text-left")}>
              {isTeams ? "Team" : "Player"}
            </th>
            {[
              ["P", "Matches played"],
              ["W", "Wins"],
              ["L", "Losses"],
            ].map(([label, title]) => (
              <th key={label} scope="col" className={cn(th, "hidden w-8 sm:table-cell")}>
                <abbr title={title} className="no-underline">
                  {label}
                </abbr>
              </th>
            ))}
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
            <th scope="col" className={cn(th, "w-12")}>
              Win%
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const people = r.players ?? (r.player ? [r.player] : []);
            const isMine = !!highlightId && people.some((p) => p.id === highlightId);
            return (
              <tr
                key={r.rank}
                className={cn(
                  "border-b border-line/5 last:border-b-0",
                  isMine ? "bg-ball/10" : r.qualified && "bg-field/6",
                )}
              >
                <td className="py-2.5 pl-1 font-extrabold font-condensed tabular-nums">{r.rank}</td>
                <td className="max-w-0 py-2.5 pr-1">
                  <span className="flex min-w-0 items-center gap-2">
                    <AvatarStack players={people} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">
                        {people.map((p, i) => (
                          <span key={i}>
                            {i > 0 && " & "}
                            {renderName ? renderName(p) : p.name}
                          </span>
                        ))}
                      </span>
                      <span className="block text-[0.7rem] text-line-dim tabular-nums sm:hidden">
                        {r.games} played, {r.wins}W {r.losses}L · {r.points_for}–{r.points_against}
                      </span>
                      {r.qualified && (
                        <span className="block text-2xs font-bold text-success">Playoff place</span>
                      )}
                      {r.has_moved && (
                        <span className="block text-2xs text-line-dim">Moved to another group</span>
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
                <td className={cn(td, "font-bold")}>{r.games > 0 ? `${Math.round(r.win_pct)}%` : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-line-dim">
        Ranked by {board.tie_breakers.map((key) => groupTieBreakers[key]).join(", then ")}. Playoff matches
        don't count here.
      </p>
    </div>
  );
}
