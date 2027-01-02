import { useState } from "react";
import { Users } from "lucide-react";
import type { DashboardGroup, DashboardState } from "@courtflex/api";
import { idsFromTeams } from "@courtflex/api";
import { Button, cn, Sheet } from "@courtflex/ui";
import { emptyPlaces, fits, pickPrompt, tapPlayer, teamOf, type TeamPlaces, teamsOf } from "./team-picks";

interface Choice {
  /** One player, or both partners of a pair. */
  ids: string[];
  name: string;
  detail: string;
  groupId?: string | null;
}

/** The host makes a match by tapping: the first two players are Team A, the next two Team B. */
export function MatchMaker({
  queue,
  courts,
  upNext,
  groups,
  allowMixed,
  partnerPairs,
  open,
  courtId,
  playersPerMatch,
  pending,
  onClose,
  onStart,
}: {
  queue: DashboardState["queue"];
  courts: DashboardState["courts"];
  upNext: DashboardState["up_next"];
  groups: DashboardGroup[];
  /** Whether the host lets one match mix groups. */
  allowMixed: boolean;
  /** Partners who stay together, by participant id. */
  partnerPairs?: string[][] | null;
  open: boolean;
  /** Null plans a match for the next free court. */
  courtId: string | null;
  playersPerMatch: number;
  pending: boolean;
  onClose: () => void;
  /** The ids in the order the server reads them. */
  onStart: (ids: string[]) => void;
}) {
  const [places, setPlaces] = useState<TeamPlaces>(() => emptyPlaces(playersPerMatch));
  // Closing the sheet starts the next match from empty.
  if (places.length !== playersPerMatch || (!open && places.some((p) => p !== null)))
    setPlaces(emptyPlaces(playersPerMatch));

  // Someone in a planned match or on a court can't be picked again.
  const busy = new Set(
    [...upNext, ...courts.flatMap((c) => (c.current_match ? [c.current_match] : []))]
      .flatMap((m) => [...m.team_a, ...m.team_b])
      .map((p) => p.id),
  );
  const byId = new Map(queue.participants.map((p) => [p.participant_id, p]));
  const court = courts.find((c) => c.court_id === courtId);
  const groupName = new Map(groups.map((g) => [g.id, g.name]));
  // A match stays in one group: the court's, or that of the first player picked.
  const first = places.find((p) => p !== null);
  const onlyGroup =
    groups.length === 0 || allowMixed
      ? undefined
      : (court?.group_id ?? (first ? byId.get(first)?.group_id : undefined));

  const free = queue.participants
    .filter((p) => (p.state === "waiting" || !p.state) && !busy.has(p.player.id))
    .filter((p) => groups.length === 0 || allowMixed || p.group_id)
    .filter((p) => !onlyGroup || p.group_id === onlyGroup);
  const freeIds = new Set(free.map((p) => p.participant_id));
  const pairs =
    playersPerMatch === 4 ? (partnerPairs ?? []).filter((pair) => pair.every((id) => freeIds.has(id))) : [];
  const paired = new Set(pairs.flat());

  const choices: Choice[] = free.flatMap((p) => {
    const pair = pairs.find((ids) => ids.includes(p.participant_id));
    // A pair shows once, where its first partner stands.
    if (pair && free.find((f) => pair.includes(f.participant_id)) !== p) return [];
    const ids = pair ?? [p.participant_id];
    return [
      {
        ids,
        name: ids.map((id) => byId.get(id)!.player.name).join(" & "),
        groupId: p.group_id,
        detail: [
          p.position > 0 ? `#${p.position} in line` : "Waiting",
          p.group_id ? groupName.get(p.group_id) : null,
          p.games_played > 0 ? `${p.games_played} ${p.games_played === 1 ? "game" : "games"}` : null,
        ]
          .filter(Boolean)
          .join(" · "),
      },
    ];
  });

  const { a, b } = teamsOf(places);
  const ready = places.every((p) => p !== null);
  const prompt = pickPrompt(places, paired.size > 0);
  const nameOf = (id: string | null) => (id ? (byId.get(id)?.player.name ?? "Player") : null);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Make a match"
      description={court ? `For ${court.court_name}` : "They play when a court is free."}
      footer={
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["Team A", a],
                ["Team B", b],
              ] as const
            ).map(([team, ids]) => (
              <section
                key={team}
                aria-label={team}
                className={cn(
                  "min-w-0 rounded-xl border p-3",
                  ids.every((id) => id !== null) ? "border-ball/50 bg-ball/8" : "border-line/12",
                )}
              >
                <h3 className="text-xs font-bold text-accent">{team}</h3>
                <ul className="mt-1 flex flex-col gap-0.5 text-sm">
                  {ids.map((id, i) => (
                    <li key={i} className={cn("truncate", id ? "font-semibold" : "text-line-dim")}>
                      {nameOf(id) ?? "Empty"}
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            disabled={!ready}
            loading={pending}
            onClick={() =>
              onStart(
                idsFromTeams(
                  a.filter((id): id is string => id !== null),
                  b.filter((id): id is string => id !== null),
                ),
              )
            }
          >
            {!ready ? prompt : court ? `Put them on ${court.court_name}` : "Add the match"}
          </Button>
        </div>
      }
    >
      {choices.length === 0 ? (
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <span className="grid size-12 place-items-center rounded-full border border-line-faint bg-court-raised/40">
            <Users className="size-5 text-line-dim" aria-hidden />
          </span>
          <div>
            <p className="font-semibold">Nobody is free</p>
            <p className="mt-1 text-sm text-line-dim">Everyone is playing or already in the next matches.</p>
          </div>
        </div>
      ) : (
        <>
          <p role="status" className="mb-2 text-sm font-semibold">
            {prompt}
          </p>
          <ul className="flex flex-col gap-1.5">
            {choices.map((choice) => {
              const team = teamOf(places, choice.ids[0]!);
              const blocked = !team && !fits(places, choice.ids);
              return (
                <li key={choice.ids[0]}>
                  <button
                    type="button"
                    aria-pressed={!!team}
                    disabled={blocked}
                    onClick={() => setPlaces(tapPlayer(places, choice.ids))}
                    className={cn(
                      "flex min-h-12 w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ball disabled:cursor-not-allowed disabled:opacity-45",
                      team
                        ? "border-ball/55 bg-ball/8"
                        : "border-line/12 bg-court-deep/20 enabled:hover:border-line/28",
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm leading-tight font-semibold break-words">
                        {choice.name}
                      </span>
                      <span className="mt-0.5 block text-xs text-line-dim">{choice.detail}</span>
                    </span>
                    {team && (
                      <span className="shrink-0 rounded-full bg-ball px-2.5 py-1 text-xs font-bold text-ball-ink">
                        Team {team}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Sheet>
  );
}
