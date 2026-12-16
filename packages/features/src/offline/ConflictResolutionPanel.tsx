import { useState } from "react";
import { AlertTriangle, Check, Server, Smartphone } from "lucide-react";
import {
  resolveConflictOnServer,
  syncEngine,
  type SyncConflictRecord,
} from "@courtflex/api";
import { Button } from "@courtflex/ui";

export function ConflictResolutionPanel({
  conflicts,
  onResolved,
}: {
  conflicts: SyncConflictRecord[];
  onResolved: () => void;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (conflicts.length === 0) {
    return (
      <div className="rounded-xl border border-line/12 bg-court-deep/30 p-4 text-sm text-line-dim">
        No unresolved conflicts. Your device and the server are in agreement.
      </div>
    );
  }

  const handleResolve = async (
    conflict: SyncConflictRecord,
    resolution: "keep_server" | "apply_local" | "dismiss",
  ) => {
    setBusyId(conflict.id);
    setError(null);
    try {
      await resolveConflictOnServer(conflict.id, resolution);
      await syncEngine.refreshCounters();
      onResolved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not resolve conflict. Check your connection.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {error && (
        <div role="alert" className="rounded-lg border border-signal-red/40 bg-signal-red/10 px-3 py-2 text-xs text-signal-red">
          {error}
        </div>
      )}

      {conflicts.map((conflict) => {
        const isBookingSlotConflict =
          conflict.entityType === "booking" && conflict.reason === "slot_taken";
        const busy = busyId === conflict.id;

        return (
          <div
            key={conflict.id}
            className="rounded-xl border border-signal-red/30 bg-court-surface p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="size-4 shrink-0 text-signal-red" aria-hidden />
                <div>
                  <p className="text-sm font-semibold capitalize">
                    {conflict.entityType.replace(/_/g, " ")} #{conflict.entityId}
                  </p>
                  <p className="text-xs text-line-dim">
                    Reason: <span className="font-mono">{conflict.reason}</span> · Local v
                    {conflict.localVersion ?? "?"} vs Server v{conflict.serverVersion ?? "?"}
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-signal-red/15 px-2 py-0.5 text-[0.65rem] font-bold text-signal-red uppercase">
                {conflict.status}
              </span>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <div className="rounded-lg border border-line/12 bg-court-deep/40 p-2.5">
                <p className="mb-1 flex items-center gap-1.5 text-[0.68rem] font-bold text-line-dim uppercase">
                  <Smartphone className="size-3.5" aria-hidden />
                  Local device change
                </p>
                <pre className="max-h-28 overflow-auto text-[0.7rem] leading-relaxed text-line">
                  {JSON.stringify(conflict.localPayload, null, 2)}
                </pre>
              </div>
              <div className="rounded-lg border border-line/12 bg-court-deep/40 p-2.5">
                <p className="mb-1 flex items-center gap-1.5 text-[0.68rem] font-bold text-line-dim uppercase">
                  <Server className="size-3.5" aria-hidden />
                  Server state
                </p>
                <pre className="max-h-28 overflow-auto text-[0.7rem] leading-relaxed text-line">
                  {JSON.stringify(conflict.serverPayload, null, 2)}
                </pre>
              </div>
            </div>

            {isBookingSlotConflict && (
              <p className="mt-2 text-xs text-signal-amber">
                This time slot is already reserved on the server. Keep the server state and select another slot.
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                size="sm"
                variant="primary"
                disabled={busy}
                onClick={() => void handleResolve(conflict, "keep_server")}
              >
                <Check className="size-3.5" aria-hidden />
                Keep server version
              </Button>
              {!isBookingSlotConflict && (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() => void handleResolve(conflict, "apply_local")}
                >
                  Apply local change
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() => void handleResolve(conflict, "dismiss")}
              >
                Dismiss
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
