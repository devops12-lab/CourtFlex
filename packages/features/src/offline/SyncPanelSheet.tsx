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
  discardQueuedOperation,
  getAllQueuedOperationsForUser,
  getStorageQuota,
  listLocalConflicts,
  manualRetryOperation,
  syncEngine,
  type StorageQuotaInfo,
  type SyncConflictRecord,
  type SyncOperation,
} from "@courtflex/api";
import { Button, cn, Sheet } from "@courtflex/ui";
import { ConflictResolutionPanel } from "./ConflictResolutionPanel";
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
  const [quota, setQuota] = useState<StorageQuotaInfo | null>(null);

  const loadDetails = useCallback(async () => {
    if (!userId) return;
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
    void Promise.all([
      getAllQueuedOperationsForUser(userId),
      listLocalConflicts(userId, true),
      getStorageQuota(),
    ]).then(([ops, openConflicts, storageInfo]) => {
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
      title="Offline & Synchronization"
      description="Local device persistence, pending queue, and server conflict resolution."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-line-dim">
            {status.lastSyncedAt
              ? `Last synced ${new Date(status.lastSyncedAt).toLocaleString()}`
              : "Not yet synchronized on this device"}
          </p>
          <Button
            size="sm"
            variant="primary"
            disabled={status.syncing || !status.browserOnline}
            onClick={() => void handleManualSync()}
          >
            <RefreshCw className={cn("size-3.5", status.syncing && "animate-spin")} aria-hidden />
            {status.syncing ? "Synchronizing…" : "Sync now"}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        {/* Status summary cards */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-line/12 bg-court-deep/35 p-3">
            <p className="text-[0.65rem] font-bold tracking-wider text-line-dim uppercase">Connection</p>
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
            <p className="text-[0.65rem] font-bold tracking-wider text-line-dim uppercase">Pending</p>
            <p className="mt-1 text-lg font-bold">{status.pendingCount}</p>
          </div>
          <div className="rounded-xl border border-line/12 bg-court-deep/35 p-3">
            <p className="text-[0.65rem] font-bold tracking-wider text-line-dim uppercase">Failed</p>
            <p className={cn("mt-1 text-lg font-bold", status.failedCount > 0 && "text-signal-red")}>
              {status.failedCount}
            </p>
          </div>
          <div className="rounded-xl border border-line/12 bg-court-deep/35 p-3">
            <p className="text-[0.65rem] font-bold tracking-wider text-line-dim uppercase">Conflicts</p>
            <p className={cn("mt-1 text-lg font-bold", status.conflictCount > 0 && "text-signal-red")}>
              {status.conflictCount}
            </p>
          </div>
        </div>

        {status.progress && (
          <div className="rounded-xl border border-ball/30 bg-ball/8 p-3 text-xs">
            <div className="flex justify-between font-semibold">
              <span>Synchronizing pending changes…</span>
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
          <div role="alert" className="rounded-xl border border-signal-red/40 bg-signal-red/10 p-3 text-xs text-signal-red">
            Your session expired. Sign in online to resume synchronization — your pending changes are preserved on this device.
          </div>
        )}

        {status.provisioningState === "downloading" && (
          <div className="rounded-xl border border-ball/30 bg-ball/8 p-3 text-xs font-medium">
            Downloading authorized records for offline use…
          </div>
        )}

        {status.lastError && (
          <div role="alert" className="rounded-xl border border-signal-red/40 bg-signal-red/10 p-3 text-xs text-signal-red">
            {status.lastError}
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
            Operation Queue ({operations.filter((o) => o.status !== "synced").length})
          </button>
          <button
            type="button"
            onClick={() => setTab("conflicts")}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
              tab === "conflicts" ? "bg-signal-red/15 text-signal-red" : "text-line-dim hover:text-line",
            )}
          >
            Conflicts ({conflicts.length})
          </button>
        </div>

        {tab === "queue" ? (
          operations.length === 0 ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-line/12 bg-court-deep/30 p-4 text-sm text-line-dim">
              <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />
              All local changes are synchronized with CourtFlex.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {operations.slice(0, 40).map((op) => (
                <div
                  key={op.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line/12 bg-court-surface p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold capitalize">
                      {op.operation} {op.entityType.replace(/_/g, " ")}
                    </p>
                    <p className="text-xs text-line-dim">
                      Status: <span className="font-semibold">{op.status}</span>
                      {op.retryCount > 0 && ` · Retries: ${op.retryCount}`}
                      {op.lastError && ` · ${op.lastError}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {op.status === "failed" && (
                      <>
                        <Button size="sm" variant="secondary" onClick={() => void handleRetryOp(op.id)}>
                          <RotateCcw className="size-3.5" aria-hidden />
                          Retry
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          aria-label="Discard failed operation"
                          onClick={() => void handleDiscardOp(op.id)}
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
              Local storage: {formatBytes(quota.usageBytes)} / {formatBytes(quota.quotaBytes)} ({quota.percentUsed}%)
            </span>
            <span>{quota.persisted ? "Persistent" : "Best-effort"}</span>
          </div>
        )}
      </div>
    </Sheet>
  );
}
