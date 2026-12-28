import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "./client";
import {
  adminClubDetailSchema,
  adminClubRowSchema,
  adminDashboardSchema,
  adminDisputeSchema,
  adminInvoiceRowSchema,
  adminPlanSchema,
  adminRatingRowSchema,
  adminRevenueSchema,
  adminSubscriptionRowSchema,
  adminVenueDetailSchema,
  adminVenueRowSchema,
  advertisementSchema,
  announcementSchema,
  auditPageSchema,
  emailSettingsSchema,
  organizerQueueSchema,
  platformPaymentChannelSchema,
  platformSettingsSchema,
  ratingAdjustmentSchema,
  ratingRulesSchema,
} from "./admin-schemas";
import type {
  AdminClubDetail,
  AdminClubRow,
  AdminDashboard,
  AdminDispute,
  AdminRatingRow,
  AdminInvoiceRow,
  AdminPlan,
  AdminRevenue,
  AdminSubscriptionRow,
  AdminVenueDetail,
  AdminVenueRow,
  Advertisement,
  AdvertisementInput,
  Announcement,
  AnnouncementInput,
  AuditPage,
  EmailSettings,
  EmailSettingsInput,
  OrgDecisionInput,
  OrgKind,
  InvoicePaymentMethod,
  OrganizerApplication,
  OrganizerQueue,
  OrgStatus,
  PlatformPaymentChannel,
  PlatformPaymentChannelInput,
  PlatformSettings,
  RatingAdjustment,
  RatingRulesInput,
  SubscriptionPlanInput,
} from "./admin-types";

export const adminKeys = {
  all: ["admin"] as const,
  dashboard: ["admin", "dashboard"] as const,
};

/** Platform numbers, the review queue and recent admin activity. */
export function useAdminDashboard() {
  return useQuery({
    queryKey: adminKeys.dashboard,
    queryFn: () => api<AdminDashboard>("/admin/dashboard", { schema: adminDashboardSchema }),
  });
}

// ── Venues and clubs (A2) ─────────────────────────────────

export interface OrgSearch {
  q?: string;
  status?: OrgStatus | "";
}

export function useAdminVenues(search: OrgSearch) {
  return useQuery({
    queryKey: [...adminKeys.all, "venues", search],
    queryFn: () =>
      api<AdminVenueRow[]>("/admin/venues", {
        query: { q: search.q || undefined, status: search.status || undefined },
        schema: z.array(adminVenueRowSchema),
      }),
    placeholderData: keepPreviousData,
  });
}

export function useAdminVenue(id: string | undefined) {
  return useQuery({
    queryKey: [...adminKeys.all, "venue", id],
    queryFn: () => api<AdminVenueDetail>(`/admin/venues/${id}`, { schema: adminVenueDetailSchema }),
    enabled: !!id,
  });
}

export function useAdminClubs(search: OrgSearch) {
  return useQuery({
    queryKey: [...adminKeys.all, "clubs", search],
    queryFn: () =>
      api<AdminClubRow[]>("/admin/clubs", {
        query: { q: search.q || undefined, status: search.status || undefined },
        schema: z.array(adminClubRowSchema),
      }),
    placeholderData: keepPreviousData,
  });
}

export function useAdminClub(id: string | undefined) {
  return useQuery({
    queryKey: [...adminKeys.all, "club", id],
    queryFn: () => api<AdminClubDetail>(`/admin/clubs/${id}`, { schema: adminClubDetailSchema }),
    enabled: !!id,
  });
}

/**
 * Removes a community club, its members and the events it hosted. A reason is kept
 * in the audit log.
 *
 * `onDeleted` runs as the mutation's own callback, before the refresh below. The
 * club page unmounts once that refresh 404s, and a callback passed to `mutate()`
 * would be dropped with it — leaving the person on a "not found" page after a
 * successful delete.
 */
export function useDeleteAdminClub(id: string, onDeleted?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { reason: string }) =>
      api<{ deleted: true; sessions: number; tournaments: number }>(`/admin/clubs/${id}`, {
        method: "DELETE",
        body: input,
      }),
    onSuccess: () => {
      onDeleted?.();
      void qc.invalidateQueries({ queryKey: adminKeys.all });
    },
  });
}

/** Approve, decline, suspend or reactivate. Refreshes every admin view afterwards. */
export function useOrgDecision(kind: OrgKind, id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: OrgDecisionInput) =>
      api(`/admin/${kind === "venue" ? "venues" : "clubs"}/${id}/decision`, { method: "POST", body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

// ── Organizer sign-ups ────────────────────────────────────

/** The organizer queue, newest first, with totals for each status. */
export function useOrganizerQueue(
  search: { status?: string; q?: string },
  options: { enabled?: boolean } = {},
) {
  const params = new URLSearchParams();
  if (search.status) params.set("status", search.status);
  if (search.q) params.set("q", search.q);
  return useQuery({
    queryKey: [...adminKeys.all, "organizer-applications", search],
    queryFn: () =>
      api<OrganizerQueue>(`/admin/organizer-applications?${params.toString()}`, {
        schema: organizerQueueSchema,
      }),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });
}

/** Approve opens the account (they can sign in); decline needs a reason they see. */
export function useOrganizerDecision(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { decision: "approve" | "reject"; reason?: string }) =>
      api<OrganizerApplication>(`/admin/organizer-applications/${id}/decision`, {
        method: "POST",
        body: input,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

// ── Plans, subscriptions, invoices, revenue (A4) ──────────

export function useAdminPlans() {
  return useQuery({
    queryKey: [...adminKeys.all, "plans"],
    queryFn: () => api<AdminPlan[]>("/admin/plans", { schema: z.array(adminPlanSchema) }),
  });
}

/** Creates a plan, or edits the one with `code`. */
export function useSaveSubscriptionPlan(code?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SubscriptionPlanInput) =>
      api<AdminPlan>(code ? `/admin/plans/${code}` : "/admin/plans", {
        method: code ? "PATCH" : "POST",
        body: input,
        schema: adminPlanSchema,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

/** Deletes a plan no venue has used. A reason is kept in the audit log. */
export function useDeleteSubscriptionPlan(code: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { reason: string }) =>
      api<{ deleted: true }>(`/admin/plans/${code}`, { method: "DELETE", body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

export function useAdminSubscriptions(search: { q?: string; status?: string }) {
  return useQuery({
    queryKey: [...adminKeys.all, "subscriptions", search],
    queryFn: () =>
      api<AdminSubscriptionRow[]>("/admin/subscriptions", {
        query: { q: search.q || undefined, status: search.status || undefined },
        schema: z.array(adminSubscriptionRowSchema),
      }),
    placeholderData: keepPreviousData,
  });
}

export function useExtendTrial(subscriptionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { days: number; reason: string }) =>
      api<AdminSubscriptionRow>(`/admin/subscriptions/${subscriptionId}/extend-trial`, {
        method: "POST",
        body: input,
        schema: adminSubscriptionRowSchema,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

export function useChangePlan(subscriptionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { plan_code: string; reason?: string }) =>
      api<AdminSubscriptionRow>(`/admin/subscriptions/${subscriptionId}/change-plan`, {
        method: "POST",
        body: input,
        schema: adminSubscriptionRowSchema,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

export function useEndTrial(subscriptionId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { reason?: string }) =>
      api<AdminSubscriptionRow>(`/admin/subscriptions/${subscriptionId}/end-trial`, {
        method: "POST",
        body: input,
        schema: adminSubscriptionRowSchema,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

export function useAdminInvoices(
  search: { q?: string; status?: string },
  options: { enabled?: boolean; refetchInterval?: number } = {},
) {
  return useQuery({
    queryKey: [...adminKeys.all, "invoices", search],
    queryFn: () =>
      api<AdminInvoiceRow[]>("/admin/invoices", {
        query: { q: search.q || undefined, status: search.status || undefined },
        schema: z.array(adminInvoiceRowSchema),
      }),
    enabled: options.enabled ?? true,
    refetchInterval: options.refetchInterval,
    placeholderData: keepPreviousData,
  });
}

export function useMarkInvoicePaid(invoiceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { method: InvoicePaymentMethod; reference?: string }) =>
      api<AdminInvoiceRow>(`/admin/invoices/${invoiceId}/mark-paid`, {
        method: "POST",
        body: input,
        schema: adminInvoiceRowSchema,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

export function useVoidInvoice(invoiceId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { reason: string }) =>
      api<AdminInvoiceRow>(`/admin/invoices/${invoiceId}/void`, {
        method: "POST",
        body: input,
        schema: adminInvoiceRowSchema,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

/** Every subscription payment channel, active or not, in display order. */
export function usePlatformPaymentChannels() {
  return useQuery({
    queryKey: [...adminKeys.all, "payment-channels"],
    queryFn: () =>
      api<PlatformPaymentChannel[]>("/admin/payment-methods", {
        schema: z.array(platformPaymentChannelSchema),
      }),
  });
}

/** Adds a channel, or edits the one with `id`. */
export function useSavePlatformPaymentChannel(id?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: PlatformPaymentChannelInput) => {
      const form = new FormData();
      form.append("name", input.name);
      form.append("type", input.type);
      form.append("account_name", input.account_name ?? "");
      form.append("account_number", input.account_number ?? "");
      form.append("instructions", input.instructions ?? "");
      if (input.is_active !== undefined) form.append("is_active", input.is_active ? "1" : "0");
      if (input.sort_order !== undefined) form.append("sort_order", String(input.sort_order));
      if (input.qr_image) form.append("qr_image", input.qr_image);
      // PHP only parses multipart bodies on POST, so an update overrides the method.
      if (id) form.append("_method", "PATCH");

      return api<PlatformPaymentChannel>(`/admin/payment-methods${id ? `/${id}` : ""}`, {
        method: "POST",
        body: form,
        schema: platformPaymentChannelSchema,
      });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

export function useDeletePlatformPaymentChannel() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/admin/payment-methods/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

export function useAdminRevenue() {
  return useQuery({
    queryKey: [...adminKeys.all, "revenue"],
    queryFn: () => api<AdminRevenue>("/admin/revenue", { schema: adminRevenueSchema }),
  });
}

// ── Audit log, announcements, settings (A5) ───────────────

export function useAuditLog(search: { q?: string; type?: string; page?: number }) {
  return useQuery({
    queryKey: [...adminKeys.all, "audit", search],
    queryFn: () =>
      api<AuditPage>("/admin/audit-logs", {
        query: { q: search.q || undefined, type: search.type || undefined, page: String(search.page ?? 1) },
        schema: auditPageSchema,
      }),
    placeholderData: keepPreviousData,
  });
}

export function useAdminAnnouncements() {
  return useQuery({
    queryKey: [...adminKeys.all, "announcements"],
    queryFn: () => api<Announcement[]>("/admin/announcements", { schema: z.array(announcementSchema) }),
  });
}

/** Posts an announcement, or edits the one with `id`. Refreshes the banners too. */
export function useSaveAnnouncement(id?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AnnouncementInput) =>
      api<Announcement>(id ? `/admin/announcements/${id}` : "/admin/announcements", {
        method: id ? "PATCH" : "POST",
        body: input,
        schema: announcementSchema,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminKeys.all });
      void qc.invalidateQueries({ queryKey: ["platform"] });
    },
  });
}

export function useEndAnnouncement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<Announcement>(`/admin/announcements/${id}/end`, {
        method: "POST",
        schema: announcementSchema,
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminKeys.all });
      void qc.invalidateQueries({ queryKey: ["platform"] });
    },
  });
}

/** Every banner on the player home, live or not: the Super Admin's ad desk. */
export function useAdminAdvertisements() {
  return useQuery({
    queryKey: [...adminKeys.all, "advertisements"],
    queryFn: () => api<Advertisement[]>("/admin/advertisements", { schema: z.array(advertisementSchema) }),
  });
}

/** Adds a banner, or edits the one with `id`. Refreshes the player carousel too. */
export function useSaveAdvertisement(id?: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AdvertisementInput) => {
      const form = new FormData();
      form.append("title", input.title);
      if (input.tagline !== undefined) form.append("tagline", input.tagline ?? "");
      if (input.body !== undefined) form.append("body", input.body ?? "");
      if (input.advertiser !== undefined) form.append("advertiser", input.advertiser ?? "");
      if (input.tags !== undefined) {
        if (input.tags.length === 0) {
          form.append("tags_cleared", "1");
        } else {
          input.tags.forEach((tagId) => form.append("tags[]", tagId));
        }
      }
      if (input.link_url !== undefined) form.append("link_url", input.link_url ?? "");
      if (input.cta_label) form.append("cta_label", input.cta_label);
      if (input.is_active !== undefined) form.append("is_active", input.is_active ? "1" : "0");
      if (input.sort_order !== undefined) form.append("sort_order", String(input.sort_order));
      if (input.starts_at) form.append("starts_at", input.starts_at);
      // Always sent, so clearing the end date reaches the API.
      form.append("ends_at", input.ends_at ?? "");
      if (input.image_url) form.append("image_url", input.image_url);
      if (input.image) form.append("image", input.image);

      // PHP only parses multipart bodies on POST, so an update is a POST with
      // Laravel's _method override rather than a real PATCH.
      if (id) form.append("_method", "PATCH");

      return api<Advertisement>(`/admin/advertisements${id ? `/${id}` : ""}`, {
        method: "POST",
        body: form,
        schema: advertisementSchema,
      });
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminKeys.all });
      void qc.invalidateQueries({ queryKey: ["platform"] });
      void qc.invalidateQueries({ queryKey: ["feed"] });
    },
  });
}

export function useDeleteAdvertisement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<{ id: string }>(`/admin/advertisements/${id}`, {
        method: "DELETE",
        schema: z.object({ id: z.string() }),
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: adminKeys.all });
      void qc.invalidateQueries({ queryKey: ["platform"] });
      void qc.invalidateQueries({ queryKey: ["feed"] });
    },
  });
}

export function useEmailSettings() {
  return useQuery({
    queryKey: ["admin", "email-settings"],
    queryFn: () => api<EmailSettings>("/admin/email-settings", { schema: emailSettingsSchema }),
  });
}

export function useSaveEmailSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: EmailSettingsInput) =>
      api<EmailSettings>("/admin/email-settings", {
        method: "PUT",
        body: input,
        schema: emailSettingsSchema,
      }),
    onSuccess: (settings) => qc.setQueryData(["admin", "email-settings"], settings),
  });
}

export function useSendTestEmail() {
  return useMutation({
    mutationFn: (email: string) =>
      api<{ sent: true }>("/admin/email-settings/test", {
        method: "POST",
        body: { email },
        schema: z.object({ sent: z.literal(true) }),
      }),
  });
}

export function useSavePlatformSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: PlatformSettings) =>
      api<PlatformSettings>("/admin/settings", {
        method: "PUT",
        body: input,
        schema: platformSettingsSchema,
      }),
    onSuccess: (s) => {
      qc.setQueryData(["platform", "settings"], s);
      void qc.invalidateQueries({ queryKey: adminKeys.all });
    },
  });
}

// ── Competition (Phase 5, M5) ─────────────────────────────

export function useAdminDisputes(status: "open" | "resolved") {
  return useQuery({
    queryKey: [...adminKeys.all, "disputes", status],
    queryFn: () =>
      api<AdminDispute[]>("/admin/disputes", {
        query: { status },
        schema: z.array(adminDisputeSchema),
      }),
  });
}

/** Keep the disputed result (official, rated) or void the match. The note is shown to the players. */
export function useResolveDispute(matchId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { decision: "keep" | "void"; note: string }) =>
      api<AdminDispute>(`/admin/matches/${matchId}/resolve`, {
        method: "POST",
        body: input,
        schema: adminDisputeSchema,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

/** Void an official result and undo its rating changes with correcting entries. */
export function useReverseMatch(matchId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { reason: string }) =>
      api<{ reversed: string; rating_changes_undone: number }>(`/admin/matches/${matchId}/reverse`, {
        method: "POST",
        body: input,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

export function useAdminRatings(q: string) {
  return useQuery({
    queryKey: [...adminKeys.all, "ratings", q],
    queryFn: () =>
      api<AdminRatingRow[]>("/admin/ratings", {
        query: { q: q || undefined },
        schema: z.array(adminRatingRowSchema),
      }),
    placeholderData: keepPreviousData,
  });
}

export function useRatingAdjustments() {
  return useQuery({
    queryKey: [...adminKeys.all, "rating-adjustments"],
    queryFn: () =>
      api<RatingAdjustment[]>("/admin/ratings/adjustments", {
        schema: z.array(ratingAdjustmentSchema),
      }),
  });
}

export function useAdjustRating() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { player_id: string; type: "singles" | "doubles"; rating: number; reason: string }) =>
      api("/admin/ratings/adjust", { method: "POST", body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

export function useRatingRules() {
  return useQuery({
    queryKey: [...adminKeys.all, "rating-rules"],
    queryFn: () => api<RatingRulesInput>("/admin/rating-rules", { schema: ratingRulesSchema }),
  });
}

export function useSaveRatingRules() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: RatingRulesInput) =>
      api<RatingRulesInput>("/admin/rating-rules", {
        method: "PUT",
        body: input,
        schema: ratingRulesSchema,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

// ── Offline sync health ───────────────────────────────────

export interface SyncHealth {
  window_hours: number;
  operations: {
    total: number;
    by_status: Partial<Record<"applied" | "rejected" | "conflict" | "failed", number>>;
    applied_rate: number;
    problems_by_type: Array<{ entity_type: string; status: string; total: number }>;
  };
  open_conflicts: {
    total: number;
    by_reason: Array<{ reason: string; total: number; oldest: string | null }>;
  };
  devices_with_unsent_work: Array<{
    user: { id: string; name: string } | null;
    device_id: string;
    device_name: string | null;
    platform: string | null;
    pending: number;
    failed: number;
    conflicts: number;
    reported_at: string | null;
    last_seen_at: string | null;
    stale: boolean;
  }>;
  sync_enabled: boolean;
}

/** Offline sync at a glance for Admins: the last day's outcomes, open conflicts, devices holding work. */
export function useSyncHealth() {
  return useQuery({
    queryKey: ["admin", "sync-health"],
    queryFn: () => api<SyncHealth>("/admin/sync-health"),
    refetchInterval: 60_000,
  });
}
