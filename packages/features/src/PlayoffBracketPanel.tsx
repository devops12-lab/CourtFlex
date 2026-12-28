import { useState } from "react";
import { Award, CheckCircle2, Lock, Medal, Play, Shuffle, Trophy, Users } from "lucide-react";
import type {
  PlayoffBracketMatch,
  PlayoffBracketPayload,
  PlayoffBracketRound,
  PlayoffPairingStrategy,
  PlayoffTeamInfo,
  SessionDetail,
  SkillGroup,
} from "@courtflex/api";
import {
  useFreezeQualifying,
  useGeneratePlayoffBracket,
  useGeneratePlayoffTeams,
  usePlayoffBracket,
  useQualifyingStatus,
} from "@courtflex/api";
import { Button, cn, ErrorState, Select, Skeleton, useOnline, useToast } from "@courtflex/ui";
import { AvatarStack } from "./avatar/AvatarStack";
import { Chip } from "./SkillGroupCard";

const PAIRING_OPTIONS: Array<{ value: PlayoffPairingStrategy; label: string }> = [
  { value: "balanced_seed", label: "Balanced Seed (1+8, 2+7, 3+6, 4+5)" },
  { value: "ranked", label: "Ranked Pairing (1+2, 3+4, 5+6, 7+8)" },
  { value: "skill_balanced", label: "Skill Balanced (Highest + Lowest Rating)" },
  { value: "random", label: "Random Seeded Pairing" },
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
  const current = options.find((o) => o.id === chosen) ?? options[0];

  if (!current) {
    return canManage ? (
      <div className="app-panel border-dashed p-8 text-center">
        <Award className="mx-auto size-8 text-line-dim" aria-hidden="true" />
        <p className="mt-2 text-sm font-semibold text-line">No group has playoffs</p>
        <p className="mt-1 text-xs text-line-dim">Turn them on for a group in the Groups tab.</p>
      </div>
    ) : null;
  }

  return (
    <div className="flex flex-col gap-4">
      {options.length > 1 && (
        <div role="group" aria-label="Playoffs of" className="flex flex-wrap gap-2">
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
  const toast = useToast();
  const isLive = session.status === "live";

  const qualQuery = useQualifyingStatus(session.id, true, group?.id);
  const bracketQuery = usePlayoffBracket(session.id, isLive, group?.id);

  const freezeMutation = useFreezeQualifying(session.id, group?.id);
  const teamsMutation = useGeneratePlayoffTeams(session.id, group?.id);
  const bracketMutation = useGeneratePlayoffBracket(session.id, group?.id);

  const [pairingStrategy, setPairingStrategy] = useState<PlayoffPairingStrategy>(
    group?.playoff_config?.pairing_strategy ?? "balanced_seed",
  );
  const [qualifyCount, setQualifyCount] = useState<string>(
    group?.playoff_config?.qualify_count ? String(group.playoff_config.qualify_count) : "",
  );
  // Fixed partners and singles players have nobody to be paired with.
  const needsPairing = session.play_mode !== "singles" && session.team_mode !== "fixed_partners";

  const serverQualifyCount = qualQuery.data?.status?.qualify_count;
  const activeCount = qualQuery.data?.status?.active_participants_count ?? 0;
  const serverQualifyMode = qualQuery.data?.status?.qualify_mode;

  // An empty box takes the session's own number as soon as it is known.
  if (qualifyCount === "") {
    if (serverQualifyMode === "all_checked_in" && activeCount >= 2) setQualifyCount(String(activeCount));
    else if (serverQualifyCount != null) setQualifyCount(String(serverQualifyCount));
  }

  const effectiveQualifyCount = Number(
    qualifyCount || (activeCount >= 2 ? activeCount : serverQualifyCount || 8),
  );

  const qualifyOptions = Array.from(
    new Set([
      ...(activeCount >= 2 ? [activeCount] : []),
      ...(qualifyCount ? [Number(qualifyCount)] : []),
      ...[4, 6, 8, 12, 16, 32].filter((n) => activeCount === 0 || n <= Math.max(activeCount, 4)),
    ]),
  ).sort((a, b) => b - a);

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
      {/* ── Organizer Playoff Pipeline Controls ── */}
      {manage && !hasBracket && (
        <section className="app-panel p-4 sm:p-5">
          <div className="flex flex-col gap-1">
            <p className="app-eyebrow">Playoff Pipeline</p>
            <h2 className="text-base font-bold text-line sm:text-lg">
              {group ? (group.playoff_config?.name ?? `${group.name} playoffs`) : "Playoff Progression"}
            </h2>
            <p className="text-sm text-line-dim">
              Freeze qualifying standings, generate seeded playoff teams, and launch the elimination bracket.
            </p>
          </div>

          {qual && (
            <div className="mt-3.5 flex flex-wrap gap-2">
              <MetricPill label="Stage" value={qual.competition_stage.replace("_", " ")} />
              <MetricPill label="Completed qualifying" value={String(qual.completed_qualifying_matches)} />
              <MetricPill label="Active matches" value={String(qual.active_qualifying_matches)} />
              {qual.target_games_per_player != null && (
                <MetricPill
                  label={`At ${qual.target_games_per_player} games`}
                  value={`${qual.players_at_target} / ${qual.active_participants_count}`}
                />
              )}
            </div>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-line-dim">
              Qualifying Players / Teams
              <Select
                value={String(effectiveQualifyCount)}
                onChange={(e) => setQualifyCount(e.target.value)}
                aria-label="Qualifying count"
              >
                {qualifyOptions.map((n) => (
                  <option key={n} value={String(n)}>
                    {activeCount > 0 && n === activeCount ? `All ${n} checked-in players` : `Top ${n}`}
                  </option>
                ))}
              </Select>
              {activeCount > 0 && (
                <span className="text-[11px] font-normal text-line-dim">
                  {Math.min(effectiveQualifyCount, activeCount)} of {activeCount} checked-in players will
                  enter playoffs.
                </span>
              )}
            </label>

            {needsPairing && (
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-line-dim sm:col-span-2">
                Playoff Team Pairing Strategy
                <Select
                  value={pairingStrategy}
                  onChange={(e) => setPairingStrategy(e.target.value as PlayoffPairingStrategy)}
                  aria-label="Playoff pairing strategy"
                >
                  {PAIRING_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </Select>
              </label>
            )}
          </div>

          <div className="mt-4 flex flex-wrap gap-2.5 border-t border-line/10 pt-4">
            <Button
              variant="secondary"
              disabled={freezeMutation.isPending || (qual != null && !qual.can_freeze)}
              onClick={() =>
                freezeMutation.mutate(
                  { qualify_count: effectiveQualifyCount },
                  {
                    onSuccess: () => toast({ tone: "success", message: "Standings locked." }),
                    onError: (e) => toast({ tone: "error", message: e.message }),
                  },
                )
              }
            >
              <Lock className="size-4" aria-hidden="true" />
              1. Lock standings
            </Button>

            <Button
              variant="secondary"
              disabled={teamsMutation.isPending}
              onClick={() =>
                teamsMutation.mutate(
                  { pairing_strategy: pairingStrategy, qualify_count: effectiveQualifyCount },
                  {
                    onSuccess: () => toast({ tone: "success", message: "Playoff teams are ready." }),
                    onError: (e) => toast({ tone: "error", message: e.message }),
                  },
                )
              }
            >
              <Shuffle className="size-4" aria-hidden="true" />
              2. Make teams
            </Button>

            <Button
              variant="primary"
              disabled={bracketMutation.isPending}
              onClick={() =>
                bracketMutation.mutate(
                  { pairing_strategy: pairingStrategy, qualify_count: effectiveQualifyCount },
                  {
                    onSuccess: () => toast({ tone: "success", message: "The playoff bracket is ready." }),
                    onError: (e) => toast({ tone: "error", message: e.message }),
                  },
                )
              }
            >
              <Play className="size-4" aria-hidden="true" />
              3. Make bracket
            </Button>
          </div>
        </section>
      )}

      {hasBracket || bracket.teams.length > 0 ? (
        <PlayoffBracketView bracket={bracket} openMatch={openMatch} />
      ) : (
        !manage && (
          <div className="app-panel border-dashed p-8 text-center">
            <Award className="mx-auto size-8 text-line-dim" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-line">Playoff bracket not yet generated</p>
            <p className="mt-1 text-xs text-line-dim">
              Once qualifying rounds finish, the organizer will freeze standings and publish the playoff
              bracket here.
            </p>
          </div>
        )
      )}
    </div>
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

function MetricPill({ label, value }: { label: string; value: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line/12 bg-court-deep/30 px-2.5 py-1 text-xs text-line-dim">
      <span>{label}:</span>
      <strong className="font-semibold text-line capitalize">{value}</strong>
    </span>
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
