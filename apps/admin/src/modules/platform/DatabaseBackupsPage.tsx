import { useState, type ReactNode } from "react";
import { useSearchParams } from "react-router";
import {
  CalendarClock,
  CheckCircle2,
  Clock3,
  Database,
  DatabaseBackup,
  Download,
  HardDriveDownload,
  LoaderCircle,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import type {
  BackupSchedule,
  DatabaseBackup as DatabaseBackupRow,
  DatabaseRestore as DatabaseRestoreRow,
} from "@courtflex/api";
import {
  downloadDatabaseBackup,
  useBackupSchedules,
  useCreateDatabaseBackup,
  useDatabaseBackups,
  useDatabaseRestores,
  useDeleteDatabaseBackup,
  useRestoreDatabaseBackup,
  useRunBackupSchedule,
} from "@courtflex/api";
import {
  Button,
  cn,
  ErrorState,
  Field,
  Input,
  Sheet,
  Skeleton,
  Tabs,
  Textarea,
  useToast,
} from "@courtflex/ui";
import { HeroStat } from "../../shared/detail";
import { Pager, paginate, usePageParam } from "../../shared/pagination";

const when = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short" });
const relativeTime = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function stamp(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "—" : when.format(date);
}

/**
 * A schedule's times are stored in its own timezone, so show them in that
 * timezone too — otherwise "runs at 01:00" and "next 9:00 AM" disagree.
 */
function stampIn(iso: string | null, timeZone: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  if (!timeZone) return when.format(date);

  try {
    return new Intl.DateTimeFormat("en-PH", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone,
    }).format(date);
  } catch {
    return when.format(date);
  }
}

/** Short, human wording for a hero tile: "12 minutes ago", "in 8 hours". */
function fromNow(iso: string | null): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const diff = date.getTime() - Date.now();
  const absolute = Math.abs(diff);
  if (absolute < 60_000) return "Just now";

  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ["day", 86_400_000],
    ["hour", 3_600_000],
    ["minute", 60_000],
  ];
  for (const [unit, size] of units) {
    if (absolute >= size || unit === "minute") {
      return relativeTime.format(Math.round(diff / size), unit);
    }
  }
  return "Just now";
}

function hasPassed(iso: string | null): boolean {
  if (!iso) return false;
  const date = new Date(iso);
  return !Number.isNaN(date.getTime()) && date.getTime() <= Date.now();
}

function nextEnabledSchedule(schedules: BackupSchedule[]): BackupSchedule | null {
  const now = Date.now();
  return (
    schedules
      .filter((schedule) => schedule.is_enabled && schedule.next_run_at)
      .filter((schedule) => new Date(schedule.next_run_at ?? 0).getTime() > now)
      .sort((a, b) => new Date(a.next_run_at ?? 0).getTime() - new Date(b.next_run_at ?? 0).getTime())[0] ??
    null
  );
}

function hasOverdueSchedule(schedules: BackupSchedule[]): boolean {
  return schedules.some((schedule) => schedule.is_enabled && hasPassed(schedule.next_run_at));
}

function bytes(size: number | null): string {
  if (!size) return "—";
  const units = ["KB", "MB", "GB"];
  let value = size / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toFixed(value >= 10 || unit === 0 ? 0 : 1)} ${units[unit]}`;
}

function duration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return "—";
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))}s`;
  const minutes = Math.floor(seconds / 60);
  const rest = Math.round(seconds % 60);
  return rest > 0 ? `${minutes}m ${rest}s` : `${minutes}m`;
}

const statusMeta: Record<DatabaseBackupRow["status"], { badge: string; icon: LucideIcon; iconTone: string }> =
  {
    completed: {
      badge: "border-field/30 bg-field/10 text-success",
      icon: CheckCircle2,
      iconTone: "border-field/25 bg-field/10 text-success",
    },
    pending: {
      badge: "border-signal-amber/30 bg-signal-amber/10 text-signal-amber",
      icon: Clock3,
      iconTone: "border-signal-amber/25 bg-signal-amber/10 text-signal-amber",
    },
    processing: {
      badge: "border-signal-amber/30 bg-signal-amber/10 text-signal-amber",
      icon: LoaderCircle,
      iconTone: "border-signal-amber/25 bg-signal-amber/10 text-signal-amber",
    },
    failed: {
      badge: "border-signal-red/35 bg-signal-red/10 text-signal-red",
      icon: ShieldAlert,
      iconTone: "border-signal-red/25 bg-signal-red/10 text-signal-red",
    },
    deleted: {
      badge: "border-line/15 bg-court-raised/30 text-line-dim",
      icon: Trash2,
      iconTone: "border-line/15 bg-court-raised/30 text-line-dim",
    },
  };

function SectionHead({
  title,
  description,
  count,
  action,
}: {
  title: string;
  description: string;
  count?: number;
  action?: ReactNode;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-[-0.02em] sm:text-xl">
          {title}
          {typeof count === "number" && count > 0 && (
            <span className="rounded-full border border-field/25 bg-field/10 px-2 py-0.5 text-2xs font-bold text-success tabular-nums">
              {count}
            </span>
          )}
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-line-dim">{description}</p>
      </div>
      {action}
    </div>
  );
}

/** Database backups: recent snapshots, restore operations, and schedules. */
type BackupTab = "backups" | "restore" | "schedules";

export function DatabaseBackupsPage() {
  const list = useDatabaseBackups();
  const schedules = useBackupSchedules();
  const restores = useDatabaseRestores();
  const [taking, setTaking] = useState(false);
  const [restoring, setRestoring] = useState<DatabaseBackupRow | null>(null);
  const [params, setParams] = useSearchParams();
  const { page, setPage } = usePageParam();
  // The tab lives in the address (?tab=restore / ?tab=schedules) so it survives a reload.
  const rawTab = params.get("tab");
  const tab: BackupTab = rawTab === "restore" ? "restore" : rawTab === "schedules" ? "schedules" : "backups";
  const setTab = (next: BackupTab) =>
    setParams(() => {
      const p = new URLSearchParams(window.location.search);
      if (next === "backups") p.delete("tab");
      else p.set("tab", next);
      return p;
    });
  // Snapshots pile up daily; show the newest ten and page back through the rest.
  const paged = paginate(list.data ?? [], page, 10);

  const rows = list.data ?? [];
  const latest = rows.find((backup) => backup.status === "completed") ?? null;
  const latestAttempt = rows[0] ?? null;
  const failed = latestAttempt?.status === "failed" ? latestAttempt : null;
  const active = rows.find((backup) => backup.status === "pending" || backup.status === "processing") ?? null;
  const usage = rows
    .filter((backup) => backup.status === "completed")
    .reduce((total, backup) => total + (backup.file_size ?? 0), 0);
  const nextScheduled = nextEnabledSchedule(schedules.data ?? []);
  const scheduleOverdue = hasOverdueSchedule(schedules.data ?? []);

  const backupDue = !active && !failed && !!latest && scheduleOverdue;
  const state = active
    ? { label: "Backup running", tone: "border-signal-amber/30 bg-signal-amber/10 text-signal-amber" }
    : failed
      ? { label: "Needs attention", tone: "border-signal-red/35 bg-signal-red/10 text-signal-red" }
      : backupDue
        ? { label: "Backup due", tone: "border-signal-amber/30 bg-signal-amber/10 text-signal-amber" }
        : latest
          ? { label: "Protected", tone: "border-field/30 bg-field/10 text-success" }
          : {
              label: "No snapshots yet",
              tone: "border-signal-amber/30 bg-signal-amber/10 text-signal-amber",
            };
  const StateIcon = active ? LoaderCircle : failed ? ShieldAlert : backupDue ? CalendarClock : ShieldCheck;

  return (
    <div className="flex flex-col gap-6">
      <section className="app-hero rise p-5 sm:p-7">
        <div className="relative z-10 flex flex-col gap-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="app-eyebrow">
                <DatabaseBackup className="size-3.5" aria-hidden />
                Protection
              </p>
              <h1 className="app-page-title mt-2">Database backups</h1>
              <p className="mt-1.5 max-w-2xl text-sm text-line-dim">
                Snapshots of the whole platform database. Take one before a migration or a bulk change, and
                keep a downloaded copy somewhere other than this server.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
                    state.tone,
                  )}
                >
                  <StateIcon className={cn("size-3.5", active && "animate-spin")} aria-hidden />
                  {state.label}
                </span>
                <span className="app-kicker">
                  <Database className="size-3.5" aria-hidden />
                  Whole platform · {rows.length} {rows.length === 1 ? "snapshot" : "snapshots"}
                </span>
              </div>
            </div>
            <Button
              variant="primary"
              size="lg"
              className="w-full shrink-0 sm:w-auto"
              onClick={() => setTaking(true)}
            >
              <HardDriveDownload className="size-4" aria-hidden />
              Back up now
            </Button>
          </div>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            <HeroStat
              label="Last backup"
              value={
                list.isPending ? "—" : latest ? fromNow(latest.completed_at ?? latest.created_at) : "None"
              }
            />
            <HeroStat label="Stored" value={list.isPending ? "—" : bytes(usage)} />
            <HeroStat
              label="Next automatic"
              value={
                schedules.isPending
                  ? "—"
                  : scheduleOverdue
                    ? "Due now"
                    : nextScheduled
                      ? fromNow(nextScheduled.next_run_at)
                      : "Paused"
              }
            />
            <HeroStat label="Snapshots" value={list.isPending ? "—" : rows.length} />
          </dl>
        </div>
      </section>

      {failed && (
        <div className="flex flex-col gap-3 rounded-2xl border border-signal-red/35 bg-signal-red/6 p-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-signal-red/25 bg-signal-red/10 text-signal-red">
              <ShieldAlert className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-signal-red">The latest backup failed</p>
              <p className="mt-1 text-sm break-words text-line-dim">
                {failed.error_message ?? "No reason was recorded."}
              </p>
            </div>
          </div>
          <Button variant="secondary" size="sm" className="shrink-0" onClick={() => setTaking(true)}>
            Try again
          </Button>
        </div>
      )}

      <Tabs<BackupTab>
        label="Backup management"
        value={tab}
        onChange={setTab}
        items={[
          { value: "backups", label: "Backups", count: rows.length },
          { value: "restore", label: "Restore", count: (restores.data ?? []).length },
          { value: "schedules", label: "Schedules", count: (schedules.data ?? []).length },
        ]}
      >
        {(t) =>
          t === "backups" ? (
            <section>
              <SectionHead
                title="Snapshot history"
                description="Every dump, newest first. The app refreshes itself while a backup is running."
                count={rows.length}
                action={
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => list.refetch()}
                    disabled={list.isFetching}
                    aria-label="Refresh backup history"
                  >
                    <RefreshCw
                      className={cn("size-4", list.isFetching && !list.isPending && "animate-spin")}
                      aria-hidden
                    />
                    Refresh
                  </Button>
                }
              />

              {list.isPending ? (
                <div className="grid gap-3 xl:grid-cols-2">
                  <Skeleton className="h-52" />
                  <Skeleton className="h-52" />
                </div>
              ) : list.error ? (
                <ErrorState message={list.error.message} onRetry={() => list.refetch()} />
              ) : rows.length === 0 ? (
                <div className="app-card flex flex-col items-center px-5 py-12 text-center">
                  <span className="grid size-12 place-items-center rounded-2xl border border-field/25 bg-field/10 text-success">
                    <DatabaseBackup className="size-5" aria-hidden />
                  </span>
                  <p className="mt-4 text-base font-bold">No snapshots yet</p>
                  <p className="mt-1 max-w-sm text-sm text-line-dim">
                    The first backup is usually the slowest. Take one now so there is a safe copy before the
                    next change.
                  </p>
                  <Button variant="primary" className="mt-4" onClick={() => setTaking(true)}>
                    <HardDriveDownload className="size-4" aria-hidden />
                    Take the first backup
                  </Button>
                </div>
              ) : (
                <>
                  <ul className="grid min-w-0 gap-3 xl:grid-cols-2">
                    {paged.visible.map((backup) => (
                      <li key={backup.id} className="min-w-0">
                        <BackupCard backup={backup} onRestore={() => setRestoring(backup)} />
                      </li>
                    ))}
                  </ul>
                  <Pager
                    page={paged.page}
                    pages={paged.pages}
                    total={rows.length}
                    from={paged.from}
                    to={paged.to}
                    unit="backups"
                    onPage={setPage}
                    label="Backup pages"
                  />
                </>
              )}
            </section>
          ) : t === "restore" ? (
            <RestoreList restores={restores} onBackToBackups={() => setTab("backups")} />
          ) : (
            <section id="schedules" aria-labelledby="schedules-h" className="scroll-mt-24">
              <SectionHead
                title="Automatic schedules"
                description="Set automatically on first run. Older snapshots are pruned so storage stays predictable."
              />
              {schedules.isPending ? (
                <div className="grid gap-3 md:grid-cols-2">
                  <Skeleton className="h-60" />
                  <Skeleton className="h-60" />
                </div>
              ) : schedules.error ? (
                <ErrorState message={schedules.error.message} onRetry={() => schedules.refetch()} />
              ) : (schedules.data ?? []).length === 0 ? (
                <div className="app-card flex items-start gap-3 p-5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line/15 bg-court-raised/40 text-line-dim">
                    <CalendarClock className="size-5" aria-hidden />
                  </span>
                  <div>
                    <p className="font-semibold">No automatic schedules</p>
                    <p className="mt-1 text-sm text-line-dim">
                      You can still take manual snapshots at any time. Schedules are created when the backup
                      system first runs.
                    </p>
                  </div>
                </div>
              ) : (
                <ul className="grid min-w-0 gap-3 md:grid-cols-2">
                  {schedules.data.map((schedule) => (
                    <li key={schedule.id} className="min-w-0">
                      <ScheduleCard schedule={schedule} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )
        }
      </Tabs>

      <Sheet open={taking} onClose={() => setTaking(false)} title="Back up the database now">
        <BackupForm onDone={() => setTaking(false)} />
      </Sheet>

      <Sheet
        open={!!restoring}
        onClose={() => setRestoring(null)}
        title={restoring ? `Restore ${restoring.filename}` : "Restore"}
        guide="Restore"
      >
        {restoring && <RestoreForm backup={restoring} onDone={() => setRestoring(null)} />}
      </Sheet>
    </div>
  );
}

function BackupCard({ backup, onRestore }: { backup: DatabaseBackupRow; onRestore: () => void }) {
  const meta = statusMeta[backup.status];
  const StatusIcon = meta.icon;
  const remove = useDeleteDatabaseBackup();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [downloading, setDownloading] = useState(false);

  const download = async () => {
    setDownloading(true);
    try {
      await downloadDatabaseBackup(backup);
    } catch (error) {
      toast({ tone: "error", message: error instanceof Error ? error.message : "Download failed." });
    } finally {
      setDownloading(false);
    }
  };

  return (
    <article className="app-card app-card-hover flex h-full min-w-0 flex-col p-3">
      <div className="flex items-start gap-2.5">
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg border", meta.iconTone)}>
          <StatusIcon
            className={cn("size-4", backup.status === "processing" && "animate-spin")}
            aria-hidden
          />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold" title={backup.filename}>
            {backup.filename}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-1.5 py-0 text-2xs font-bold tracking-wide uppercase",
                meta.badge,
              )}
            >
              {backup.status_label}
            </span>
            <span className="rounded-full border border-line/15 bg-court-raised/35 px-1.5 py-0 text-2xs font-bold tracking-wide text-line-dim uppercase">
              {backup.backup_type_label}
            </span>
          </div>
        </div>
      </div>

      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-line-dim">
        <span className="font-medium text-line">{stamp(backup.completed_at ?? backup.created_at)}</span>
        <span className="font-semibold font-condensed text-line tabular-nums">{bytes(backup.file_size)}</span>
        <span className="font-semibold font-condensed tabular-nums">
          {backup.status === "pending" ? "Queued" : duration(backup.duration_seconds)}
        </span>
      </p>

      {backup.error_message && (
        <p className="mt-2 text-xs break-words text-signal-red">{backup.error_message}</p>
      )}

      <div className="mt-auto border-t border-line/10 pt-2.5">
        {confirming ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-signal-red/30 bg-signal-red/6 px-3 py-2">
            <p className="text-xs font-semibold text-signal-red">Delete this snapshot?</p>
            <div className="flex gap-1.5">
              <Button
                size="sm"
                variant="danger"
                loading={remove.isPending}
                onClick={() =>
                  remove.mutate(backup.id, {
                    onSuccess: () => {
                      toast({ tone: "success", message: "Backup deleted." });
                      setConfirming(false);
                    },
                    onError: (error) =>
                      toast({
                        tone: "error",
                        message: error instanceof Error ? error.message : "The backup could not be deleted.",
                      }),
                  })
                }
              >
                Delete
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setConfirming(false)}
                disabled={remove.isPending}
              >
                Keep
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <p className="min-w-0 truncate text-xs text-line-dim">
              {backup.creator ? `By ${backup.creator.name}` : "Automatic backup"}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              {backup.can_download && (
                <Button size="sm" loading={downloading} onClick={download}>
                  <Download className="size-4" aria-hidden />
                  Download
                </Button>
              )}
              {backup.can_restore && (
                <Button size="sm" onClick={onRestore}>
                  <RotateCcw className="size-4" aria-hidden />
                  Restore
                </Button>
              )}
              <Button
                size="sm"
                variant="ghost"
                aria-label={`Delete ${backup.filename}`}
                title={`Delete ${backup.filename}`}
                onClick={() => setConfirming(true)}
                className="px-2 text-signal-red/80 hover:bg-signal-red/10 hover:text-signal-red"
              >
                <Trash2 className="size-4" aria-hidden />
              </Button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}

const restoreStatusMeta: Record<string, { badge: string; icon: LucideIcon }> = {
  completed: { badge: "border-field/30 bg-field/10 text-success", icon: CheckCircle2 },
  success: { badge: "border-field/30 bg-field/10 text-success", icon: CheckCircle2 },
  running: { badge: "border-signal-amber/30 bg-signal-amber/10 text-signal-amber", icon: LoaderCircle },
  pending: { badge: "border-signal-amber/30 bg-signal-amber/10 text-signal-amber", icon: Clock3 },
  processing: { badge: "border-signal-amber/30 bg-signal-amber/10 text-signal-amber", icon: LoaderCircle },
  failed: { badge: "border-signal-red/35 bg-signal-red/10 text-signal-red", icon: ShieldAlert },
};

function restoreStatusMetaFor(status: string) {
  return (
    restoreStatusMeta[status] ?? { badge: "border-line/15 bg-court-raised/30 text-line-dim", icon: RotateCcw }
  );
}

/** Recent restore operations, with the entry point pointing back at the snapshots. */
function RestoreList({
  restores,
  onBackToBackups,
}: {
  restores: ReturnType<typeof useDatabaseRestores>;
  onBackToBackups: () => void;
}) {
  const rows = restores.data ?? [];

  return (
    <section>
      <SectionHead
        title="Restore operations"
        description="Every time the live database was replaced from a snapshot, newest first. Restores start from a snapshot on the Backups tab."
        count={rows.length}
        action={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => restores.refetch()}
            disabled={restores.isFetching}
            aria-label="Refresh restore history"
          >
            <RefreshCw
              className={cn("size-4", restores.isFetching && !restores.isPending && "animate-spin")}
              aria-hidden
            />
            Refresh
          </Button>
        }
      />

      {restores.isPending ? (
        <div className="grid gap-3 xl:grid-cols-2">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : restores.error ? (
        <ErrorState message={restores.error.message} onRetry={() => restores.refetch()} />
      ) : rows.length === 0 ? (
        <div className="app-card flex flex-col items-center px-5 py-12 text-center">
          <span className="grid size-12 place-items-center rounded-2xl border border-line/15 bg-court-raised/40 text-line-dim">
            <RotateCcw className="size-5" aria-hidden />
          </span>
          <p className="mt-4 text-base font-bold">No restore operations yet</p>
          <p className="mt-1 max-w-sm text-sm text-line-dim">
            The live database has never been replaced from a snapshot. When that happens, every attempt shows
            up here with its status and duration.
          </p>
          <Button variant="primary" className="mt-4" onClick={onBackToBackups}>
            <DatabaseBackup className="size-4" aria-hidden />
            Pick a snapshot to restore
          </Button>
        </div>
      ) : (
        <ul className="grid min-w-0 gap-3 xl:grid-cols-2">
          {rows.map((restore) => (
            <li key={restore.id} className="min-w-0">
              <RestoreCard restore={restore} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RestoreCard({ restore }: { restore: DatabaseRestoreRow }) {
  const meta = restoreStatusMetaFor(restore.restore_status);
  const Icon = meta.icon;
  const statusLabel = restore.restore_status.replace(/_/g, " ");
  const source =
    restore.original_filename ?? restore.backup?.filename ?? `#${restore.database_backup_id ?? "—"}`;

  return (
    <article className="app-card flex h-full min-w-0 flex-col p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl border", meta.badge)}>
            <Icon
              className={cn(
                "size-5",
                ["running", "processing"].includes(restore.restore_status) && "animate-spin",
              )}
              aria-hidden
            />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold" title={source}>
              {source}
            </h3>
            <p className="mt-0.5 truncate text-xs text-line-dim">
              {restore.database_driver ?? "—"} · {restore.database_name ?? "—"}
            </p>
          </div>
        </div>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-2xs font-bold tracking-wide uppercase",
            meta.badge,
          )}
        >
          {statusLabel}
        </span>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-xl border border-line/10 bg-court-deep/35 p-2.5">
          <dt className="text-line-dim">Started</dt>
          <dd className="mt-0.5 font-semibold">{stamp(restore.started_at)}</dd>
        </div>
        <div className="rounded-xl border border-line/10 bg-court-deep/35 p-2.5">
          <dt className="text-line-dim">Duration</dt>
          <dd className="mt-0.5 font-semibold">{duration(restore.duration_seconds)}</dd>
        </div>
        <div className="rounded-xl border border-line/10 bg-court-deep/35 p-2.5">
          <dt className="text-line-dim">Finished</dt>
          <dd className="mt-0.5 font-semibold">{stamp(restore.completed_at)}</dd>
        </div>
        <div className="rounded-xl border border-line/10 bg-court-deep/35 p-2.5">
          <dt className="text-line-dim">Triggered by</dt>
          <dd className="mt-0.5 truncate font-semibold" title={restore.executor?.email ?? ""}>
            {restore.executor?.email ?? "system"}
          </dd>
        </div>
      </dl>

      {restore.error_message && (
        <p className="mt-3 rounded-xl border border-signal-red/25 bg-signal-red/10 p-3 text-xs break-words text-signal-red">
          {restore.error_message}
        </p>
      )}
    </article>
  );
}

function ScheduleCard({ schedule }: { schedule: BackupSchedule }) {
  const run = useRunBackupSchedule();
  const toast = useToast();
  const enabled = schedule.is_enabled;
  const overdue = enabled && hasPassed(schedule.next_run_at);

  return (
    <article className="app-card flex h-full min-w-0 flex-col p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={cn(
              "grid size-11 shrink-0 place-items-center rounded-xl border",
              !enabled || overdue
                ? "border-signal-amber/25 bg-signal-amber/10 text-signal-amber"
                : "border-field/20 bg-field/10 text-success",
            )}
          >
            <CalendarClock className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold">{schedule.frequency_label}</h3>
            <p className="mt-0.5 truncate text-xs text-line-dim">{schedule.name}</p>
          </div>
        </div>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-2xs font-bold tracking-wide uppercase",
            !enabled || overdue
              ? "border-signal-amber/25 bg-signal-amber/10 text-signal-amber"
              : "border-field/25 bg-field/10 text-success",
          )}
        >
          <span
            className={cn("size-1.5 rounded-full", !enabled || overdue ? "bg-signal-amber" : "bg-field")}
          />
          {!enabled ? "Paused" : overdue ? "Due" : "Active"}
        </span>
      </div>

      <div className="mt-4 rounded-xl border border-line/10 bg-court-deep/35 p-3.5">
        <p className="text-2xs font-semibold tracking-[0.1em] text-line-dim uppercase">Next run</p>
        <p className="mt-1 text-sm font-semibold text-line">
          {enabled ? stampIn(schedule.next_run_at, schedule.timezone) : "Paused"}
        </p>
        <p className={cn("mt-0.5 text-xs", overdue ? "text-signal-amber" : "text-line-dim")}>
          {!enabled
            ? "Resume the schedule to run again."
            : overdue
              ? "This run is overdue."
              : fromNow(schedule.next_run_at)}
        </p>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
        <div>
          <dt className="text-2xs font-semibold tracking-[0.1em] text-line-dim uppercase">Runs at</dt>
          <dd className="mt-1 font-medium text-line">
            {schedule.execution_time} <span className="text-line-dim">{schedule.timezone}</span>
          </dd>
        </div>
        <div>
          <dt className="text-2xs font-semibold tracking-[0.1em] text-line-dim uppercase">Keeps</dt>
          <dd className="mt-1 font-medium text-line tabular-nums">Newest {schedule.retention_count}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-2xs font-semibold tracking-[0.1em] text-line-dim uppercase">Last run</dt>
          <dd className="mt-1 font-medium text-line">{stampIn(schedule.last_run_at, schedule.timezone)}</dd>
        </div>
      </dl>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-line/10 pt-3.5">
        <p className="flex items-center gap-1.5 text-xs text-line-dim">
          <Clock3 className="size-3.5" aria-hidden />
          {!enabled ? "Not scheduled" : overdue ? "Waiting to run" : "Runs automatically"}
        </p>
        <Button
          size="sm"
          variant="secondary"
          loading={run.isPending}
          onClick={() =>
            run.mutate(schedule.id, {
              onSuccess: () =>
                toast({ tone: "success", message: `${schedule.frequency_label} backup queued.` }),
              onError: (error) =>
                toast({
                  tone: "error",
                  message: error instanceof Error ? error.message : "The backup could not be queued.",
                }),
            })
          }
        >
          <Play className="size-4" aria-hidden />
          Run now
        </Button>
      </div>
    </article>
  );
}

function BackupForm({ onDone }: { onDone: () => void }) {
  const create = useCreateDatabaseBackup();
  const toast = useToast();
  const [notes, setNotes] = useState("");

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        create.mutate(notes, {
          onSuccess: () => {
            toast({ tone: "success", message: "Backup queued. It shows up here when it finishes." });
            onDone();
          },
        });
      }}
    >
      <div className="flex items-start gap-3 rounded-2xl border border-field/20 bg-field/6 p-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-field/25 bg-field/10 text-success">
          <Database className="size-5" aria-hidden />
        </span>
        <div>
          <p className="font-semibold">A complete, consistent copy</p>
          <p className="mt-1 text-sm leading-relaxed text-line-dim">
            This copies the whole database now. Big databases take a minute or two; the page updates on its
            own.
          </p>
        </div>
      </div>
      <Field label="Why now?" hint="Optional, but future you will thank present you.">
        {(p) => (
          <Textarea
            {...p}
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Before the November price change"
          />
        )}
      </Field>
      {create.error && (
        <p role="alert" className="text-sm text-signal-red">
          {create.error.message}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 border-t border-line/10 pt-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={onDone} disabled={create.isPending}>
          Cancel
        </Button>
        <Button type="submit" variant="primary" loading={create.isPending}>
          <HardDriveDownload className="size-4" aria-hidden />
          Queue backup
        </Button>
      </div>
    </form>
  );
}

function RestoreForm({ backup, onDone }: { backup: DatabaseBackupRow; onDone: () => void }) {
  const restore = useRestoreDatabaseBackup();
  const toast = useToast();
  const [confirmation, setConfirmation] = useState("");
  const ready = confirmation.trim().toUpperCase() === "RESTORE";

  return (
    <form
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        restore.mutate(
          { id: backup.id, confirmation: "RESTORE" },
          {
            onSuccess: () => {
              toast({ tone: "success", message: "Restore queued. The database will be replaced." });
              onDone();
            },
          },
        );
      }}
    >
      <div className="flex items-start gap-3 rounded-2xl border border-signal-red/35 bg-signal-red/6 p-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-signal-red/25 bg-signal-red/10 text-signal-red">
          <ShieldAlert className="size-5" aria-hidden />
        </span>
        <div>
          <p className="font-semibold text-signal-red">This replaces the live database</p>
          <p className="mt-1 text-sm leading-relaxed text-line-dim">
            Everything written after {stamp(backup.completed_at)} is lost. People using the app will be signed
            out and the database restarts from this snapshot.
          </p>
        </div>
      </div>
      <div className="rounded-xl border border-line/10 bg-court-deep/35 px-4 py-3">
        <p className="text-2xs font-semibold tracking-[0.1em] text-line-dim uppercase">Restoring</p>
        <p className="mt-1 truncate text-sm font-semibold">{backup.filename}</p>
        <p className="mt-0.5 text-xs text-line-dim">
          {bytes(backup.file_size)} · {stamp(backup.completed_at)}
        </p>
      </div>
      <Field label="Type RESTORE to confirm">
        {(p) => (
          <Input
            {...p}
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            placeholder="RESTORE"
            autoComplete="off"
          />
        )}
      </Field>
      {restore.error && (
        <p role="alert" className="text-sm text-signal-red">
          {restore.error.message}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 border-t border-line/10 pt-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={onDone} disabled={restore.isPending}>
          Cancel
        </Button>
        <Button type="submit" variant="danger" loading={restore.isPending} disabled={!ready}>
          Restore this backup
        </Button>
      </div>
    </form>
  );
}
