import type { DashboardGroup } from "@courtflex/api";
import { groupLevels } from "./SkillGroupsPanel";

/** Each skill group on the live board: who's waiting, and what stops it from playing. */
export function GroupLines({
  groups,
  courtNames,
}: {
  groups: DashboardGroup[];
  courtNames: Map<string, string>;
}) {
  return (
    <section aria-label="Skill groups" className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
      {groups.map((g) => (
        <article key={g.id} className="app-card flex flex-col gap-1 p-3.5">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="min-w-0 truncate text-sm font-bold">{g.name}</h3>
            <p className="shrink-0 text-sm font-semibold tabular-nums">{g.waiting} waiting</p>
          </div>
          <p className="text-xs text-line-dim">
            {groupLevels(g.levels)} · {g.court_ids.map((id) => courtNames.get(id) ?? "Court").join(", ")}
          </p>
          {(g.stage ?? "qualifying") === "qualifying" && (g.estimated_wait_minutes ?? 0) > 0 && (
            <p className="text-xs text-line-dim">About {g.estimated_wait_minutes} min wait to join now</p>
          )}
          {(g.stage === "playoffs" || g.stage === "completed") && (
            <p className="text-xs font-semibold text-accent">
              {g.stage === "playoffs" ? "In the playoffs" : "Playoffs finished"}
              {g.playoffs ? ` · ${g.playoffs.name}` : ""}
            </p>
          )}
          {!g.auto_match && <p className="text-xs text-line-dim">You add this group's matches by hand.</p>}
          {g.short_by > 0 && (
            <p className="mt-1 text-xs font-semibold text-signal-amber">
              Needs {g.short_by} more {g.short_by === 1 ? "player" : "players"} to play.
              {g.alternatives.length > 0 &&
                ` These players could also join ${new Intl.ListFormat("en", { type: "disjunction" }).format(g.alternatives.map((a) => a.name))}.`}
            </p>
          )}
        </article>
      ))}
    </section>
  );
}
