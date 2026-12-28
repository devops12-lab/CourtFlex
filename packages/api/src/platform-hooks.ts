import { offlineRead } from "./offline";
// Platform-wide settings and announcements every app reads (Phase 6, A5).
import { queryOptions, useQuery, type QueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "./client";
import type { AdvertisementBanner, Announcement, PlatformSettings } from "./admin-types";
import { advertisementBannerSchema, announcementSchema, platformSettingsSchema } from "./admin-schemas";

/** Shown until the settings load, and if they can't. Matches the platform's defaults. */
export const defaultPlatformSettings: PlatformSettings = {
  trial_days: 14,
  trial_max_courts: 4,
  booking_hold_minutes: 2,
  max_player_clubs: 3,
  venue_signups_open: true,
  support_email: "support@courtflex.test",
  support_phone: "0917 555 0100",
  support_facebook_url: "",
  google_auth_enabled: false,
};

export type GoogleAuthRole = "player" | "owner" | "organizer";

export function googleAuthRedirectUrl(role: GoogleAuthRole, intent: "login" | "register" = "login"): string {
  const params = new URLSearchParams({ role, intent });
  return `/api/v1/auth/google/redirect?${params.toString()}`;
}

/** Trial length, sign-ups open, support contact. Public, cached for a few minutes. */
export function usePlatformSettings() {
  const q = useQuery({
    queryKey: ["platform", "settings"],
    queryFn: ({ queryKey }) =>
      offlineRead("cached_clubs", queryKey, () =>
        api<PlatformSettings>("/platform/settings", { schema: platformSettingsSchema }),
      ),
    staleTime: 5 * 60_000,
  });
  return { ...q, settings: q.data ?? defaultPlatformSettings };
}

/**
 * The paid banners showing on the player home right now, in the Super Admin's
 * order. Empty (or a failed read) means the carousel stays hidden.
 */
const advertisementsQuery = queryOptions({
  queryKey: ["platform", "advertisements"],
  queryFn: () =>
    api<AdvertisementBanner[]>("/advertisements", { schema: z.array(advertisementBannerSchema) }),
  staleTime: 60_000,
});

export function useAdvertisements(enabled = true) {
  return useQuery({ ...advertisementsQuery, enabled });
}

/**
 * Warm the banner slot while the player app boots. The feed is public, so the
 * home paints its carousel with the rest of the page instead of popping it in
 * after a second round trip.
 */
export function prefetchAdvertisements(queryClient: QueryClient) {
  return queryClient.prefetchQuery(advertisementsQuery);
}

/** Live announcements for the player app or the owner portal. */
export function useAnnouncements(audience: "players" | "owners", enabled = true) {
  return useQuery({
    queryKey: ["platform", "announcements", audience],
    queryFn: ({ queryKey }) =>
      offlineRead("cached_clubs", queryKey, () =>
        api<Announcement[]>("/announcements", {
          query: { for: audience },
          schema: z.array(announcementSchema),
        }),
      ),
    enabled,
    staleTime: 60_000,
  });
}
