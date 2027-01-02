import { useState } from "react";
import { Layers, Plus } from "lucide-react";
import type { GroupAssignment, SessionDetail, SkillGroupSetup } from "@courtflex/api";
import { ApiError, usePlaceSuggestedPlayers, useSaveSkillGroups } from "@courtflex/api";
import { Button, cn, ConfirmSheet, EmptyState, useOnline, useToast } from "@courtflex/ui";
import { skillLabels } from "./labels";
import { CourtSplit } from "./PlayStylePicker";
import {
  bracketPlan,
  groupsFromLevels,
  levelsOfGroups,
  noBracket,
  suggestLevels,
  withBracket,
} from "./play-styles";
import { PlayerGroupSheet } from "./PlayerGroupSheet";
import { assignments, blankGroup, GroupCard, type GroupDraft } from "./SkillGroupCard";

export const draftsOf = (setup: SkillGroupSetup): GroupDraft[] =>
  setup.groups.map(({ courts, player_count: _count, competition_stage: _stage, ...group }) => ({
    ...group,
    key: group.id,
    court_ids: courts.map((c) => c.id),
  }));

/** Once the standings are locked, the server keeps a group's playoff settings. */
export const isPastQualifying = (stage?: string) => stage !== undefined && !stage.startsWith("qualifying");

/**
 * The host splits a session into skill groups. Each group gets its own courts,
 * its own line and, if the host wants, its own rules.
 */
export function SkillGroupsPanel({ session }: { session: SessionDetail }) {
  const setup = session.skill_groups;
  const save = useSaveSkillGroups(session.id);
  const toast = useToast();
  const online = useOnline();
  // Null follows the server; a draft is only what the host is changing now.
  const [draft, setDraft] = useState<GroupDraft[] | null>(null);
  const [assignment, setAssignment] = useState<GroupAssignment | null>(null);
  const [mixed, setMixed] = useState<boolean | null>(null);
  const [removing, setRemoving] = useState(false);

  if (!setup) return null;

  const over = session.status === "completed" || session.status === "cancelled";
  const groups = draft ?? draftsOf(setup);
  const mode = assignment ?? setup.assignment;
  const allowMixed = mixed ?? setup.allow_mixed;
  const changed = draft !== null || assignment !== null || mixed !== null;
  const playMode = session.play_mode ?? "doubles";
  const courtIds = session.courts.map((c) => c.id);
  const savedGroups = draftsOf(setup);
  // A level taken off its last court keeps its settings in case the host puts it back.
  const known = [...groups, ...savedGroups.filter((g) => !groups.some((now) => now.key === g.key))];
  const play = { play_mode: playMode, team_mode: session.team_mode ?? "ad_hoc" };
  const withOne = savedGroups.find((g) => g.playoff_config?.enabled);
  const bracket = withOne
    ? bracketPlan(withOne.playoff_config, withOne.games_per_player, playMode, false)
    : savedGroups.length === 0
      ? bracketPlan(session.setup?.playoff_config, session.setup?.max_qualifying_games, playMode)
      : noBracket;
  const taken = new Set(groups.flatMap((g) => g.court_ids));
  const unused = session.courts.filter((c) => !taken.has(c.id));
  const error = (field: string) => (save.error instanceof ApiError ? save.error.field(field) : undefined);

  const change = (key: string, patch: Partial<GroupDraft>) =>
    setDraft(groups.map((g) => (g.key === key ? { ...g, ...patch } : g)));
  const discard = () => {
    setDraft(null);
    setAssignment(null);
    setMixed(null);
    save.reset();
  };
  const submit = (next: GroupDraft[], done: string) =>
    save.mutate(
      { assignment: mode, allow_mixed: allowMixed, groups: next.map(({ key: _key, ...group }) => group) },
      {
        onSuccess: () => {
          discard();
          setRemoving(false);
          toast({ tone: "success", message: done });
        },
        onError: (e) => {
          setRemoving(false);
          toast({ tone: "error", message: e.message });
        },
      },
    );

  if (groups.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4">
        <EmptyState
          title="Everyone plays in one line"
          body="Split the courts by level, and each level plays on its own courts at its own pace."
        />
        {!over && (
          <Button
            variant="primary"
            disabled={!online}
            onClick={() => {
              setAssignment("automatic");
              setDraft(
                session.courts.length > 1
                  ? withBracket(groupsFromLevels(courtIds, suggestLevels(courtIds)), bracket, play)
                  : [blankGroup("", [], courtIds)],
              );
            }}
          >
            <Layers className="size-4" aria-hidden />
            Split the courts by level
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {!changed && !over && <PlayersToPlace session={session} setup={setup} />}

      {!over && session.courts.length > 1 && (
        <section aria-labelledby="split-h" className="flex max-w-xl flex-col gap-3">
          <h3 id="split-h" className="font-bold">
            Who plays on which court?
          </h3>
          <CourtSplit
            courts={session.courts}
            value={levelsOfGroups(groups)}
            onChange={(levels) =>
              setDraft(withBracket(groupsFromLevels(courtIds, levels, known), bracket, play))
            }
            saved={known}
          />
        </section>
      )}

      <details open={over || session.courts.length === 1 || !!save.error || undefined}>
        <summary className="tap cursor-pointer py-1 text-sm font-semibold text-line-dim hover:text-line">
          Advanced
        </summary>
        <div className="mt-3 flex flex-col gap-5">
          <fieldset disabled={over} className="flex min-w-0 flex-col gap-2">
            <legend className="mb-2 text-sm font-semibold">How players get into groups</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {assignments.map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    "flex cursor-pointer flex-col gap-0.5 rounded-xl border p-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ball",
                    mode === option.value
                      ? "border-ball/50 bg-ball/8"
                      : "border-line/12 hover:border-line/25",
                  )}
                >
                  <input
                    type="radio"
                    name="group-assignment"
                    className="sr-only"
                    checked={mode === option.value}
                    onChange={() => setAssignment(option.value)}
                  />
                  <span className="text-sm font-semibold">{option.label}</span>
                  <span className="text-xs text-line-dim">{option.detail}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <ul className="grid gap-4 lg:grid-cols-2">
            {groups.map((group, index) => (
              <li key={group.key}>
                <GroupCard
                  group={group}
                  index={index}
                  courts={session.courts}
                  players={setup.groups.find((g) => g.id === group.id)?.player_count}
                  taken={taken}
                  disabled={over}
                  playMode={session.play_mode}
                  fixedPartners={session.team_mode === "fixed_partners"}
                  locked={isPastQualifying(setup.groups.find((g) => g.id === group.id)?.competition_stage)}
                  error={(field) => error(`groups.${index}.${field}`)}
                  onChange={(patch) => change(group.key, patch)}
                  onRemove={() => setDraft(groups.filter((g) => g.key !== group.key))}
                />
              </li>
            ))}
          </ul>

          {!over && (
            <>
              <Button
                variant="secondary"
                className="self-start"
                disabled={unused.length === 0}
                onClick={() => setDraft([...groups, blankGroup("", [], [])])}
              >
                <Plus className="size-4" aria-hidden />
                Add group
              </Button>
              {unused.length > 0 ? (
                <p className="text-sm text-line-dim">
                  No group plays on {unused.map((c) => c.name).join(", ")}. Matches start there only when you
                  add them by hand.
                </p>
              ) : null}

              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line/12 p-3">
                <input
                  type="checkbox"
                  className="mt-1 size-4 accent-ball"
                  checked={allowMixed}
                  onChange={(e) => setMixed(e.target.checked)}
                />
                <span>
                  <span className="block text-sm font-semibold">Let me mix groups in one match</span>
                  <span className="block text-xs text-line-dim">
                    For matches you add by hand. Automatic matches never mix groups.
                  </span>
                </span>
              </label>

              {setup.groups.length === 0 && session.status === "live" && (
                <p className="text-sm text-line-dim">
                  Players already called to a court finish that match first. Planned matches are redrawn by
                  group.
                </p>
              )}
            </>
          )}
        </div>
      </details>

      {!over && (
        <>
          {save.error && (
            <p role="alert" className="text-sm text-signal-red">
              {save.error instanceof ApiError
                ? (Object.values(save.error.errors)[0]?.[0] ?? save.error.message)
                : save.error.message}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <Button
              variant="primary"
              loading={save.isPending}
              disabled={!online || !changed}
              onClick={() => submit(groups, "Groups saved.")}
            >
              Save groups
            </Button>
            {changed && <Button onClick={discard}>Discard changes</Button>}
            {setup.groups.length > 0 && !changed && (
              <Button variant="ghost" disabled={!online} onClick={() => setRemoving(true)}>
                Remove all groups
              </Button>
            )}
          </div>
        </>
      )}

      <ConfirmSheet
        open={removing}
        onClose={() => setRemoving(false)}
        title="Remove all groups?"
        body="Everyone goes back to one line on all of the courts. Results stay."
        confirmLabel="Remove groups"
        danger
        pending={save.isPending}
        onConfirm={() => submit([], "Groups removed. Everyone plays in one line.")}
      />
    </div>
  );
}

/** Players in no group. They don't play until they're in one. */
function PlayersToPlace({ session, setup }: { session: SessionDetail; setup: SkillGroupSetup }) {
  const place = usePlaceSuggestedPlayers(session.id);
  const toast = useToast();
  const online = useOnline();
  const [moving, setMoving] = useState<string | null>(null);
  const unplaced = session.participants.filter(
    (p) => (p.status === "registered" || p.status === "checked_in") && !p.group_id,
  );
  const suggested = unplaced.filter((p) => p.suggested_group_id);
  const player = session.participants.find((p) => p.id === moving) ?? null;

  if (unplaced.length === 0) return null;

  return (
    <section
      aria-labelledby="ungrouped-h"
      className="rounded-2xl border border-signal-amber/50 bg-signal-amber/8 p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id="ungrouped-h" className="font-bold">
            {unplaced.length} {unplaced.length === 1 ? "player needs" : "players need"} a group
          </h3>
          <p className="text-sm text-line-dim">They aren't put in matches until they have one.</p>
        </div>
        {suggested.length > 0 && (
          <Button
            variant="primary"
            loading={place.isPending}
            disabled={!online}
            onClick={() =>
              place.mutate(undefined, {
                onSuccess: () => toast({ tone: "success", message: "Players placed." }),
                onError: (e) => toast({ tone: "error", message: e.message }),
              })
            }
          >
            Accept {suggested.length} {suggested.length === 1 ? "suggestion" : "suggestions"}
          </Button>
        )}
      </div>
      <ul className="mt-3 divide-y divide-line/10">
        {unplaced.map((p) => {
          const group = setup.groups.find((g) => g.id === p.suggested_group_id);
          return (
            <li key={p.id} className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{p.player.name}</p>
                <p className="text-xs text-line-dim">
                  {p.level ? skillLabels[p.level] : "No level yet"}
                  {group ? ` · Suggested: ${group.name}` : " · No group fits"}
                </p>
              </div>
              <Button
                size="sm"
                disabled={!online}
                onClick={() => setMoving(p.id)}
                aria-label={`Choose a group for ${p.player.name}`}
              >
                Choose
              </Button>
            </li>
          );
        })}
      </ul>
      <PlayerGroupSheet session={session} participant={player} onClose={() => setMoving(null)} />
    </section>
  );
}
