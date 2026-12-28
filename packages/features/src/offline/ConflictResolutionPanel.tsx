import { useState } from "react";
import { AlertTriangle, Check, Clock, RotateCcw, Server, Smartphone } from "lucide-react";
import {
  ApiError,
  resolveConflictOnServer,
  syncEngine,
  type ConflictAction,
  type SyncConflictRecord,
} from "@courtflex/api";
import { Button, Textarea } from "@courtflex/ui";
import { describeConflict, readableDetails, thingName } from "./plain-words";

function RecordDetails({ payload }: { payload: Record<string, unknown> }) {
  const rows = readableDetails(payload);
  if (rows.length === 0) return <p className="text-xs text-line-dim">No details to show.</p>;
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-line-dim">{label}</dt>
          <dd className="min-w-0 break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const ACTION_LABELS: Record<ConflictAction, string> = {
  retry: "Try again",
  keep_server: "Keep what's saved now",
  apply_local: "Use mine instead",
  dismiss: "Hide this",
};

const when = (at: string | null | undefined) => {
  if (!at) return null;
  const date = new Date(at);
  return Number.isNaN(date.getTime())
    ? null
    : date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
};

/**
 * Changes CourtFlex couldn't apply, for whoever may settle them: the person who made them,
 * the venue's staff, the event's host, or an Admin. Each says what happened, who made it on
 * which device, both sides, and what was waiting on it. "Try again" sends it through every
 * check again; closing desk work without applying it needs a note. Every choice is recorded.
 */
export function ConflictResolutionPanel({
  conflicts,
  onResolved,
}: {
  conflicts: SyncConflictRecord[];
  onResolved: () => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<{ id: string; message: string } | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  if (conflicts.length === 0) {
    return (
      <div className="rounded-xl border border-line/12 bg-court-deep/30 p-4 text-sm text-line-dim">
        Nothing needs your choice.
      </div>
    );
  }

  const handleResolve = async (conflict: SyncConflictRecord, resolution: ConflictAction) => {
    const note = notes[conflict.id]?.trim();
    if (conflict.review?.needsNote && resolution !== "retry" && (!note || note.length < 3)) {
      setError({
        id: conflict.id,
        message: "Say what was done instead, for example that the cash was handed back.",
      });
      return;
    }
    setBusyId(conflict.id);
    setError(null);
    try {
      await resolveConflictOnServer(conflict.id, resolution, note || undefined);
      await syncEngine.refreshCounters();
      onResolved();
    } catch (err) {
      setError({
        id: conflict.id,
        message:
          err instanceof ApiError || err instanceof Error
            ? err.message
            : "Couldn't save your choice. Check your connection and try again.",
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {conflicts.map((conflict) => {
        const review = conflict.review;
        const busy = busyId === conflict.id;
        const actions: ConflictAction[] =
          review?.actions ??
          (conflict.entityType === "booking" && conflict.reason === "slot_taken"
            ? ["keep_server", "dismiss"]
            : ["keep_server", "apply_local", "dismiss"]);
        const madeAt = when(review?.madeAt ?? conflict.createdAt);
        const device = review?.device.name ?? review?.device.platform ?? null;

        return (
          <article
            key={conflict.id}
            aria-label={review?.summary ?? thingName(conflict.entityType)}
            className="rounded-xl border border-signal-red/30 bg-court-surface p-4"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-signal-red" aria-hidden />
              <div className="min-w-0">
                <p className="text-sm font-semibold">{review?.summary ?? thingName(conflict.entityType)}</p>
                <p className="text-xs text-line-dim">{review?.reasonText ?? describeConflict(conflict)}</p>
                {review?.message && <p className="mt-1 text-xs">{review.message}</p>}
                {(review?.madeBy || madeAt) && (
                  <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-2xs text-line-dim">
                    <Clock className="size-3" aria-hidden />
                    {[review?.madeBy?.name, device ? `on ${device}` : null, madeAt]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg border border-line/12 bg-court-deep/40 p-2.5">
                <p className="mb-1 flex items-center gap-1.5 text-2xs font-bold text-line-dim uppercase">
                  <Smartphone className="size-3.5" aria-hidden />
                  What was done offline
                </p>
                <RecordDetails payload={conflict.localPayload} />
              </div>
              <div className="rounded-lg border border-line/12 bg-court-deep/40 p-2.5">
                <p className="mb-1 flex items-center gap-1.5 text-2xs font-bold text-line-dim uppercase">
                  <Server className="size-3.5" aria-hidden />
                  What's saved now
                </p>
                <RecordDetails payload={conflict.serverPayload} />
              </div>
            </div>

            {review && review.waiting.length > 0 && (
              <div className="mt-3 rounded-lg border border-signal-amber/40 bg-signal-amber/8 p-2.5 text-xs">
                <p className="font-semibold">
                  {review.waiting.length === 1 ? "1 change is" : `${review.waiting.length} changes are`}{" "}
                  waiting on this:
                </p>
                <ul className="mt-1 list-disc pl-4">
                  {review.waiting.map((w) => (
                    <li key={w.clientOperationId}>{w.summary}</li>
                  ))}
                </ul>
                <p className="mt-1 text-line-dim">
                  {actions.includes("retry")
                    ? "Trying again sends them too. Closing this leaves them unsaved."
                    : "Closing this leaves them unsaved."}
                </p>
              </div>
            )}

            {review?.needsNote && (
              <div className="mt-3 flex flex-col gap-1 text-xs">
                <label htmlFor={`conflict-note-${conflict.id}`} className="font-semibold">
                  What was done instead (needed to close it without saving)
                </label>
                <Textarea
                  id={`conflict-note-${conflict.id}`}
                  rows={2}
                  maxLength={500}
                  value={notes[conflict.id] ?? ""}
                  onChange={(e) => setNotes((n) => ({ ...n, [conflict.id]: e.target.value }))}
                  placeholder="For example: cash handed back, or booked on another court"
                />
              </div>
            )}

            {error?.id === conflict.id && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-signal-red/40 bg-signal-red/10 px-3 py-2 text-xs text-signal-red"
              >
                {error.message}
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              {actions.map((action) => (
                <Button
                  key={action}
                  size="sm"
                  variant={action === actions[0] ? "primary" : action === "dismiss" ? "ghost" : "secondary"}
                  disabled={busy}
                  loading={busy && action === actions[0]}
                  onClick={() => void handleResolve(conflict, action)}
                >
                  {action === "retry" ? (
                    <RotateCcw className="size-3.5" aria-hidden />
                  ) : action === "keep_server" ? (
                    <Check className="size-3.5" aria-hidden />
                  ) : null}
                  {ACTION_LABELS[action]}
                </Button>
              ))}
            </div>
            <p className="mt-2 text-2xs text-line-dim">Your choice is recorded with your name.</p>
          </article>
        );
      })}
    </div>
  );
}
