import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./client";
import { isOfflineSyncEnabled, withOfflineQueryCache } from "./offline";
import type { NotificationPage, NotificationPreferences } from "./notification-types";
import { notificationPageSchema, notificationPreferencesSchema } from "./notification-schemas";

const N = ["notifications"] as const;

/** The Super Admin's inbox lives under /admin; everyone else uses /notifications. */
const inboxPath = (admin: boolean) => (admin ? "/admin/notifications" : "/notifications");
const inboxKey = (admin: boolean) => [...N, admin ? "admin" : "me"];

export interface InboxOptions {
  /** Read the Super Admin's inbox instead of the signed-in person's own. */
  admin?: boolean;
  enabled?: boolean;
}

/**
 * The signed-in person's notifications, newest first. Venue staff, owners and
 * players share this inbox; the Super Admin has their own. Checks for new ones
 * every 30 seconds.
 */
export function useNotifications({ admin = false, enabled = true }: InboxOptions = {}) {
  return useQuery({
    queryKey: inboxKey(admin),
    queryFn: () =>
      withOfflineQueryCache(
        isOfflineSyncEnabled(),
        "cached_users",
        `notifications:${admin ? "admin" : "me"}`,
        () => api<NotificationPage>(inboxPath(admin), { schema: notificationPageSchema }),
        (err) => err instanceof ApiError && err.kind === "network",
      ),
    enabled,
    refetchInterval: 10_000,
    refetchOnWindowFocus: true,
  });
}

export function useMarkNotificationRead({ admin = false }: InboxOptions = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`${inboxPath(admin)}/${id}/read`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: inboxKey(admin) }),
  });
}

export function useMarkAllNotificationsRead({ admin = false }: InboxOptions = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api(`${inboxPath(admin)}/read-all`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: inboxKey(admin) }),
  });
}

export function useNotificationPreferences() {
  return useQuery({
    queryKey: [...N, "preferences"],
    queryFn: () =>
      withOfflineQueryCache(
        isOfflineSyncEnabled(),
        "cached_profiles",
        "notification_preferences:me",
        () =>
          api<NotificationPreferences>("/notification-preferences", {
            schema: notificationPreferencesSchema,
          }),
        (err) => err instanceof ApiError && err.kind === "network",
      ),
  });
}

export function useSaveNotificationPreferences() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: NotificationPreferences) =>
      api<NotificationPreferences>("/notification-preferences", {
        method: "PUT",
        body: p,
        schema: notificationPreferencesSchema,
      }),
    onSuccess: (p) => qc.setQueryData([...N, "preferences"], p),
  });
}
