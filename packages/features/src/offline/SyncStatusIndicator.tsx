import { AlertTriangle, CloudOff, RefreshCw, Wifi } from "lucide-react";
import { isOfflineSyncEnabled } from "@courtflex/api";
import { cn } from "@courtflex/ui";
import { useSyncPanel } from "./OfflineSyncProvider";
import { useSyncStatus } from "./useSyncStatus";

export function SyncStatusIndicator({ className, compact }: { className?: string; compact?: boolean }) {
  const status = useSyncStatus();
  const { openPanel } = useSyncPanel();

  // Production kill switch: render nothing when offline sync is disabled
  if (!isOfflineSyncEnabled()) {
    return null;
  }

  const badgeCount = status.conflictCount || status.failedCount || status.pendingCount + status.pendingUploadCount;

  const tone =
    status.indicator === "conflict" || status.indicator === "failed" || status.indicator === "auth_required"
      ? "border-signal-red/40 bg-signal-red/12 text-signal-red"
      : status.indicator === "offline" || status.indicator === "pending"
        ? "border-signal-amber/40 bg-signal-amber/12 text-signal-amber"
        : status.indicator === "syncing"
          ? "border-ball/40 bg-ball/12 text-accent"
          : "border-field/30 bg-field/10 text-success";

  const Icon =
    status.indicator === "conflict" || status.indicator === "failed" || status.indicator === "auth_required"
      ? AlertTriangle
      : status.indicator === "offline"
        ? CloudOff
        : status.indicator === "syncing"
          ? RefreshCw
          : Wifi;

  return (
    <button
      type="button"
      onClick={openPanel}
      aria-label={`Sync status: ${status.label}${badgeCount > 0 ? ` (${badgeCount})` : ""}`}
      title={`${status.label} — click to open synchronization panel`}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center rounded-full border text-xs font-semibold transition-colors hover:brightness-110",
        compact && badgeCount === 0 ? "size-10 shrink-0 p-0" : "min-h-10 gap-1.5 px-3 py-1",
        tone,
        className,
      )}
    >
      <Icon
        className={cn("size-4 shrink-0", status.indicator === "syncing" && "animate-spin")}
        aria-hidden
      />
      {!compact && <span className="truncate">{status.label}</span>}
      {badgeCount > 0 && (
        <span className="grid min-w-4 place-items-center rounded-full bg-current/20 px-1 text-[0.65rem] font-bold">
          {badgeCount}
        </span>
      )}
    </button>
  );
}
