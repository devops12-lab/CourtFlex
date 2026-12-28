import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  HardDrive,
  RefreshCw,
  RotateCcw,
  Trash2,
  Wifi,
} from "lucide-react";
import {
  connectivityManager,
  discardQueuedOperation,
  fetchAndStoreConflicts,
  getAllQueuedOperationsForUser,
  getStorageQuota,
  listLocalConflicts,
  listPreparedEvents,
  subscribePreparedEvents,
  manualRetryOperation,
  syncEngine,
  type EventReadiness,
  type PreparedEvent,
  type StorageQuotaInfo,
  type SyncConflictRecord,
  type SyncOperation,
} from "@courtflex/api";
import { Button, cn, Sheet } from "@courtflex/ui";
import { ConflictResolutionPanel } from "./ConflictResolutionPanel";
import { READINESS_TEXT } from "./PrepareOffline";
import { describeOperation, describeStatus } from "./plain-words";
import { useSyncStatus } from "./useSyncStatus";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function SyncPanelSheet({
  open,
  onClose,
  userId,
}: {
  open: boolean;
  onClose: () => void;
  userId: string | undefined;
}) {
  const status = useSyncStatus();
  const [tab, setTab] = useState<"queue" | "conflicts">("queue");
  const [operations, setOperations] = useState<SyncOperation[]>([]);
  const [conflicts, setConflicts] = useState<SyncConflictRecord[]>([]);
  const [discarding, setDiscarding] = useState<SyncOperation | null>(null);
  const [quota, setQuota] = useState<StorageQuotaInfo | null>(null);
  const [prepared, setPrepared] = useState<Array<PreparedEvent & EventReadiness>>([]);

  // What's saved for offline use, kept current while the panel is open.
  useEffect(() => {
    if (!open || !userId) return;
    let active = true;
    const load = () => void listPreparedEvents(userId).then((list) => active && setPrepared(list));
    load();
    const stop = subscribePreparedEvents(load);
    return () => {
      active = false;
      stop();
    };
  }, [open, userId, status.pendingCount, status.lastSyncedAt]);

  const loadDetails = useCallback(async () => {
    if (!userId) return;
    // Conflicts from other devices too: the venue's and the events this person runs.
    if (connectivityManager.isBrowserOnline()) await fetchAndStoreConflicts(userId).catch(() => undefined);
    const [ops, openConflicts, storageInfo] = await Promise.all([
      getAllQueuedOperationsForUser(userId),
      listLocalConflicts(userId, true),
      getStorageQuota(),
    ]);
    setOperations(ops);
    setConflicts(openConflicts);
    setQuota(storageInfo);
  }, [userId]);

  useEffect(() => {
    if (!open || !userId) return;
    let active = true;
    void (
      connectivityManager.isBrowserOnline()
        ? fetchAndStoreConflicts(userId).catch(() => undefined)
        : Promise.resolve()
    )
      .then(() =>
        Promise.all([
          getAllQueuedOperationsForUser(userId),
          listLocalConflicts(userId, true),
          getStorageQuota(),
        ]),
      )
      .then(([ops, openConflicts, storageInfo]) => {
        if (!active) return;
        setOperations(ops);
        setConflicts(openConflicts);
        setQuota(storageInfo);
      });
    return () => {
      active = false;
    };
  }, [open, userId, status.pendingCount, status.failedCount, status.conflictCount, status.syncing]);

  const handleManualSync = async () => {
    await syncEngine.syncNow("manual_panel");
    await loadDetails();
  };

  const handleRetryOp = async (id: string) => {
    await manualRetryOperation(id);
    await syncEngine.refreshCounters();
    await syncEngine.syncNow("manual_retry");
    await loadDetails();
  };

  const handleDiscardOp = async (id: string) => {
    await discardQueuedOperation(id);
    await syncEngine.refreshCounters();
    await loadDetails();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      wide
      title="Offline changes"
      description="Changes made on this device, and whether they've been saved."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-line-dim">
            {status.lastSyncedAt
              ? `Last updated ${new Date(status.lastSyncedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}`
              : "Nothing saved for offline use yet"}
          </p>
          <Button
            size="sm"
            variant="primary"
            disabled={status.syncing || !status.browserOnline}
            onClick={() => void handleManualSync()}
          >
            <RefreshCw className={cn("size-3.5", status.syncing && "animate-spin")} aria-hidden />
            {status.syncing ? "Saving…" : "Send now"}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {/* Status summary cards */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <div className="rounded-xl border border-line/12 bg-court-deep/35 p-3">
            <p className="text-2xs font-bold tracking-wider text-line-dim uppercase">Connection</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold">
              {status.backendReachable ? (
                <>
                  <Wifi className="size-4 text-success" aria-hidden />
                  Connected
                </>
              ) : (
                <>
                  <CloudOff className="size-4 text-signal-amber" aria-hidden />
                  Offline
                </>
              )}
            </p>
          </div>
          <div className="rounded-xl border border-line/12 bg-court-deep/35 p-3">
            <p className="text-2xs font-bold tracking-wider text-line-dim uppercase">Waiting</p>
            <p className="mt-1 text-lg font-bold">{status.pendingCount}</p>
          </div>
          <div className="rounded-xl border border-line/12 bg-court-deep/35 p-3">
            <p className="text-2xs font-bold tracking-wider text-line-dim uppercase">Sent</p>
            <p className="mt-1 text-lg font-bold">
              {operations.filter((op) => op.status === "synced").length}
            </p>
          </div>
          <div className="rounded-xl border border-line/12 bg-court-deep/35 p-3">
            <p className="text-2xs font-bold tracking-wider text-line-dim uppercase">Not saved</p>
            <p className={cn("mt-1 text-lg font-bold", status.failedCount > 0 && "text-signal-red")}>
              {status.failedCount}
            </p>
          </div>
          <div className="rounded-xl border border-line/12 bg-court-deep/35 p-3">
            <p className="text-2xs font-bold tracking-wider text-line-dim uppercase">Your choice</p>
            <p className={cn("mt-1 text-lg font-bold", status.conflictCount > 0 && "text-signal-red")}>
              {status.conflictCount}
            </p>
          </div>
        </div>

        <section
          aria-label="Saved for offline use"
          className="rounded-xl border border-line/12 bg-court-deep/25 p-3"
        >
          <h3 className="text-2xs font-bold tracking-wider text-line-dim uppercase">Saved for offline use</h3>
          {prepared.length === 0 ? (
            <p className="mt-1.5 text-xs leading-5 text-line-dim">
              Nothing yet. Open a session you run, a tournament, your courts as an umpire, or your venue's
              Today page, and choose Prepare for offline use.
            </p>
          ) : (
            <ul className="mt-2 flex flex-col gap-1.5">
              {prepared.map((event) => (
                <li
                  key={`${event.kind}:${event.id}`}
                  className="flex items-center justify-between gap-2 text-sm"
                >
                  <span className="min-w-0 truncate">
                    <span className="font-semibold">{event.title}</span>{" "}
                    <span className="text-xs text-line-dim">
                      {event.kind === "venue"
                        ? "Venue"
                        : event.kind === "tournament"
                          ? "Tournament"
                          : "Open play"}{" "}
                      ·{" "}
                      {new Date(event.preparedAt).toLocaleString([], {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </span>
                  </span>
                  <span
                    className={cn(
                      "inline-flex h-6 shrink-0 items-center rounded-full border px-2 text-2xs font-bold",
                      READINESS_TEXT[event.state].tone,
                    )}
                  >
                    {READINESS_TEXT[event.state].label}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {status.progress && (
          <div className="rounded-xl border border-ball/30 bg-ball/8 p-3 text-xs">
            <div className="flex justify-between font-semibold">
              <span>Sending your changes…</span>
              <span>
                {status.progress.completed} / {status.progress.total}
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-court-raised">
              <div
                className="h-full bg-ball transition-all"
                style={{
                  width: `${Math.min(100, Math.round((status.progress.completed / Math.max(1, status.progress.total)) * 100))}%`,
                }}
              />
            </div>
          </div>
        )}

        {status.authRequired && (
          <div
            role="alert"
            className="rounded-xl border border-signal-red/40 bg-signal-red/10 p-3 text-xs text-signal-red"
          >
            Your session expired. Sign in again to send your changes. They are still on this device.
          </div>
        )}

        {status.provisioningState === "downloading" && (
          <div className="rounded-xl border border-ball/30 bg-ball/8 p-3 text-xs font-medium">
            Saving your information so you can view it offline…
          </div>
        )}

        {status.lastError && (
          <div
            role="alert"
            className="rounded-xl border border-signal-red/40 bg-signal-red/10 p-3 text-xs text-signal-red"
          >
            {status.lastError}
          </div>
        )}

        {discarding && (
          <div
            role="alertdialog"
            aria-label="Delete this change?"
            className="rounded-xl border border-signal-red/40 bg-signal-red/10 p-3"
          >
            <p className="text-sm font-semibold">
              Delete this change? It was never saved, and you can't get it back.
            </p>
            <p className="mt-1 text-xs text-line-dim">{describeOperation(discarding)}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => setDiscarding(null)}>
                Keep it
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  setDiscarding(null);
                  void handleDiscardOp(discarding.id);
                }}
              >
                Delete change
              </Button>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 border-b border-line/12 pb-2">
          <button
            type="button"
            onClick={() => setTab("queue")}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
              tab === "queue" ? "bg-ball/15 text-accent" : "text-line-dim hover:text-line",
            )}
          >
            Changes ({operations.filter((o) => o.status !== "synced").length})
          </button>
          <button
            type="button"
            onClick={() => setTab("conflicts")}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
              tab === "conflicts" ? "bg-signal-red/15 text-signal-red" : "text-line-dim hover:text-line",
            )}
          >
            Your choice ({conflicts.length})
          </button>
        </div>

        {tab === "queue" ? (
          operations.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-line/12 bg-court-deep/30 p-4 text-sm text-line-dim">
              <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />
              Everything on this device is saved to CourtFlex.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {operations.slice(0, 40).map((op) => (
                <div
                  key={op.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line/12 bg-court-surface p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{describeOperation(op)}</p>
                    <p className="text-xs text-line-dim">
                      <span className="font-semibold">{describeStatus(op.status)}</span>
                      {op.lastError && `. ${op.lastError}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {op.status === "failed" && (
                      <>
                        <Button size="sm" variant="secondary" onClick={() => void handleRetryOp(op.id)}>
                          <RotateCcw className="size-3.5" aria-hidden />
                          Try again
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label={`Delete this change: ${describeOperation(op)}`}
                          onClick={() => setDiscarding(op)}
                        >
                          <Trash2 className="size-3.5 text-signal-red" aria-hidden />
                        </Button>
                      </>
                    )}
                    {op.status === "conflict" && (
                      <Button size="sm" variant="secondary" onClick={() => setTab("conflicts")}>
                        <AlertTriangle className="size-3.5 text-signal-red" aria-hidden />
                        Review
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          <ConflictResolutionPanel conflicts={conflicts} onResolved={() => void loadDetails()} />
        )}

        {quota?.supported && (
          <div className="flex items-center justify-between rounded-xl border border-line/10 bg-court-deep/25 px-3 py-2 text-xs text-line-dim">
            <span className="flex items-center gap-1.5">
              <HardDrive className="size-3.5" aria-hidden />
              Space used on this device: {formatBytes(quota.usageBytes)}
            </span>
          </div>
        )}
      </div>
    </Sheet>
  );
}
