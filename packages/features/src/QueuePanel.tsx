import { useState } from "react";
import { ArrowUp, ChevronRight, Coffee, ListOrdered, RotateCcw, Search, Users } from "lucide-react";
import type { DashboardGroup, DashboardQueue } from "@courtflex/api";
import { useParticipantControl } from "@courtflex/api";
import { Button, cn, Sheet, useToast } from "@courtflex/ui";
import { AvatarStack } from "./avatar/AvatarStack";

const minutesSince = (iso: string, now: number) =>
  Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));

const BUSY_STATES = ["reserved", "called", "on_court", "playing"];

/** A session can hold 100 players. Draw the line 40 rows at a time. */
const PAGE_SIZE = 40;

const actionButton =
  "grid size-10 shrink-0 place-items-center rounded-full text-line-dim transition-colors hover:bg-court-raised hover:text-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ball active:scale-95 sm:size-9";

/** The sidebar trigger. The list itself only reads the queue data when it opens. */
export function QueueButton({ waiting, onOpen }: { waiting: number; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="app-card flex min-h-12 min-w-0 items-center gap-2 px-3 py-2.5 text-left transition-colors hover:bg-court-raised/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ball active:scale-[0.99] sm:gap-3 sm:px-3.5"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-full border border-line/15 bg-court-raised/45 text-line-dim max-[24rem]:hidden">
        <ListOrdered className="size-4" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-bold">Queue</span>
        <span className="block truncate text-xs text-line-dim">
          {waiting > 0 ? `${waiting} waiting` : "No one is waiting"}
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-line-dim" aria-hidden />
    </button>
  );
}

/** The queue in the right sidebar: searchable and paged, so 100 players stay usable. */
export function QueueSheet({
  queue,
  groups = [],
  manage,
  sessionId,
  now,
  playersPerMatch = 4,
  open,
  onClose,
}: {
  queue: DashboardQueue;
  groups?: DashboardGroup[];
  manage: boolean;
  sessionId: string;
  now: number;
  playersPerMatch?: number;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Queue"
      description={
        queue.total_waiting > 0
          ? `${queue.total_waiting} waiting${queue.avg_wait_minutes > 0 ? ` · about ${Math.round(queue.avg_wait_minutes)} min average` : ""}. ${groups.length ? "Each group has its own line." : `Top ${Math.min(playersPerMatch, queue.total_waiting)} go on next.`}`
          : "The line is empty."
      }
    >
      <QueueList
        queue={queue}
        groups={groups}
        manage={manage}
        sessionId={sessionId}
        now={now}
        playersPerMatch={playersPerMatch}
      />
    </Sheet>
  );
}

export function QueuePanel({
  queue,
  manage,
  sessionId,
  now,
  playersPerMatch = 4,
}: {
  queue: DashboardQueue;
  manage: boolean;
  sessionId: string;
  now: number;
  playersPerMatch?: number;
}) {
  return (
    <section aria-labelledby="queue-h" className="app-card overflow-hidden">
      <div className="px-4 pt-4 pb-3 sm:px-6 sm:pt-6">
        <p className="app-eyebrow">
          <ListOrdered className="size-3.5" aria-hidden />
          Queue
        </p>
        <h3 id="queue-h" className="mt-1 text-base font-bold tracking-[-0.02em]">
          Waiting list
        </h3>
      </div>
      <div className="px-2 pb-4 sm:px-4">
        <QueueList
          queue={queue}
          groups={[]}
          manage={manage}
          sessionId={sessionId}
          now={now}
          playersPerMatch={playersPerMatch}
        />
      </div>
    </section>
  );
}

function QueueList({
  queue,
  groups,
  manage,
  sessionId,
  now,
  playersPerMatch,
}: {
  queue: DashboardQueue;
  groups: DashboardGroup[];
  manage: boolean;
  sessionId: string;
  now: number;
  playersPerMatch: number;
}) {
  const control = useParticipantControl(sessionId);
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);

  const term = search.trim().toLowerCase();
  const matchName = (name: string) => term === "" || name.toLowerCase().includes(term);

  const [groupId, setGroupId] = useState("");
  const group = groups.find((g) => g.id === groupId) ?? groups[0];
  const waiting = queue.participants.filter(
    (p) => p.position > 0 && (!group || p.group_id === group.id) && matchName(p.player.name),
  );
  const busy = queue.participants.filter(
    (p) =>
      p.position <= 0 && p.state !== undefined && BUSY_STATES.includes(p.state) && matchName(p.player.name),
  );
  // Checked in, but in no group: not in any line yet.
  const ungrouped = queue.participants.filter(
    (p) => groups.length > 0 && p.position <= 0 && p.state === "waiting" && matchName(p.player.name),
  );
  const resting = queue.participants.filter(
    (p) =>
      p.position <= 0 &&
      !ungrouped.includes(p) &&
      !(p.state !== undefined && BUSY_STATES.includes(p.state)) &&
      matchName(p.player.name),
  );

  const shown = waiting.slice(0, visible);

  const act = (participantId: string, action: string, msg?: string) =>
    control.mutate(
      { participantId, action },
      {
        onSuccess: (r) => {
          if (r.offline === true)
            toast({ tone: "info", message: "Saved on this device. It'll be sent when you're back online." });
          else if (msg) toast({ tone: "success", message: msg });
        },
        onError: (e) => toast({ tone: "error", message: e.message }),
      },
    );

  /** Detail line stays on one row inside narrow cards, so this lives in the row title. */
  const lastPlayedTitle = (iso?: string | null, waitingSince?: string) => {
    if (iso) {
      const minutes = minutesSince(iso, now);
      return minutes === 0 ? "Last played just now" : `Last played ${minutes} minutes ago`;
    }
    return waitingSince ? "First game today" : "Not played yet";
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Search — a must when 100 players are in the room */}
      <label className="relative block">
        <span className="sr-only">Search the queue</span>
        <Search
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
          aria-hidden
        />
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setVisible(PAGE_SIZE);
          }}
          placeholder="Search a player"
          className="h-10 w-full rounded-full border border-line/15 bg-court-deep/40 pr-3 pl-9 text-sm placeholder:text-line-dim/70 focus-visible:border-ball focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ball"
        />
      </label>

      {groups.length > 0 && (
        <div role="group" aria-label="Skill group" className="flex flex-wrap gap-2">
          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={g.id === group?.id}
              onClick={() => {
                setGroupId(g.id);
                setVisible(PAGE_SIZE);
              }}
              className={cn(
                "min-h-9 rounded-full border px-3 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ball",
                g.id === group?.id
                  ? "border-ball/60 bg-ball/12 text-accent"
                  : "border-line/15 text-line-dim hover:border-line/35",
              )}
            >
              {g.name} ({g.waiting})
            </button>
          ))}
        </div>
      )}

      {ungrouped.length > 0 && (
        <p className="rounded-xl border border-signal-amber/50 bg-signal-amber/8 p-3 text-xs">
          <span className="font-semibold">No group yet: </span>
          {ungrouped.map((p) => p.player.name).join(", ")}
        </p>
      )}

      {/* Waiting list */}
      {waiting.length === 0 ? (
        <div className="flex flex-col items-start gap-2 py-2">
          <span className="grid size-10 place-items-center rounded-full border border-line-faint/70 bg-court-raised/40 text-line-dim">
            <Users className="size-4" aria-hidden />
          </span>
          <p className="text-sm font-semibold">
            {term === "" ? "No one is waiting" : "No player matches that name"}
          </p>
          <p className="text-xs text-line-dim">
            {term !== ""
              ? "Clear the search to see the whole line."
              : manage
                ? "Players join the line after checking in or finishing a game."
                : "Everyone is on a court."}
          </p>
        </div>
      ) : (
        <div>
          {waiting.length >= playersPerMatch && (
            <p className="mb-1 px-2 text-2xs font-bold tracking-[0.14em] text-accent uppercase">Next game</p>
          )}

          <ol className="divide-y divide-line/5">
            {shown.map((w, i) => {
              const isNextGroup = w.position > 0 && w.position <= playersPerMatch;
              const waitMin = w.waiting_minutes ?? minutesSince(w.waiting_since, now);

              return (
                <li
                  key={w.participant_id}
                  title={lastPlayedTitle(w.last_played_at, w.waiting_since)}
                  className={cn(
                    "flex min-h-12 items-center gap-3 px-2 py-2.5",
                    isNextGroup && "bg-court-surface/60",
                  )}
                >
                  {/* Position */}
                  <span
                    className={cn(
                      "grid size-9 shrink-0 place-items-center rounded-full text-sm font-extrabold font-condensed tabular-nums",
                      isNextGroup
                        ? "border border-ball/25 bg-ball/10 text-accent"
                        : "border border-line-faint text-line-dim",
                    )}
                  >
                    {w.position}
                  </span>

                  <AvatarStack players={[w.player]} size="sm" />

                  {/* Player info */}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm leading-tight font-semibold">{w.player.name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[0.7rem] text-line-dim">
                      <span className="font-semibold">{w.state_label ?? "Waiting"}</span>
                      <span aria-hidden>·</span>
                      <span>{waitMin > 0 ? `${waitMin} min wait` : "just joined"}</span>
                      <span aria-hidden>·</span>
                      <span>
                        {w.games_played} {w.games_played === 1 ? "game" : "games"}
                      </span>
                      <FairnessIndicator score={w.fairness_score} />
                    </p>
                  </div>

                  {/* Actions */}
                  {manage && (
                    <span className="flex shrink-0 items-center">
                      {i > 0 && (
                        <button
                          type="button"
                          onClick={() => act(w.participant_id, "move-up")}
                          className={actionButton}
                          aria-label={`Move ${w.player.name} up one place`}
                        >
                          <ArrowUp className="size-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => act(w.participant_id, "rest", `${w.player.name} is sitting out.`)}
                        className={actionButton}
                        aria-label={`Let ${w.player.name} sit out`}
                      >
                        <Coffee className="size-4" />
                      </button>
                    </span>
                  )}
                </li>
              );
            })}
          </ol>

          {waiting.length > shown.length && (
            <Button
              variant="secondary"
              className="mt-2 w-full"
              onClick={() => setVisible((v) => v + PAGE_SIZE)}
            >
              Show {Math.min(PAGE_SIZE, waiting.length - shown.length)} more
              <span className="text-line-dim">
                ({shown.length}/{waiting.length})
              </span>
            </Button>
          )}
        </div>
      )}

      {/* On court or called */}
      {busy.length > 0 && (
        <div className="border-t border-line-faint pt-3">
          <p className="mb-2.5 text-2xs font-bold tracking-[0.14em] text-line-dim uppercase">
            On court / called <span className="tabular-nums">({busy.length})</span>
          </p>
          <ul className="flex flex-col gap-1.5">
            {busy.map((b) => (
              <li
                key={b.participant_id}
                className="flex items-center justify-between gap-3 rounded-lg border border-line-faint bg-court-deep/25 px-3 py-2"
              >
                <span className="min-w-0">
                  <span className="block truncate text-xs font-semibold">{b.player.name}</span>
                  <span className="block text-2xs text-line-dim">
                    {b.games_played} {b.games_played === 1 ? "game" : "games"} played
                    {b.match_status ? ` · ${b.match_status.replace(/_/g, " ")}` : ""}
                  </span>
                </span>
                <span className="shrink-0 rounded-full border border-ball/25 bg-ball/10 px-2 py-0.5 text-2xs font-bold tracking-[0.08em] text-accent uppercase">
                  {b.state_label ?? b.state}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Sitting out */}
      {resting.length > 0 && (
        <div className="border-t border-line-faint pt-3">
          <p className="mb-2.5 text-2xs font-bold tracking-[0.14em] text-line-dim uppercase">
            Sitting out <span className="tabular-nums">({resting.length})</span>
          </p>
          <ul className="flex flex-wrap gap-2">
            {resting.map((r) => (
              <li
                key={r.participant_id}
                className="flex max-w-full items-center gap-1.5 rounded-full border border-line-faint bg-court-deep/25 py-1 pr-1 pl-3"
              >
                <span className="min-w-0 truncate text-xs font-semibold">{r.player.name}</span>
                {manage && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => act(r.participant_id, "return", `${r.player.name} is back in line.`)}
                  >
                    <RotateCcw className="size-3" aria-hidden />
                    Back
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function FairnessIndicator({ score }: { score: number }) {
  if (score <= 0) return null;

  return (
    <span
      className={cn(
        "inline-block size-1.5 shrink-0 rounded-full",
        score >= 0.7 ? "bg-field" : score >= 0.4 ? "bg-signal-amber" : "bg-line-dim/50",
      )}
      title={`Priority: ${Math.round(score * 100)}%`}
      aria-label={`Fairness priority ${Math.round(score * 100)} percent`}
    />
  );
}
