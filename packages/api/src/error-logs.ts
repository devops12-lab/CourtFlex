// Unified error log viewer (frontend + backend errors) for the sysadmin
// panel pages. Each error carries a copyable public_id assigned by the API.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "./client";

export const errorLogSchema = z.object({
  id: z.number(),
  public_id: z.string(),
  source: z.enum(["backend", "frontend"]),
  level: z.string(),
  message: z.string(),
  exception_class: z.string().nullable(),
  file: z.string().nullable(),
  line: z.number().nullable(),
  url: z.string().nullable(),
  user: z.object({ id: z.number(), name: z.string(), email: z.string() }).nullable(),
  occurred_at: z.string(),
});

export const errorLogDetailSchema = errorLogSchema.extend({
  stack_trace: z.string().nullable(),
  http_method: z.string().nullable(),
  ip_address: z.string().nullable(),
  user_agent: z.string().nullable(),
  request_id: z.string().nullable(),
  context: z.record(z.string(), z.unknown()).nullable(),
  created_at: z.string().nullable(),
});

export const errorLogStatsSchema = z.object({
  total: z.number(),
  last_24h: z.number(),
  backend: z.object({ total: z.number(), last_24h: z.number() }),
  frontend: z.object({ total: z.number(), last_24h: z.number() }),
});

export type ErrorLog = z.infer<typeof errorLogSchema>;
export type ErrorLogDetail = z.infer<typeof errorLogDetailSchema>;
export type ErrorLogStats = z.infer<typeof errorLogStatsSchema>;

export const errorKeys = {
  all: ["sysadmin", "error-logs"] as const,
  list: (filters: ErrorLogFilters) => ["sysadmin", "error-logs", "list", filters] as const,
  detail: (id: number) => ["sysadmin", "error-logs", "detail", id] as const,
};

export type ErrorLogFilters = {
  search?: string;
  source?: "backend" | "frontend" | "";
  level?: string;
  page?: number;
  per_page?: number;
};

export function useErrorLogs(filters: ErrorLogFilters = {}) {
  const { page = 1, per_page = 25, search, source, level } = filters;
  return useQuery({
    queryKey: errorKeys.list({ page, per_page, search, source, level }),
    queryFn: () =>
      api<{ items: ErrorLog[]; pagination: { current_page: number; last_page: number; per_page: number; total: number }; stats: ErrorLogStats }>(
        "/sysadmin/error-logs",
        {
          query: {
            page: String(page),
            per_page: String(per_page),
            search: search || undefined,
            source: source || undefined,
            level: level || undefined,
          },
        },
      ),
    placeholderData: keepPreviousData,
  });
}

export function useErrorLog(id: number | null) {
  return useQuery({
    queryKey: errorKeys.detail(id ?? 0),
    enabled: id !== null,
    queryFn: () => api<ErrorLogDetail>(`/sysadmin/error-logs/${id}`, { schema: errorLogDetailSchema }),
  });
}

export function useDeleteErrorLog() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api<void>(`/sysadmin/error-logs/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: errorKeys.all }),
  });
}

/**
 * Clear (bulk delete) error entries. Without filters this wipes the whole
 * store, so the API requires the confirm flag.
 */
export function useClearErrorLogs() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (filters: { source?: string; level?: string } = {}) =>
      api<{ deleted_count: number }>("/sysadmin/error-logs/clear", {
        method: "POST",
        body: { ...filters, confirm: true },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: errorKeys.all }),
  });
}
