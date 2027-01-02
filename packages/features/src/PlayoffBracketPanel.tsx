import { useState } from "react";
import { Award, CheckCircle2, Medal, Trophy, Users } from "lucide-react";
import type {
  AutomationMode,
  PlayoffBracketMatch,
  PlayoffBracketPayload,
  PlayoffBracketRound,
  PlayoffPairingStrategy,
  PlayoffTeamInfo,
  QualifyingStatusSummary,
  SessionDetail,
  SkillGroup,
} from "@courtflex/api";
import {
  useChoosePlayoffTeams,
  useDashboard,
  useGeneratePlayoffBracket,
  useGeneratePlayoffTeams,
  usePlayoffBracket,
  useQualifyingStatus,
  useSaveSkillGroups,
  useSwapPlayoffPlayers,
  useUpdateAutomation,
} from "@courtflex/api";
import { Button, cn, ErrorState, Field, Select, Skeleton, useOnline, useToast } from "@courtflex/ui";
import { AvatarStack } from "./avatar/AvatarStack";
import { bracketPlan } from "./play-styles";
import { Chip } from "./SkillGroupCard";
import { draftsOf } from "./SkillGroupsPanel";

const PAIRING_OPTIONS: Array<{ value: PlayoffPairingStrategy; label: string }> = [
  { value: "balanced_seed", label: "Best with last" },
  { value: "ranked", label: "1st with 2nd" },
  { value: "random", label: "Random draw" },
  { value: "skill_balanced", label: "Highest rating with lowest" },
];

export function PlayoffBracketPanel({
  session,
  canManage,
  openMatch,
}: {
  session: SessionDetail;
  canManage: boolean;
  openMatch?: (matchId: string) => void;
}) {
  const [chosen, setChosen] = useState<string | null>(null);
  const setup = session.skill_groups;
  const groups = (setup?.groups ?? []).filter((g) => g.playoff_config?.enabled);

  if (!setup?.groups.length) {
    return <PlayoffStage session={session} canManage={canManage} openMatch={openMatch} />;
  }

  // Players of different groups share a bracket only when the host mixes groups.
  const options: Array<{ id: string; name: string; group: SkillGroup | null }> = [
    ...groups.map((g) => ({ id: g.id, name: g.name, group: g })),
    ...(setup.allow_mixed && (!session.setup || session.setup.playoff_config?.enabled)
      ? [{ id: "session", name: "Whole session", group: null }]
      : []),
  ];
  const current =
    options.find((o) => o.id === chosen) ?? options.find((o) => o.id === setup.my_group_id) ?? options[0];

  if (!current) {
    return canManage ? (
      <div className="app-panel border-dashed p-8 text-center">
        <Award className="mx-auto size-8 text-line-dim" aria-hidden="true" />
        <p className="mt-2 text-sm font-semibold text-line">No level has a bracket</p>
        <p className="mt-1 text-xs text-line-dim">Turn them on for a group in the Groups tab.</p>
      </div>
    ) : null;
  }

  return (
    <div className="flex flex-col gap-4">
      {options.length > 1 && (
        <div role="group" aria-label="Bracket of" className="flex flex-wrap gap-2">
          {options.map((option) => (
            <Chip key={option.id} on={option.id === current.id} onClick={() => setChosen(option.id)}>
              {option.name}
            </Chip>
          ))}
        </div>
      )}
      <PlayoffStage
        key={current.id}
        session={session}
        group={current.group}
        canManage={canManage}
        openMatch={openMatch}
      />
    </div>
  );
}

/** The playoffs of one skill group, or of the whole session. */
function PlayoffStage({
  session,
  group = null,
  canManage,
  openMatch,
}: {
  session: SessionDetail;
  group?: SkillGroup | null;
  canManage: boolean;
  openMatch?: (matchId: string) => void;
}) {
  const online = useOnline();
  const isLive = session.status === "live";

  const qualQuery = useQualifyingStatus(session.id, true, group?.id);
  const bracketQuery = usePlayoffBracket(session.id, isLive, group?.id);

  if (qualQuery.isPending || bracketQuery.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-24 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (bracketQuery.error) {
    return <ErrorState message={bracketQuery.error.message} onRetry={() => bracketQuery.refetch()} />;
  }

  const qual = qualQuery.data?.status;
  const bracket = bracketQuery.data;
  const manage = canManage && online && session.status !== "cancelled";
  const hasBracket = hasPlayoffBracket(bracket);

  return (
    <div className="flex flex-col gap-5">
      {manage && !hasBracket && (
        <MakeBracket session={session} group={group} status={qual} teams={bracket.teams} />
      )}

      {hasBracket || (!manage && bracket.teams.length > 0) ? (
        <PlayoffBracketView bracket={bracket} openMatch={openMatch} />
      ) : (
        !manage && (
          <div className="app-panel border-dashed p-8 text-center">
            <Award className="mx-auto size-8 text-line-dim" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-line">
              {session.status === "completed" ? "The bracket wasn't played" : "No bracket yet"}
            </p>
            {session.status !== "completed" && (
              <p className="mt-1 text-xs text-line-dim">It shows here once the regular games are done.</p>
            )}
          </div>
        )
      )}
    </div>
  );
}

const planMode = (mode?: AutomationMode): AutomationMode => (mode === "semi_auto" ? mode : "full_auto");

/** How many go through, then the teams to look over, then the bracket. */
function MakeBracket({
  session,
  group,
  status,
  teams,
}: {
  session: SessionDetail;
  group: SkillGroup | null;
  status?: QualifyingStatusSummary;
  teams: PlayoffTeamInfo[];
}) {
  const toast = useToast();
  const makeTeams = useGeneratePlayoffTeams(session.id, group?.id);
  const start = useGeneratePlayoffBracket(session.id, group?.id);
  const swap = useSwapPlayoffPlayers(session.id, group?.id);
  const singles = session.play_mode === "singles";
  const fixed = !singles && session.team_mode === "fixed_partners";
  const size = singles ? 1 : 2;
  const noun = singles ? "players" : fixed ? "pairs" : "teams";
  const here = status?.active_participants_count ?? 0;
  const most = Math.min(Math.floor(here / size), 64 / size);
  const config = group ? group.playoff_config : session.setup?.playoff_config;
  const plan = bracketPlan(
    config,
    group ? group.games_per_player : session.setup?.max_qualifying_games,
    session.play_mode ?? "doubles",
    !group,
  );
  const planned = plan.size;

  const [count, setCount] = useState<string | null>(null);
  const [pairing, setPairing] = useState<PlayoffPairingStrategy | "host">(
    plan.teams === "host" ? "host" : (config?.pairing_strategy ?? "balanced_seed"),
  );
  const [usesAutomatic, setUsesAutomatic] = useState(false);
  const [redo, setRedo] = useState(false);
  const [first, setFirst] = useState<string | null>(null);

  const counts = [2, 4, 8, 16].concat(/^\d+$/.test(planned) ? [Number(planned)] : []);
  const options = [...new Set(counts)].filter((n) => n < most).sort((a, b) => a - b);
  const chosen = count ?? (options.includes(Number(planned)) ? planned : "all");
  const playing = status?.active_qualifying_matches ?? 0;
  const name = group ? `${group.name} bracket` : "Bracket";
  const failed = (e: Error) => toast({ tone: "error", message: e.message });

  // Automatic matches keep every court busy, so the host stops them before a bracket: for
  // this level only, or for the whole session.
  const automation = useUpdateAutomation(session.id);
  const saveGroups = useSaveSkillGroups(session.id);
  const auto = useDashboard(session.id, session.status === "live").data?.session;
  const stopped = group ? !group.auto_match : !!auto?.automation_paused || auto?.automation_mode === "manual";
  const setStopped = (stop: boolean) => {
    const setup = session.skill_groups;
    if (!group || !setup)
      return automation.mutate(
        { automation_paused: stop, ...(stop ? {} : { automation_mode: planMode(auto?.automation_mode) }) },
        { onError: failed },
      );
    saveGroups.mutate(
      {
        assignment: setup.assignment,
        allow_mixed: setup.allow_mixed,
        groups: draftsOf(setup).map(({ key: _key, ...g }) =>
          g.id === group.id ? { ...g, auto_match: !stop } : g,
        ),
      },
      { onError: failed },
    );
  };

  if (teams.length === 0 || redo)
    return (
      <section aria-label={name} className="app-panel flex flex-col gap-4 p-4 sm:p-5">
        <div>
          <h2 className="text-base font-bold sm:text-lg">{name}</h2>
          <p className="text-sm text-line-dim">
            Make it when the regular games are done. You see the {noun} before anything starts.
          </p>
        </div>
        {most < 2 ? (
          <p role="status" className="text-sm">
            A bracket needs at least {size * 2} checked-in players.
          </p>
        ) : (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Who goes through?">
                {(p) => (
                  <Select {...p} value={chosen} onChange={(e) => setCount(e.target.value)}>
                    {options.map((n) => (
                      <option key={n} value={String(n)}>
                        Top {n} {noun}
                      </option>
                    ))}
                    <option value="all">
                      Everyone ({most} {noun})
                    </option>
                  </Select>
                )}
              </Field>
              {!singles && !fixed && (
                <Field label="Who makes the teams?">
                  {(p) => (
                    <Select
                      {...p}
                      value={pairing}
                      onChange={(e) => setPairing(e.target.value as PlayoffPairingStrategy | "host")}
                    >
                      <option value="host">I pick the teams</option>
                      {PAIRING_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
              )}
            </div>
            {playing > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-signal-amber/45 bg-signal-amber/8 p-3">
                <p role="status" className="min-w-0 flex-1 basis-56 text-sm">
                  {playing === 1 ? "1 game isn't" : `${playing} games aren't`} finished yet.{" "}
                  {stopped
                    ? "No new ones start. Finish or cancel what's left, then make the bracket."
                    : "Stop new games, let these finish, then make the bracket."}
                </p>
                <Button
                  loading={automation.isPending || saveGroups.isPending}
                  onClick={() => setStopped(!stopped)}
                >
                  {stopped ? "Start new games again" : "Stop new games"}
                </Button>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                size="lg"
                variant="primary"
                loading={makeTeams.isPending}
                disabled={playing > 0}
                onClick={() => {
                  // Cleared now, not when the answer comes: a live update can show the teams
                  // sooner, and the host may have tapped a player by then.
                  setFirst(null);
                  setUsesAutomatic(false);
                  makeTeams.mutate(
                    {
                      ...(singles || fixed || pairing === "host" ? {} : { pairing_strategy: pairing }),
                      qualify_count: (chosen === "all" ? most : Number(chosen)) * size,
                    },
                    {
                      onSuccess: () => setRedo(false),
                      onError: failed,
                    },
                  );
                }}
              >
                <Trophy className="size-4" aria-hidden />
                {!singles && !fixed && pairing === "host" ? "Pick the teams" : "Make the bracket"}
              </Button>
              {redo && (
                <Button size="lg" onClick={() => setRedo(false)}>
                  Keep these {noun}
                </Button>
              )}
            </div>
          </>
        )}
      </section>
    );

  if (pairing === "host" && !singles && !fixed && !usesAutomatic)
    return (
      <PickTeams
        // Different players going through start the picking over.
        key={teams
          .flatMap((t) => t.members.map((m) => m.participant_id))
          .sort()
          .join()}
        name={name}
        sessionId={session.id}
        groupId={group?.id}
        teams={teams}
        onAutomatic={() => setUsesAutomatic(true)}
        onAgain={() => setRedo(true)}
      />
    );

  const teamOf = (id: string) => teams.find((t) => t.members.some((m) => m.participant_id === id));
  const picked = first ? teamOf(first)?.members.find((m) => m.participant_id === first) : undefined;
  const tap = (id: string) => {
    if (!picked) return setFirst(id);
    if (id === first) return setFirst(null);
    swap.mutate([picked.participant_id, id], {
      onSuccess: () => {
        setFirst(null);
        toast({ tone: "success", message: "Players swapped." });
      },
      onError: failed,
    });
  };

  return (
    <section aria-label={name} className="app-panel flex flex-col gap-4 p-4 sm:p-5">
      <div>
        <h2 className="text-base font-bold sm:text-lg">Check the {noun}</h2>
        <p role="status" className="text-sm text-line-dim">
          {fixed
            ? "Pairs stay together in the bracket."
            : picked
              ? `Now tap who trades places with ${picked.name}.`
              : "To swap two players, tap one and then the other."}
        </p>
      </div>
      <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {teams.map((team) => (
          <li key={team.id} className="rounded-xl border border-line/12 p-3">
            <p className="text-xs font-semibold text-line-dim">
              {singles ? "Seed" : fixed ? "Pair" : "Team"} {team.seed}
            </p>
            <div className="mt-1.5 flex flex-col gap-1.5">
              {team.members.map((m) => {
                const on = m.participant_id === first;
                const sameTeam = !!picked && !on && teamOf(picked.participant_id)?.id === team.id;
                return fixed ? (
                  <p key={m.participant_id} className="text-sm font-semibold break-words">
                    {m.name}
                  </p>
                ) : (
                  <button
                    key={m.participant_id}
                    type="button"
                    aria-pressed={on}
                    disabled={swap.isPending || sameTeam}
                    onClick={() => tap(m.participant_id)}
                    className={cn(
                      "min-h-11 rounded-lg border px-3 py-2 text-left text-sm font-semibold break-words transition-colors focus-visible:outline-2 focus-visible:outline-ball disabled:opacity-50",
                      on ? "border-ball/55 bg-ball/8" : "border-line/12 enabled:hover:border-line/28",
                    )}
                  >
                    {m.name}
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button
          size="lg"
          variant="primary"
          loading={start.isPending}
          disabled={swap.isPending}
          onClick={() =>
            // Sending a number of players here would make new teams and undo the swaps. The
            // bracket can replace this panel before the answer comes, so wait for the promise.
            start
              .mutateAsync(undefined)
              .then(() => toast({ tone: "success", message: "The bracket has started." }), failed)
          }
        >
          Start the bracket
        </Button>
        <Button size="lg" disabled={start.isPending} onClick={() => setRedo(true)}>
          Choose again
        </Button>
      </div>
    </section>
  );
}

/** The host makes the teams by tapping: the first two players are Team 1, the next two Team 2. */
function PickTeams({
  name,
  sessionId,
  groupId,
  teams,
  onAutomatic,
  onAgain,
}: {
  name: string;
  sessionId: string;
  groupId?: string;
  teams: PlayoffTeamInfo[];
  onAutomatic: () => void;
  onAgain: () => void;
}) {
  const toast = useToast();
  const choose = useChoosePlayoffTeams(sessionId, groupId);
  const start = useGeneratePlayoffBracket(sessionId, groupId);
  const players = teams.flatMap((t) => t.members);
  // Two places for each team, in the order they fill up.
  const [places, setPlaces] = useState<Array<string | null>>(() => players.map(() => null));
  const nameOf = new Map(players.map((p) => [p.participant_id, p.name]));
  const next = places.indexOf(null);
  const busy = choose.isPending || start.isPending;
  const tap = (id: string) =>
    setPlaces((now) => {
      // Taking someone out moves nobody else, so the next tap fills their place.
      if (now.includes(id)) return now.map((p) => (p === id ? null : p));
      const at = now.indexOf(null);
      return at < 0 ? now : now.map((p, i) => (i === at ? id : p));
    });
  const pairs = Array.from({ length: places.length / 2 }, (_, i) => places.slice(i * 2, i * 2 + 2));
  const failed = (e: Error) => toast({ tone: "error", message: e.message });

  return (
    <section aria-label={name} className="app-panel flex flex-col gap-4 p-4 sm:p-5">
      <div>
        <h2 className="text-base font-bold sm:text-lg">Pick the teams</h2>
        <p role="status" className="text-sm text-line-dim">
          {next < 0
            ? "Every team is ready."
            : `Tap ${next % 2 === 0 ? "the first" : "the second"} player for Team ${Math.floor(next / 2) + 1}.`}
        </p>
      </div>
      <div role="group" aria-label="Players who got through" className="grid gap-2 sm:grid-cols-2">
        {players.map((p) => {
          const at = places.indexOf(p.participant_id);
          return (
            <button
              key={p.participant_id}
              type="button"
              aria-pressed={at >= 0}
              disabled={busy}
              onClick={() => tap(p.participant_id)}
              className={cn(
                "flex min-h-11 items-center justify-between gap-3 rounded-lg border px-3 py-2 text-left text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-ball disabled:opacity-50",
                at >= 0 ? "border-ball/55 bg-ball/8" : "border-line/12 enabled:hover:border-line/28",
              )}
            >
              <span className="min-w-0 break-words">{p.name}</span>
              {at >= 0 && (
                <span className="shrink-0 rounded-full bg-ball px-2.5 py-1 text-xs font-bold text-ball-ink">
                  Team {Math.floor(at / 2) + 1}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {pairs.map((pair, i) => (
          <li key={i} aria-label={`Team ${i + 1}`} className="rounded-xl border border-line/12 p-3 text-sm">
            <p className="text-xs font-semibold text-line-dim">Team {i + 1}</p>
            {pair.map((id, n) => (
              <p key={n} className={cn("mt-1 break-words", id ? "font-semibold" : "text-line-dim")}>
                {id ? nameOf.get(id) : "Empty"}
              </p>
            ))}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button
          size="lg"
          variant="primary"
          loading={busy}
          disabled={next >= 0}
          onClick={() =>
            // The bracket can replace this panel before the answer comes, so wait for the promise.
            choose
              .mutateAsync(pairs.map((pair) => pair.filter((id): id is string => id !== null)))
              .then(() => start.mutateAsync(undefined))
              .then(() => toast({ tone: "success", message: "The bracket has started." }), failed)
          }
        >
          Start the bracket
        </Button>
        <Button size="lg" disabled={busy} onClick={onAutomatic}>
          Use automatic teams
        </Button>
        <Button size="lg" variant="ghost" disabled={busy} onClick={onAgain}>
          Choose again
        </Button>
      </div>
    </section>
  );
}

export const hasPlayoffBracket = (bracket: PlayoffBracketPayload) =>
  bracket.winners_rounds.length > 0 || bracket.losers_rounds.length > 0 || bracket.grand_final !== null;

/** The podium, the seeded teams and the bracket, for hosts and spectators alike. */
export function PlayoffBracketView({
  bracket,
  openMatch,
}: {
  bracket: PlayoffBracketPayload;
  openMatch?: (matchId: string) => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      {bracket.name && <h2 className="text-lg font-expanded font-bold">{bracket.name}</h2>}
      {/* ── Championship Podium Banner ── */}
      {bracket.podium.first && (
        <section
          aria-label="Championship Podium"
          className="app-panel overflow-hidden border-ball/35 bg-gradient-to-br from-ball/12 via-court-surface to-court-surface p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-xl border border-ball/35 bg-ball/15 text-accent">
                <Trophy className="size-4.5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-2xs font-bold tracking-[0.14em] text-accent uppercase">Final Standings</p>
                <h2 className="text-base font-expanded font-bold text-line sm:text-lg">
                  Championship Podium
                </h2>
              </div>
            </div>
            <span className="rounded-full border border-ball/30 bg-ball/12 px-2.5 py-1 text-2xs font-semibold text-accent">
              Completed
            </span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <PodiumCard place="1st — Champion" team={bracket.podium.first} rank={1} />
            {bracket.podium.second && (
              <PodiumCard place="2nd — Runner-Up" team={bracket.podium.second} rank={2} />
            )}
            {bracket.podium.third && <PodiumCard place="3rd Place" team={bracket.podium.third} rank={3} />}
          </div>
        </section>
      )}

      {/* ── Seeded Playoff Teams Preview ── */}
      {bracket.teams.length > 0 && (
        <section className="app-panel p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Users className="size-4 text-accent" aria-hidden="true" />
              <h3 className="text-sm font-bold text-line">Seeded Playoff Teams ({bracket.teams.length})</h3>
            </div>
            <span className="text-xs text-line-dim capitalize">{bracket.format.replaceAll("_", " ")}</span>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {bracket.teams.map((team) => {
              const podiumBadge =
                bracket.podium.first?.id === team.id
                  ? "1st"
                  : bracket.podium.second?.id === team.id
                    ? "2nd"
                    : bracket.podium.third?.id === team.id
                      ? "3rd"
                      : null;
              const isOut = Boolean(team.eliminated && !podiumBadge);

              return (
                <div
                  key={team.id}
                  className={cn(
                    "flex min-w-0 items-center justify-between rounded-xl border px-3 py-2.5 text-sm transition-colors",
                    isOut
                      ? "border-line/10 bg-court-deep/20 text-line-dim"
                      : podiumBadge === "1st"
                        ? "border-ball/40 bg-ball/10 text-line"
                        : "border-line/15 bg-court-raised/50 text-line",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-md bg-ball/12 text-[11px] font-bold text-accent">
                      #{team.seed}
                    </span>
                    <AvatarStack players={team.members} className={cn(isOut && "opacity-60")} />
                    <span className={cn("truncate font-medium", isOut && "line-through opacity-75")}>
                      {team.name}
                    </span>
                  </span>
                  {podiumBadge ? (
                    <span className="ml-2 shrink-0 rounded-full border border-ball/35 bg-ball/12 px-2 py-0.5 text-2xs font-bold text-accent">
                      {podiumBadge}
                    </span>
                  ) : isOut ? (
                    <span className="ml-2 shrink-0 rounded-full border border-line/12 px-2 py-0.5 text-2xs font-semibold text-line-dim">
                      Out
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ── Interactive Playoff Bracket ── */}
      {hasPlayoffBracket(bracket) && (
        <div className="flex flex-col gap-5">
          {bracket.winners_rounds.length > 0 && (
            <BracketSection
              title={bracket.format === "double_elimination" ? "Upper Bracket" : "Playoff Bracket"}
              rounds={bracket.winners_rounds}
              openMatch={openMatch}
            />
          )}

          {bracket.losers_rounds.length > 0 && (
            <BracketSection title="Lower Bracket" rounds={bracket.losers_rounds} openMatch={openMatch} />
          )}

          {(bracket.grand_final || bracket.grand_final_reset || bracket.third_place) && (
            <section className="app-panel p-4 sm:p-5">
              <h3 className="text-sm font-bold text-line">Finals & Placement</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {bracket.grand_final && (
                  <BracketMatchCard match={bracket.grand_final} label="Grand Final" openMatch={openMatch} />
                )}
                {bracket.grand_final_reset && (
                  <BracketMatchCard
                    match={bracket.grand_final_reset}
                    label="Grand Final Reset"
                    openMatch={openMatch}
                  />
                )}
                {bracket.third_place && (
                  <BracketMatchCard
                    match={bracket.third_place}
                    label="3rd Place Match"
                    openMatch={openMatch}
                  />
                )}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function PodiumCard({ place, team, rank }: { place: string; team: PlayoffTeamInfo; rank: 1 | 2 | 3 }) {
  return (
    <div
      className={cn(
        "flex items-start justify-between gap-2 rounded-xl border px-3.5 py-3",
        rank === 1 ? "border-ball/45 bg-court-surface shadow-sm" : "border-line/12 bg-court-surface/75",
      )}
    >
      <div className="min-w-0">
        <p
          className={cn(
            "text-2xs font-bold tracking-wider uppercase",
            rank === 1 ? "text-accent" : "text-line-dim",
          )}
        >
          {place}
        </p>
        <p className="mt-1 flex min-w-0 items-center gap-2 text-base font-bold text-line">
          <AvatarStack players={team.members} />
          <span className="truncate">{team.name}</span>
        </p>
      </div>
      <Medal
        className={cn("mt-0.5 size-4.5 shrink-0", rank === 1 ? "text-accent" : "text-line-dim")}
        aria-hidden="true"
      />
    </div>
  );
}

function BracketSection({
  title,
  rounds,
  openMatch,
}: {
  title: string;
  rounds: PlayoffBracketRound[];
  openMatch?: (matchId: string) => void;
}) {
  return (
    <section className="app-panel p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-line">{title}</h3>
        <span className="text-[11px] text-line-dim">
          {rounds.length} {rounds.length === 1 ? "round" : "rounds"}
        </span>
      </div>
      <div className="mt-4 flex gap-6 overflow-x-auto pb-2">
        {rounds.map((round, roundIdx) => (
          <div key={round.round_number} className="relative flex min-w-[240px] flex-col gap-3">
            <div className="rounded-lg border border-line/10 bg-court-deep/35 px-3 py-1.5 text-center text-xs font-bold tracking-wide text-line-dim uppercase">
              {round.round_name}
            </div>
            <div className="flex flex-1 flex-col justify-around gap-4">
              {round.matches.map((match) => (
                <div key={match.id} className="relative flex items-center">
                  <div className="w-full">
                    <BracketMatchCard match={match} openMatch={openMatch} />
                  </div>
                  {roundIdx < rounds.length - 1 && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none -mr-6 h-px w-6 shrink-0 bg-line/20"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function BracketTeamName({ team, empty }: { team: PlayoffTeamInfo | null; empty: string }) {
  if (!team) return <span className="truncate">{empty}</span>;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <AvatarStack players={team.members} />
      <span className="truncate">
        #{team.seed} {team.name}
      </span>
    </span>
  );
}

function BracketMatchCard({
  match,
  label,
  openMatch,
}: {
  match: PlayoffBracketMatch;
  label?: string;
  openMatch?: (matchId: string) => void;
}) {
  const canOpen = Boolean(openMatch && match.game_match_id);
  const aWon = match.winner_side === 0;
  const bWon = match.winner_side === 1;

  return (
    <div
      onClick={() => {
        if (canOpen && match.game_match_id) {
          openMatch?.(match.game_match_id);
        }
      }}
      role={canOpen ? "button" : undefined}
      tabIndex={canOpen ? 0 : undefined}
      onKeyDown={(e) => {
        if (canOpen && match.game_match_id && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          openMatch?.(match.game_match_id);
        }
      }}
      className={cn(
        "rounded-xl border border-line/15 bg-court-raised/45 p-3 text-xs transition-colors",
        canOpen &&
          "cursor-pointer hover:border-ball/55 focus-visible:ring-2 focus-visible:ring-ball focus-visible:outline-none",
        match.status === "in_progress" && "border-ball/50 bg-ball/8",
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2 text-[11px] text-line-dim">
        <span className="font-semibold text-line-dim">
          {label ? `${label} · #${match.match_number}` : `Match #${match.match_number}`}
        </span>
        <span
          className={cn(
            "truncate rounded-full px-2 py-0.5 text-2xs font-semibold",
            match.court_name
              ? "border border-ball/30 bg-ball/10 text-accent"
              : "border border-line/12 bg-court-deep/30 text-line-dim",
          )}
        >
          {match.court_name ? match.court_name : match.is_bye ? "BYE" : match.status.replace("_", " ")}
        </span>
      </div>

      <div className="flex flex-col gap-1.5">
        <div
          className={cn(
            "flex items-center justify-between rounded-lg border px-2.5 py-1.5",
            aWon
              ? "border-ball/35 bg-ball/12 font-semibold text-line"
              : "border-line/10 bg-court-surface/70 text-line",
          )}
        >
          <BracketTeamName team={match.team_a_info} empty="TBD" />
          {aWon && <CheckCircle2 className="ml-1.5 size-3.5 shrink-0 text-accent" aria-hidden="true" />}
        </div>

        <div
          className={cn(
            "flex items-center justify-between rounded-lg border px-2.5 py-1.5",
            bWon
              ? "border-ball/35 bg-ball/12 font-semibold text-line"
              : "border-line/10 bg-court-surface/70 text-line",
          )}
        >
          <BracketTeamName team={match.team_b_info} empty={match.is_bye ? "BYE" : "TBD"} />
          {bWon && <CheckCircle2 className="ml-1.5 size-3.5 shrink-0 text-accent" aria-hidden="true" />}
        </div>
      </div>

      {match.score && (
        <div className="mt-2 flex items-center justify-end gap-1.5 border-t border-line/10 pt-1.5 text-[11px] font-bold text-accent">
          <span>{match.status === "completed" ? "Final" : "Score"}</span>
          <span>{match.score}</span>
        </div>
      )}
    </div>
  );
}
