// Database backup & restore for the Super Admin portal (GitHub Nov 11 work).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api, UPLOAD_TIMEOUT_MS } from "./client";

const backupStatus = z.enum(["pending", "processing", "completed", "failed", "deleted"]);
const backupType = z.enum(["manual", "daily", "weekly", "monthly", "uploaded"]);

export const databaseBackupSchema = z.object({
  id: z.number(),
  uuid: z.string(),
  filename: z.string(),
  original_filename: z.string().nullable(),
  database_driver: z.string(),
  database_name: z.string(),
  backup_type: backupType,
  backup_type_label: z.string(),
  // Null until the dump finishes: a queued backup has no file yet.
  file_size: z.number().nullable(),
  status: backupStatus,
  status_label: z.string(),
  started_at: z.string().nullable(),
  completed_at: z.string().nullable(),
  duration_seconds: z.number().nullable(),
  error_message: z.string().nullable(),
  can_download: z.boolean(),
  can_restore: z.boolean(),
  creator: z.object({ id: z.number(), name: z.string(), email: z.string() }).nullable().optional(),
  created_at: z.string().nullable(),
});

export const backupScheduleSchema = z.object({
  id: z.number(),
  name: z.string(),
  frequency: z.string(),
  frequency_label: z.string(),
  is_enabled: z.boolean(),
  execution_time: z.string(),
  day_of_week: z.number().nullable(),
  day_of_month: z.number().nullable(),
  timezone: z.string(),
  retention_count: z.number(),
  last_run_at: z.string().nullable(),
  next_run_at: z.string().nullable(),
});

/** One restore attempt against the live database. */
export const databaseRestoreSchema = z.object({
  id: z.number(),
  uuid: z.string(),
  database_backup_id: z.number().nullable(),
  original_filename: z.string().nullable(),
  database_driver: z.string().nullable(),
  database_name: z.string().nullable(),
  restore_status: z.string(),
  started_at: z.string().nullable(),
  completed_at: z.string().nullable(),
  duration_seconds: z.number().nullable(),
  executed_by: z.number().nullable(),
  error_message: z.string().nullable(),
  executor: z.object({ id: z.number(), name: z.string(), email: z.string() }).nullable().optional(),
  backup: z.object({ id: z.number(), filename: z.string() }).nullable().optional(),
});

export type DatabaseRestore = z.infer<typeof databaseRestoreSchema>;

export type DatabaseBackup = z.infer<typeof databaseBackupSchema>;
export type BackupSchedule = z.infer<typeof backupScheduleSchema>;

export const backupKeys = {
  all: ["sysadmin", "database-backups"] as const,
  list: ["sysadmin", "database-backups", "list"] as const,
  schedules: ["sysadmin", "database-backups", "schedules"] as const,
};

const backupListSchema = z.array(databaseBackupSchema);

/** Backup history, newest first. */
export function useDatabaseBackups() {
  return useQuery({
    queryKey: backupKeys.list,
    queryFn: () =>
      api<DatabaseBackup[]>("/sysadmin/database-backups", {
        query: { per_page: "50" },
        schema: backupListSchema,
      }),
    // A queued backup flips to completed in the background, so poll while any
    // record is still pending or processing.
    refetchInterval: (query) => {
      const rows = query.state.data;
      if (!rows) return false;
      return rows.some((row) => row.status === "pending" || row.status === "processing") ? 4000 : false;
    },
  });
}

export function useBackupSchedules() {
  return useQuery({
    queryKey: backupKeys.schedules,
    queryFn: () =>
      api<BackupSchedule[]>("/sysadmin/backup-schedules", { schema: z.array(backupScheduleSchema) }),
  });
}

export function useCreateDatabaseBackup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (notes: string) =>
      api<DatabaseBackup>("/sysadmin/database-backups", {
        method: "POST",
        body: { notes: notes || undefined },
        schema: databaseBackupSchema,
        // Dumping the whole database takes a while.
        timeoutMs: UPLOAD_TIMEOUT_MS,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: backupKeys.all }),
  });
}

export function useDeleteDatabaseBackup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<void>(`/sysadmin/database-backups/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: backupKeys.all }),
  });
}

/**
 * Restoring replaces the live database, so the API insists on the word
 * RESTORE plus an explicit acknowledgement.
 */
export function useRestoreDatabaseBackup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, confirmation }: { id: number; confirmation: string }) =>
      api<unknown>(`/sysadmin/database-backups/${id}/restore`, {
        method: "POST",
        body: { confirmation, acknowledge: true },
        timeoutMs: UPLOAD_TIMEOUT_MS,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: backupKeys.all }),
  });
}

export function useRunBackupSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<unknown>(`/sysadmin/backup-schedules/${id}/run`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: backupKeys.all }),
  });
}

const restoreListSchema = z.array(databaseRestoreSchema);

/** Recent restore operations, newest first. */
export function useDatabaseRestores() {
  return useQuery({
    queryKey: [...backupKeys.all, "restores"] as const,
    queryFn: () =>
      api<DatabaseRestore[]>("/sysadmin/database-backups/operations", {
        query: { per_page: "50" },
        schema: restoreListSchema,
      }),
    // A running restore flips to completed/error in the background.
    refetchInterval: (query) => {
      const rows = query.state.data;
      if (!rows) return false;
      return rows.some((row) => row.restore_status === "pending" || row.restore_status === "running")
        ? 4000
        : false;
    },
  });
}

/**
 * Downloads a completed dump. The endpoint streams a file, so it can't go
 * through `api()`, which expects JSON.
 */
export async function downloadDatabaseBackup(backup: DatabaseBackup): Promise<void> {
  const base = new URL("/api/v1", window.location.origin);
  const response = await fetch(
    new URL(base.pathname + `/sysadmin/database-backups/${backup.id}/download`, base.origin),
    {
      credentials: "include",
      headers: { Accept: "application/octet-stream" },
    },
  );

  if (!response.ok) throw new Error("The backup could not be downloaded. Try again in a moment.");

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = backup.filename;
  link.click();
  URL.revokeObjectURL(url);
}
