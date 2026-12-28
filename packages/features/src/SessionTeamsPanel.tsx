import { useState } from "react";
import type { OpenPlayTeam, SessionDetail } from "@courtflex/api";
import { ApiError, useCreateTeam, useDeleteTeam, useTeams } from "@courtflex/api";
import {
  Button,
  cn,
  EmptyState,
  Field,
  Input,
  Sheet,
  Skeleton,
  useOnline,
  useToast,
  ConfirmSheet,
} from "@courtflex/ui";
import { participantStatusLabels } from "./labels";
import { AvatarStack } from "./avatar/AvatarStack";

/**
 * Fixed-partner teams for a session: pairs who signed up together and stay
 * partners across every round. The organizer registers them from the session's
 * player list before the session starts.
 */
export function SessionTeamsPanel({ session, canManage }: { session: SessionDetail; canManage: boolean }) {
  const teams = useTeams(session.id);
  const [creating, setCreating] = useState(false);
  const started = session.status === "live" || session.status === "completed";

  const taken = new Set((teams.data ?? []).flatMap((t) => t.members.map((m) => m.participant_id)));
  const eligible = session.participants.filter(
    (p) => (p.status === "registered" || p.status === "checked_in") && !taken.has(p.id),
  );

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-line-dim">
          {teams.data
            ? teams.data.length === 0
              ? "No teams registered yet."
              : `${teams.data.length} ${teams.data.length === 1 ? "team" : "teams"} registered. Partners stay together every round.`
            : ""}
        </p>
        {canManage && !started && (
          <Button size="sm" onClick={() => setCreating(true)} disabled={eligible.length < 2}>
            Add team
          </Button>
        )}
      </div>

      {canManage && !started && eligible.length < 2 && (
        <p className="text-sm text-line-dim">
          {teams.data && taken.size > 0
            ? "Every registered player is already on a team."
            : "Players need to register before you can pair them up."}
        </p>
      )}

      {teams.isLoading ? (
        <div className="flex flex-col gap-3">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-16" />
          ))}
        </div>
      ) : teams.error ? (
        <p className="text-sm text-signal-red">{teams.error.message}</p>
      ) : !teams.data?.length ? (
        <EmptyState
          title="No teams yet"
          body={
            canManage
              ? "Pair up registered players so their partnership is locked in before the first round."
              : "The host hasn't registered any fixed partnerships yet."
          }
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {teams.data.map((team) => (
            <li key={team.id}>
              <TeamRow team={team} canManage={canManage && !started} sessionId={session.id} />
            </li>
          ))}
        </ul>
      )}

      {canManage && !started && (
        <CreateTeamSheet
          session={session}
          eligible={eligible}
          open={creating}
          onClose={() => setCreating(false)}
        />
      )}
    </div>
  );
}

function TeamRow({
  team,
  canManage,
  sessionId,
}: {
  team: OpenPlayTeam;
  canManage: boolean;
  sessionId: string;
}) {
  const remove = useDeleteTeam(sessionId);
  const toast = useToast();
  const online = useOnline();
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="app-card flex items-center gap-3 px-4 py-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ball/12 text-xs font-bold text-accent">
        {team.seed ?? (team.name.replace(/^\D+/, "") || "•")}
      </span>
      <AvatarStack players={team.members.map((m) => m.player)} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{team.name}</p>
        <p className="truncate text-xs text-line-dim">
          {team.members.map((m) => m.player.name).join(" & ")}
          <span className="ml-2">
            {team.members.map((m) => participantStatusLabels[m.status].toLowerCase()).join(" / ")}
          </span>
        </p>
      </div>
      {canManage && (
        <Button
          variant="ghost"
          size="sm"
          disabled={!online || remove.isPending}
          onClick={() => setConfirming(true)}
        >
          Remove
        </Button>
      )}
      {confirming && (
        <ConfirmSheet
          open
          onClose={() => setConfirming(false)}
          title={`Remove ${team.name}?`}
          body="Both players stay in the session, without a partner."
          confirmLabel="Remove team"
          keepLabel="Keep team"
          pending={remove.isPending}
          onConfirm={() =>
            remove.mutate(team.id, {
              onSuccess: () => toast({ tone: "success", message: `${team.name} removed.` }),
              onError: (e) => toast({ tone: "error", message: e.message }),
              onSettled: () => setConfirming(false),
            })
          }
        />
      )}
    </div>
  );
}

function CreateTeamSheet({
  session,
  eligible,
  open,
  onClose,
}: {
  session: SessionDetail;
  eligible: SessionDetail["participants"];
  open: boolean;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<string[]>([]);
  const [name, setName] = useState("");
  const create = useCreateTeam(session.id);
  const toast = useToast();
  const online = useOnline();
  const close = () => {
    create.reset();
    setPicked([]);
    setName("");
    onClose();
  };
  const toggle = (id: string) =>
    setPicked((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : prev.length < 2 ? [...prev, id] : prev,
    );

  return (
    <Sheet
      open={open}
      onClose={close}
      title="Register a team"
      description={`Pick two players for ${session.title}. They stay partners for every round.`}
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (picked.length !== 2) return;
          create.mutate(
            { participant_ids: [picked[0]!, picked[1]!], name: name.trim() || undefined },
            {
              onSuccess: () => {
                toast({ tone: "success", message: "Team registered." });
                close();
              },
            },
          );
        }}
      >
        <Field
          label="Players"
          error={create.error instanceof ApiError ? create.error.field("participant_ids") : undefined}
        >
          {() => (
            <ul className="flex max-h-72 flex-col gap-1.5 overflow-y-auto">
              {eligible.map((p) => {
                const on = picked.includes(p.id);
                return (
                  <li key={p.id}>
                    <label
                      className={cn(
                        "flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ball",
                        on
                          ? "border-ball/55 bg-ball/8 text-accent"
                          : "border-line/12 bg-court-deep/20 hover:border-line/28",
                      )}
                    >
                      <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(p.id)} />
                      <span
                        className={cn(
                          "flex size-5 items-center justify-center rounded-full border text-2xs font-bold",
                          on ? "border-ball bg-ball text-white" : "border-line-dim/60",
                        )}
                        aria-hidden
                      >
                        {on ? "✓" : ""}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{p.player.name}</span>
                      <span className="text-xs text-line-dim">{participantStatusLabels[p.status]}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </Field>
        <Field
          label="Team name (optional)"
          error={create.error instanceof ApiError ? create.error.field("name") : undefined}
        >
          {(p) => (
            <Input
              {...p}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Smash Sisters"
            />
          )}
        </Field>
        {create.error && !(create.error instanceof ApiError) && (
          <p className="text-sm text-signal-red">{create.error.message}</p>
        )}
        <div className="flex gap-3">
          <Button
            type="submit"
            size="lg"
            className="flex-1"
            loading={create.isPending}
            disabled={picked.length !== 2 || !online}
          >
            {picked.length === 2 ? "Register team" : "Pick two players"}
          </Button>
          <Button type="button" size="lg" onClick={close}>
            Cancel
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
