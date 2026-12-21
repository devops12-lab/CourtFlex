import { useState } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { offlineManager, syncEngine, type LogoutSafetyCheck } from "@courtflex/api";
import { Button, Sheet } from "@courtflex/ui";

/**
 * Protects users from accidentally abandoning unsynchronized offline transactions
 * on logout. Offers three safe choices:
 *  1. Sync now & sign out (when online)
 *  2. Keep queued for this account & sign out (quarantined by userId)
 *  3. Discard pending changes & sign out
 */
export function LogoutSyncGuardDialog({
  open,
  check,
  userId,
  onClose,
  onProceedLogout,
}: {
  open: boolean;
  check: LogoutSafetyCheck | null;
  userId?: string;
  onClose: () => void;
  onProceedLogout: (options: { discardPending: boolean }) => void;
}) {
  const [syncing, setSyncing] = useState(false);

  if (!open || !check) return null;

  const handleSyncAndLogout = async () => {
    setSyncing(true);
    try {
      await syncEngine.syncNow("pre_logout");
      const recheck = await offlineManager.checkBeforeLogout(userId);
      if (!recheck.hasUnsyncedWork) {
        onProceedLogout({ discardPending: false });
      }
    } finally {
      setSyncing(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Unsynchronized Changes"
      description="You have offline changes on this device that have not been confirmed by the server yet."
    >
      <div className="flex flex-col gap-4">
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-signal-amber/40 bg-signal-amber/10 p-3 text-sm text-signal-amber"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div>
            <p className="font-semibold">
              {check.pendingCount > 0 && `${check.pendingCount} pending change${check.pendingCount === 1 ? "" : "s"}`}
              {check.pendingCount > 0 && check.conflictCount > 0 && " and "}
              {check.conflictCount > 0 && `${check.conflictCount} unresolved conflict${check.conflictCount === 1 ? "" : "s"}`}
            </p>
            <p className="mt-1 text-xs opacity-90">
              Signing out now will clear sensitive cached data for security. Queued operations stay isolated to your account unless you choose to discard them.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Button
            variant="primary"
            disabled={syncing || (typeof navigator !== "undefined" && !navigator.onLine)}
            onClick={() => void handleSyncAndLogout()}
          >
            <RefreshCw className={`size-4 ${syncing ? "animate-spin" : ""}`} aria-hidden />
            {syncing ? "Synchronizing…" : "Sync now & sign out"}
          </Button>
          <Button variant="secondary" disabled={syncing} onClick={() => onProceedLogout({ discardPending: false })}>
            Sign out & keep queued for my next sign-in
          </Button>
          <Button variant="ghost" disabled={syncing} onClick={() => onProceedLogout({ discardPending: true })}>
            Discard pending changes & sign out
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
