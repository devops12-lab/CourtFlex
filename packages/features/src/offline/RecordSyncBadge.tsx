import { cn } from "@courtflex/ui";
import type { SyncRecordStatus } from "@courtflex/api";

const STATUS_META: Record<SyncRecordStatus, { label: string; className: string }> = {
  synced: {
    label: "Confirmed",
    className: "border-field/30 bg-field/10 text-success",
  },
  pending_create: {
    label: "Saved locally · Pending sync",
    className: "border-signal-amber/40 bg-signal-amber/12 text-signal-amber",
  },
  pending_update: {
    label: "Waiting for sync",
    className: "border-signal-amber/40 bg-signal-amber/12 text-signal-amber",
  },
  pending_delete: {
    label: "Cancellation pending sync",
    className: "border-signal-amber/40 bg-signal-amber/12 text-signal-amber",
  },
  syncing: {
    label: "Synchronizing",
    className: "border-ball/40 bg-ball/12 text-accent",
  },
  failed: {
    label: "Sync failed",
    className: "border-signal-red/40 bg-signal-red/12 text-signal-red",
  },
  conflict: {
    label: "Conflict detected",
    className: "border-signal-red/50 bg-signal-red/15 text-signal-red",
  },
};

export function RecordSyncBadge({
  status,
  className,
}: {
  status: SyncRecordStatus;
  className?: string;
}) {
  const meta = STATUS_META[status];
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-[0.7rem] font-semibold",
        meta.className,
        className,
      )}
    >
      {meta.label}
    </span>
  );
}
