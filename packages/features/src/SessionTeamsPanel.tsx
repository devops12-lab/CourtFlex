import { useState } from "react";
import { Shuffle, UserPlus } from "lucide-react";
import type { OpenPlayTeam, SessionDetail } from "@courtflex/api";
import { ApiError, useCreateTeam, useDeleteTeam, usePairRest, useTeams } from "@courtflex/api";
import {
  Button,
  cn,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Skeleton,
  useOnline,
  useToast,
} from "@courtflex/ui";
import { AvatarStack } from "./avatar/AvatarStack";

const isIn = (status: string) => ["registered", "checked_in", "completed"].includes(status);

/** Fixed-partner sessions only: the pairs, and who still has nobody to play with. */
export function usePairs(session: SessionDetail) {
  const applies = session.team_mode === "fixed_partners" && session.play_mode !== "singles";
  const teams = useTeams(applies ? session.id : undefined);
  // When someone leaves, their partner needs a new one.
  const pairs = (teams.data ?? []).filter((t) => t.complete ?? t.members.every((m) => isIn(m.status)));
  const taken = new Set(pairs.flatMap((t) => t.members.map((m) => m.participant_id)));
  const alone =
    applies && teams.data
      ? session.participants.filter(
          (p) => (p.status === "registered" || p.status === "checked_in") && !taken.has(p.id),
        )
      : [];
  return { applies, teams, pairs, alone };
}

/**
 * The pairs board: tap one player, then their partner. Pairs stay together every game.
 * They can be split until the session starts; late arrivals can be paired any time.
 */
export function SessionTeamsPanel({ session, canManage }: { session: SessionDetail; canManage: boolean }) {
  const { teams, pairs, alone } = usePairs(session);
  const create = useCreateTeam(session.id);
  const rest = usePairRest(session.id);
  const toast = useToast();
  const online = useOnline();
  const [first, setFirst] = useState<string | null>(null);
  const [name, setName] = useState("");

  const over = session.status === "completed" || session.status === "cancelled";
  const manage = canManage && !over;
  const started = session.status === "live";
  const groups = session.skill_groups?.groups ?? [];
  const mixing = groups.length === 0 || !!session.skill_groups?.allow_mixed;
  const chosen = alone.find((p) => p.id === first) ?? null;
  const busy = create.isPending || rest.isPending;

  const tap = (id: string) => {
    if (!chosen) return setFirst(id);
    if (chosen.id === id) return setFirst(null);
    create.mutate(
      { participant_ids: [chosen.id, id], name: name.trim() || undefined },
      {
        onSuccess: () => {
          const partner = alone.find((p) => p.id === id);
          toast({
            tone: "success",
            message: `${chosen.player.name} and ${partner?.player.name} are a pair.`,
          });
          setFirst(null);
          setName("");
        },
        onError: (e) =>
          toast({
            tone: "error",
            message: e instanceof ApiError ? (Object.values(e.errors)[0]?.[0] ?? e.message) : e.message,
          }),
      },
    );
  };

  if (teams.isPending)
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
      </div>
    );
  if (teams.error) return <ErrorState message={teams.error.message} onRetry={() => void teams.refetch()} />;

  return (
    <div className="flex flex-col gap-6">
      {manage && alone.length > 0 && (
        <section aria-labelledby="alone-h" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 id="alone-h" className="font-bold">
                {alone.length} {alone.length === 1 ? "player needs" : "players need"} a partner
              </h3>
              <p role="status" className="text-sm text-line-dim">
                {chosen
                  ? `Now tap ${chosen.player.name}'s partner.`
                  : alone.length === 1
                    ? "They wait until someone else joins."
                    : "Tap a player, then their partner."}
              </p>
            </div>
            {alone.length > 1 && (
              <Button
                loading={rest.isPending}
                disabled={!online || busy}
                onClick={() =>
                  rest.mutate(undefined, {
                    onSuccess: ({ made, left }) => {
                      setFirst(null);
                      toast({
                        tone: made > 0 ? "success" : "error",
                        message:
                          made === 0
                            ? "Nobody could be paired. Check that everyone has a group."
                            : left > 0
                              ? `${made} ${made === 1 ? "pair" : "pairs"} made. ${left} still ${left === 1 ? "needs" : "need"} a partner.`
                              : `Everyone has a partner.`,
                      });
                    },
                    onError: (e) => toast({ tone: "error", message: e.message }),
                  })
                }
              >
                <Shuffle className="size-4" aria-hidden />
                Pair everyone
              </Button>
            )}
          </div>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {alone.map((p) => {
              const on = p.id === chosen?.id;
              const group = groups.find((g) => g.id === p.group_id);
              const apart = !!chosen && !on && !mixing && chosen.group_id !== p.group_id;
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    aria-pressed={on}
                    disabled={!online || busy || apart || alone.length === 1}
                    onClick={() => tap(p.id)}
                    className={cn(
                      "flex min-h-12 w-full items-center gap-3 rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ball disabled:cursor-not-allowed disabled:opacity-50",
                      on
                        ? "border-ball/55 bg-ball/8"
                        : "border-line/12 bg-court-deep/20 enabled:hover:border-line/28",
                    )}
                  >
                    <AvatarStack players={[p.player]} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{p.player.name}</span>
                      {groups.length > 0 && (
                        <span className="block text-xs text-line-dim">{group?.name ?? "No group yet"}</span>
                      )}
                    </span>
                    {chosen && !on && !apart && (
                      <UserPlus className="size-4 shrink-0 text-line-dim" aria-hidden />
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          {chosen && (
            <details className="text-sm">
              <summary className="tap cursor-pointer py-1 text-line-dim hover:text-line">
                Give the pair a name
              </summary>
              <Field label="Pair name (optional)" className="mt-1 max-w-sm">
                {(p) => (
                  <Input
                    {...p}
                    maxLength={120}
                    value={name}
                    placeholder="Smash Sisters"
                    onChange={(e) => setName(e.target.value)}
                  />
                )}
              </Field>
            </details>
          )}
        </section>
      )}

      {pairs.length === 0 ? (
        !(manage && alone.length > 0) && (
          <EmptyState
            title="No pairs yet"
            body={
              manage
                ? "Players show up here once they register. Then you pair them."
                : "The host hasn't paired anyone yet."
            }
          />
        )
      ) : (
        <section aria-labelledby="pairs-h" className="flex flex-col gap-3">
          <div>
            <h3 id="pairs-h" className="font-bold">
              {pairs.length} {pairs.length === 1 ? "pair" : "pairs"}
            </h3>
            <p className="text-sm text-line-dim">
              {manage && started
                ? "Partners stay together, so pairs can't be split after the start."
                : "Partners stay together every game."}
            </p>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {pairs.map((team) => (
              <li key={team.id}>
                <Pair team={team} canSplit={manage && !started} sessionId={session.id} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Pair({ team, canSplit, sessionId }: { team: OpenPlayTeam; canSplit: boolean; sessionId: string }) {
  const remove = useDeleteTeam(sessionId);
  const toast = useToast();
  const online = useOnline();
  const names = team.members.map((m) => m.player.name);

  return (
    <div className="flex min-h-14 items-center gap-3 rounded-xl border border-line/12 px-3 py-2">
      <AvatarStack players={team.members.map((m) => m.player)} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold break-words">{names.join(" & ")}</p>
        {!/^Team \d+$/.test(team.name) && <p className="truncate text-xs text-line-dim">{team.name}</p>}
      </div>
      {canSplit && (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Split ${names.join(" and ")}`}
          loading={remove.isPending}
          disabled={!online}
          onClick={() =>
            remove.mutate(team.id, {
              onSuccess: () => toast({ tone: "success", message: "Pair split." }),
              onError: (e) => toast({ tone: "error", message: e.message }),
            })
          }
        >
          Split
        </Button>
      )}
    </div>
  );
}
