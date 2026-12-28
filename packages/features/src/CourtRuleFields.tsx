import type {
  CourtRule,
  CourtRuleStage,
  DivisionGenderRule,
  DivisionLevel,
  TournamentFormat,
} from "@courtflex/api";
import { courtStageLabels, divisionGenderLabels, formatStages } from "@courtflex/api";
import { cn, Select } from "@courtflex/ui";
import { PickSome } from "./TournamentDivisionFields";
import { skillLabels } from "./labels";

/** What rules can be written about, in new and saved tournaments alike. */
export interface CourtRuleContext {
  courts: Array<{ id: string; name: string }>;
  divisions: Array<{
    id: string;
    name: string;
    gender_rule: DivisionGenderRule;
    levels: DivisionLevel[] | null;
  }>;
  formats: TournamentFormat[];
}

const anything = (court_id: string): CourtRule => ({
  court_id,
  open: true,
  division_ids: [],
  categories: [],
  levels: [],
  stages: [],
  rounds: [],
});

const isAnything = (r: CourtRule) =>
  r.open && [r.division_ids, r.categories, r.levels, r.stages, r.rounds].every((list) => list.length === 0);

/** Rules without the courts, divisions and stages that are no longer there. */
export function currentCourtRules(rules: CourtRule[], context: CourtRuleContext): CourtRule[] {
  const stages = new Set(context.formats.flatMap(formatStages));
  return rules
    .filter((r) => context.courts.some((c) => c.id === r.court_id))
    .map((r) => ({
      ...r,
      division_ids: r.division_ids.filter((id) => context.divisions.some((d) => d.id === id)),
      categories: context.divisions.length ? r.categories : [],
      levels: context.divisions.length ? r.levels : [],
      stages: r.stages.filter((s) => stages.has(s)),
    }))
    .filter((r) => !isAnything(r));
}

/** "Finals · Championship", for a court's line in a summary. */
export function courtRuleSummary(rule: CourtRule | undefined, context: CourtRuleContext): string {
  if (!rule || isAnything(rule)) return "Any match";
  if (!rule.open) return "Not used";
  return [
    rule.division_ids.map((id) => context.divisions.find((d) => d.id === id)?.name).filter(Boolean),
    rule.categories.map((c) => divisionGenderLabels[c]),
    rule.levels.map((l) => skillLabels[l]),
    rule.stages.map((s) => courtStageLabels[s]),
    rule.rounds.map((r) => `Round ${r}`),
  ]
    .filter((list) => list.length > 0)
    .map((list) => list.join(", "))
    .join(" · ");
}

/** Which matches each court takes: any, some, or none. */
export function CourtRuleFields({
  id,
  context,
  rules,
  onChange,
}: {
  id: string;
  context: CourtRuleContext;
  rules: CourtRule[];
  onChange: (next: CourtRule[]) => void;
}) {
  const stages = (Object.keys(courtStageLabels) as CourtRuleStage[]).filter((s) =>
    context.formats.some((f) => formatStages(f).includes(s)),
  );
  const categories = [...new Set(context.divisions.map((d) => d.gender_rule))];
  const levels = (Object.keys(skillLabels) as Array<DivisionLevel | "all">).filter(
    (l): l is DivisionLevel => l !== "all" && context.divisions.some((d) => d.levels?.includes(l)),
  );

  return (
    <ul className="flex flex-col gap-3">
      {context.courts.map((court) => {
        const rule = rules.find((r) => r.court_id === court.id);
        const mode = !rule ? "any" : rule.open ? "some" : "none";
        const save = (next: CourtRule | null) =>
          onChange([...rules.filter((r) => r.court_id !== court.id), ...(next ? [next] : [])]);
        const set = (patch: Partial<CourtRule>) => save({ ...(rule ?? anything(court.id)), ...patch });
        return (
          <li key={court.id} className="rounded-2xl border border-line/12 bg-court-deep/20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label htmlFor={`${id}-${court.id}`} className="min-w-0 truncate text-sm font-bold">
                {court.name}
              </label>
              <Select
                id={`${id}-${court.id}`}
                className="w-full sm:w-52"
                value={mode}
                onChange={(e) =>
                  save(
                    e.target.value === "any"
                      ? null
                      : { ...anything(court.id), open: e.target.value === "some" },
                  )
                }
              >
                <option value="any">Any match</option>
                <option value="some">Only some matches</option>
                <option value="none">Not used</option>
              </Select>
            </div>
            {rule?.open && (
              <div className={cn("mt-4 flex flex-col gap-4 border-t border-line/10 pt-4")}>
                {context.divisions.length > 0 && (
                  <PickSome
                    legend="Divisions"
                    options={context.divisions.map((d) => ({ value: d.id, label: d.name }))}
                    value={rule.division_ids}
                    onChange={(division_ids) => set({ division_ids })}
                  />
                )}
                {categories.length > 1 && (
                  <PickSome
                    legend="Categories"
                    options={categories.map((value) => ({ value, label: divisionGenderLabels[value] }))}
                    value={rule.categories}
                    onChange={(next) => set({ categories: next })}
                  />
                )}
                {levels.length > 0 && (
                  <PickSome
                    legend="Skill levels"
                    options={levels.map((value) => ({ value, label: skillLabels[value] }))}
                    value={rule.levels}
                    onChange={(next) => set({ levels: next })}
                  />
                )}
                <PickSome
                  legend="Stages"
                  options={stages.map((value) => ({ value, label: courtStageLabels[value] }))}
                  value={rule.stages}
                  onChange={(next) => set({ stages: next })}
                />
                <PickSome
                  legend="Rounds"
                  options={[1, 2, 3, 4, 5].map((value) => ({ value, label: `Round ${value}` }))}
                  value={rule.rounds}
                  onChange={(rounds) => set({ rounds })}
                />
                <p className="text-xs leading-relaxed text-line-dim">
                  {isAnything(rule)
                    ? "Choose what this court takes. With nothing chosen it takes any match."
                    : `This court takes: ${courtRuleSummary(rule, context)}.`}
                </p>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
