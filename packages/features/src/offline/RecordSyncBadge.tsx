import { cn } from "@courtflex/ui";
import type { SyncRecordStatus } from "@courtflex/api";

const STATUS_META: Record<SyncRecordStatus, { label: string; className: string }> = {
  synced: {
    label: "Confirmed",
    className: "border-field/30 bg-field/10 text-success",
  },
  pending_create: {
    label: "Saved on this device",
    className: "border-signal-amber/40 bg-signal-amber/12 text-signal-amber",
  },
  pending_update: {
    label: "Waiting to send",
    className: "border-signal-amber/40 bg-signal-amber/12 text-signal-amber",
  },
  pending_delete: {
    label: "Cancellation waiting to send",
    className: "border-signal-amber/40 bg-signal-amber/12 text-signal-amber",
  },
  syncing: {
    label: "Saving",
    className: "border-ball/40 bg-ball/12 text-accent",
  },
  failed: {
    label: "Not saved",
    className: "border-signal-red/40 bg-signal-red/12 text-signal-red",
  },
  conflict: {
    label: "Needs your choice",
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
