// Private feedback to CourtFlex. The people who send it see their own and its
// status; Admins read everything, with notes the sender never sees. Nothing
// here is stored on the device, so feedback never sits in an offline cache.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "./client";

const iso = z.iso.datetime({ offset: true });

export const feedbackCategories = [
  "general",
  "bug",
  "feature",
  "ui_ux",
  "performance",
  "booking",
  "ranking",
  "open_play",
  "tournament",
  "subscription",
  "payment",
  "other",
] as const;
export type FeedbackCategory = (typeof feedbackCategories)[number];

export const feedbackStatuses = ["new", "under_review", "in_progress", "resolved", "closed"] as const;
export type FeedbackStatus = (typeof feedbackStatuses)[number];

export const feedbackPriorities = ["low", "normal", "high", "urgent"] as const;
export type FeedbackPriority = (typeof feedbackPriorities)[number];

export const feedbackRoles = ["player", "owner", "staff", "organizer"] as const;
export type FeedbackRole = (typeof feedbackRoles)[number];

const attachmentSchema = z.object({
  id: z.string(),
  url: z.string(),
  mime: z.string(),
  width: z.number().nullable(),
  height: z.number().nullable(),
});
export type FeedbackAttachment = z.infer<typeof attachmentSchema>;

export const myFeedbackSchema = z.object({
  id: z.string(),
  category: z.enum(feedbackCategories).catch("other"),
  subject: z.string(),
  message: z.string(),
  rating: z.number().int().nullable(),
  status: z.enum(feedbackStatuses).catch("new"),
  submitted_at: iso.nullable(),
  resolved_at: iso.nullable(),
  attachments: z.array(attachmentSchema),
  history: z.array(z.object({ status: z.enum(feedbackStatuses).catch("new"), at: iso.nullable() })),
});
export type MyFeedback = z.infer<typeof myFeedbackSchema>;

const pageMeta = z.object({ page: z.number(), pages: z.number(), total: z.number() });

const FB = ["feedback"] as const;

/** The signed-in person's own feedback, newest first, and the roles they can send it as. */
export function useMyFeedback(page = 1) {
  return useQuery({
    queryKey: [...FB, "mine", page],
    queryFn: () =>
      api("/feedback", {
        query: { page: page > 1 ? String(page) : undefined },
        schema: z.object({
          data: z.array(myFeedbackSchema),
          meta: pageMeta.extend({ roles: z.array(z.enum(feedbackRoles)).catch([]) }),
        }),
        paged: true,
      }),
    placeholderData: keepPreviousData,
  });
}

export interface FeedbackInput {
  category: FeedbackCategory;
  subject: string;
  message: string;
  rating?: number | null;
  /** The role it's sent as, when the account has several. */
  as?: FeedbackRole;
  /** The page or area it's about, filled in by the app. */
  module_reference?: string;
  app_version?: string | null;
  platform?: "web" | "pwa" | "android" | "ios";
  screenshots: File[];
}

export function useSendFeedback() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: FeedbackInput) => {
      const form = new FormData();
      form.append("category", input.category);
      form.append("subject", input.subject);
      form.append("message", input.message);
      if (input.rating) form.append("rating", String(input.rating));
      if (input.as) form.append("as", input.as);
      if (input.module_reference) form.append("module_reference", input.module_reference.slice(0, 200));
      if (input.app_version) form.append("app_version", input.app_version.slice(0, 40));
      if (input.platform) form.append("platform", input.platform);
      input.screenshots.forEach((file) => form.append("screenshots[]", file));
      return api<MyFeedback>("/feedback", { method: "POST", body: form, schema: myFeedbackSchema });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: FB }),
  });
}

// ── Admin inbox ──────────────────────────────────────────

const personRef = z.object({ id: z.string(), name: z.string() });

export const feedbackRowSchema = z.object({
  id: z.string(),
  category: z.enum(feedbackCategories).catch("other"),
  subject: z.string(),
  excerpt: z.string(),
  rating: z.number().int().nullable(),
  status: z.enum(feedbackStatuses).catch("new"),
  priority: z.enum(feedbackPriorities).catch("normal"),
  submitter: personRef.extend({ email: z.string() }).nullable(),
  submitter_role: z.enum(feedbackRoles).catch("player"),
  assignee: personRef.nullable(),
  attachments_count: z.number().int(),
  archived: z.boolean(),
  submitted_at: iso.nullable(),
  updated_at: iso.nullable(),
});
export type FeedbackRow = z.infer<typeof feedbackRowSchema>;

export const feedbackDetailSchema = feedbackRowSchema.extend({
  message: z.string(),
  app_version: z.string().nullable(),
  platform: z.string().nullable(),
  module_reference: z.string().nullable(),
  resolved_by: personRef.nullable(),
  resolved_at: iso.nullable(),
  attachments: z.array(attachmentSchema),
  notes: z.array(z.object({ id: z.string(), body: z.string(), by: z.string(), at: iso.nullable() })),
  history: z.array(
    z.object({
      from: z.string().nullable(),
      to: z.enum(feedbackStatuses).catch("new"),
      by: z.string(),
      at: iso.nullable(),
    }),
  ),
});
export type FeedbackDetail = z.infer<typeof feedbackDetailSchema>;

export const feedbackSummarySchema = z.object({
  total: z.number().int(),
  by_status: z.record(z.string(), z.number().int()),
  by_category: z.record(z.string(), z.number().int()),
  average_rating: z.number().nullable(),
  rated: z.number().int(),
});
export type FeedbackSummary = z.infer<typeof feedbackSummarySchema>;

export interface FeedbackFilters {
  q?: string;
  status?: FeedbackStatus | "";
  category?: FeedbackCategory | "";
  priority?: FeedbackPriority | "";
  role?: FeedbackRole | "";
  rating?: string;
  assigned?: "" | "me" | "none";
  archived?: "" | "only" | "include";
  from?: string;
  to?: string;
  page?: number;
}

const AF = ["admin", "feedback"] as const;

export function useFeedbackInbox(filters: FeedbackFilters) {
  const query = Object.fromEntries(
    Object.entries({ ...filters, page: filters.page && filters.page > 1 ? String(filters.page) : undefined })
      .filter(([, value]) => value !== undefined && value !== "")
      .map(([key, value]) => [key, String(value)]),
  );
  return useQuery({
    queryKey: [...AF, "list", query],
    queryFn: () =>
      api("/admin/feedback", { query, schema: z.object({ data: z.array(feedbackRowSchema), meta: pageMeta }), paged: true }),
    placeholderData: keepPreviousData,
  });
}

export function useFeedbackSummary() {
  return useQuery({
    queryKey: [...AF, "summary"],
    queryFn: () => api("/admin/feedback/summary", { schema: feedbackSummarySchema }),
  });
}

export function useFeedbackDetail(id: string | undefined) {
  return useQuery({
    queryKey: [...AF, "detail", id],
    queryFn: () => api(`/admin/feedback/${id}`, { schema: feedbackDetailSchema }),
    enabled: !!id,
  });
}

export function useFeedbackAssignees() {
  return useQuery({
    queryKey: [...AF, "assignees"],
    queryFn: () => api("/admin/feedback/assignees", { schema: z.array(personRef) }),
    staleTime: 5 * 60_000,
  });
}

export interface FeedbackChange {
  status?: FeedbackStatus;
  priority?: FeedbackPriority;
  assigned_to?: string | null;
  archived?: boolean;
}

export function useUpdateFeedback(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (change: FeedbackChange) =>
      api(`/admin/feedback/${id}`, { method: "PATCH", body: change, schema: feedbackDetailSchema }),
    onSuccess: (saved) => {
      qc.setQueryData([...AF, "detail", id], saved);
      void qc.invalidateQueries({ queryKey: [...AF, "list"] });
      void qc.invalidateQueries({ queryKey: [...AF, "summary"] });
    },
  });
}

export function useAddFeedbackNote(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) =>
      api(`/admin/feedback/${id}/notes`, { method: "POST", body: { body }, schema: feedbackDetailSchema }),
    onSuccess: (saved) => qc.setQueryData([...AF, "detail", id], saved),
  });
}
