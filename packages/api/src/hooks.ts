import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./client";
import {
  connectivityManager,
  isOfflineSessionExpired,
  isOfflineSyncEnabled,
  offlineManager,
  searchOfflinePlayers,
  touchOfflineSession,
} from "./offline";
import {
  availabilitySchema,
  courtDetailSchema,
  paymentAdjustmentSchema,
  scheduleExceptionSchema,
  staffMemberSchema,
  bookingDetailSchema,
  bookingSchema,
  calendarDaySchema,
  clubSchema,
  courtSchema,
  dailySummarySchema,
  clubPaymentMethodSchema,
  meSchema,
  paymentRecordSchema,
  playerSearchSchema,
  subscriptionSchema,
  clubPlansSchema,
  subscriptionPaymentChannelsSchema,
} from "./schemas";
import { z } from "zod";

import type {
  AccountInput,
  AdjustmentInput,
  AvailabilitySlot,
  BookingDetail,
  Booking,
  CalendarDay,
  ClosureInput,
  Club,
  ClubSubscription,
  ClubUpdateInput,
  Court,
  CourtDetail,
  CourtInput,
  CourtImage,
  DailySummary,
  ISODate,
  Me,
  OperatingHours,
  ClubPaymentMethod,
  ClubPaymentMethodInput,
  ClubPlan,
  ChoosePlanInput,
  PaySubscriptionInvoiceInput,
  PaymentAdjustment,
  PaymentRecord,
  PasswordChangeInput,
  PlayerSearchResult,
  PriceRuleInput,
  RecordPaymentInput,
  RenewSubscriptionInput,
  ScheduleException,
  StaffCreateInput,
  StaffMember,
  StaffRole,
  SubscriptionPaymentChannel,
  UUID,
  UserGender,
  WalkInBookingInput,
} from "./types";

const courtListSchema = z.array(courtSchema);
const closureListSchema = z.array(scheduleExceptionSchema);
const staffListSchema = z.array(staffMemberSchema);

export const queryKeys = {
  me: ["me"] as const,
  club: (clubId: UUID) => ["clubs", clubId] as const,
  courts: (clubId: UUID) => ["clubs", clubId, "courts"] as const,
  calendar: (clubId: UUID, date: ISODate) => ["clubs", clubId, "calendar", date] as const,
  bookings: (clubId: UUID) => ["clubs", clubId, "bookings"] as const,
  booking: (clubId: UUID, bookingId: UUID) => ["clubs", clubId, "bookings", bookingId] as const,
  summary: (clubId: UUID, date: ISODate) => ["clubs", clubId, "summary", date] as const,
  availability: (courtId: UUID, date: ISODate, minutes: number) =>
    ["courts", courtId, "availability", date, minutes] as const,
  subscription: (clubId: UUID) => ["clubs", clubId, "subscription"] as const,
  clubPlans: (clubId: UUID) => ["clubs", clubId, "subscription", "plans"] as const,
  subscriptionPaymentChannels: (clubId: UUID) =>
    ["clubs", clubId, "subscription", "payment-channels"] as const,
  playerSearch: (clubId: UUID, q: string) => ["clubs", clubId, "players", q] as const,
  bookingLookup: (clubId: UUID, code: string) => ["clubs", clubId, "bookings", "lookup", code] as const,
  tenantPaymentMethods: (tenantId: UUID) => ["tenants", tenantId, "payment-methods"] as const,
};

/** Availability and money must never look fresher than they are. */
const LIVE = { staleTime: 0, refetchOnWindowFocus: true } as const;

// ── Identity ──────────────────────────────────────────────

export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: async () => {
      try {
        const me = await api<Me>("/me", { schema: meSchema });
        if (isOfflineSyncEnabled()) {
          void offlineManager.cacheAuthenticatedUser(
            me as unknown as Record<string, unknown> & { id: string },
          );
          void touchOfflineSession(me.id);
        }
        return me;
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          const cached = await offlineManager.getCachedAuthenticatedUser<Me>();
          if (cached && !(await isOfflineSessionExpired(cached.id))) {
            return cached;
          }
        }
        throw err;
      }
    },
    retry: (count, error) => !(error instanceof ApiError && error.isUnauthenticated) && count < 2,
    staleTime: 5 * 60_000,
    // "Not signed in" is an answer, not a failure: don't ask again each time another part of the page
    // reads it. Asking again would put the page back into its loading state and reopen it, in a loop.
    retryOnMount: false,
    // Who is signed in doesn't change because someone looked at another tab or reconnected. Asking
    // again is also destructive for visitors: their answer is a 401 with no data, so the refetch
    // resets the query to "loading" and the whole page drops to its loader, losing their input.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function useLogin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { email: string; password: string }) =>
      api<Me>("/auth/login", { method: "POST", body: input, schema: meSchema }),
    onSuccess: (me) => qc.setQueryData(queryKeys.me, me),
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>("/auth/logout", { method: "POST" }),
    onSettled: () => {
      if (isOfflineSyncEnabled()) {
        void offlineManager.handleLogout();
      }
      qc.clear();
    },
  });
}

/** Saves the person's own name and phone; the server hands back the fresh Me. */
export function useUpdateAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: AccountInput) =>
      api<Me>("/account", { method: "PATCH", body: input, schema: meSchema }),
    onSuccess: (me) => qc.setQueryData(queryKeys.me, me),
  });
}

/**
 * The one-time male/female choice (`needs_gender` on Me). The server derives
 * the default avatar from it, so every avatar query refreshes afterwards.
 */
export function useSetGender() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { gender: UserGender }) =>
      api<Me>("/account/gender", { method: "PATCH", body: input, schema: meSchema }),
    onSuccess: (me) => qc.setQueryData(queryKeys.me, me),
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["me"] }),
        qc.invalidateQueries({ queryKey: ["player"] }),
        qc.invalidateQueries({ queryKey: ["players"] }),
        qc.invalidateQueries({ queryKey: ["rankings"] }),
        qc.invalidateQueries({ queryKey: ["matches"] }),
      ]),
  });
}

/** Changing a password needs the current one, so a borrowed session can't take the account. */
export function useChangePassword() {
  return useMutation({
    mutationFn: (input: PasswordChangeInput) =>
      api<void>("/account/password", { method: "POST", body: input }),
  });
}

/** Uploads or replaces the signed-in user's profile photo (owner, staff, organizer, admin, player). */
export function useUploadAccountAvatar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append("avatar", file);
      return api<Me>("/account/avatar", { method: "POST", body: form, schema: meSchema });
    },
    onSuccess: (me) => qc.setQueryData(queryKeys.me, me),
  });
}

/** Removes the signed-in user's profile photo, falling back to initials. */
export function useDeleteAccountAvatar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<Me>("/account/avatar", { method: "DELETE", schema: meSchema }),
    onSuccess: (me) => qc.setQueryData(queryKeys.me, me),
  });
}

// ── Club ──────────────────────────────────────────────────

export function useClub(clubId: UUID | undefined) {
  return useQuery({
    queryKey: queryKeys.club(clubId ?? ""),
    queryFn: () => api<Club>(`/clubs/${clubId}`, { schema: clubSchema }),
    enabled: !!clubId,
  });
}

export function useCourts(clubId: UUID) {
  return useQuery({
    queryKey: queryKeys.courts(clubId),
    queryFn: () => api<Court[]>(`/clubs/${clubId}/courts`, { schema: courtListSchema }),
  });
}

/** The channels a venue accepts at checkout (and for session or entry fees). */
export function useTenantPaymentMethods(tenantId: UUID | undefined, enabled = true) {
  return useQuery({
    queryKey: queryKeys.tenantPaymentMethods(tenantId ?? ""),
    queryFn: () =>
      api<ClubPaymentMethod[]>(`/players/tenants/${tenantId}/payment-methods`, {
        schema: z.array(clubPaymentMethodSchema),
      }),
    enabled: !!tenantId && enabled,
  });
}

export function useSubscription(clubId: UUID, enabled = true) {
  return useQuery({
    queryKey: queryKeys.subscription(clubId),
    queryFn: () => api<ClubSubscription>(`/clubs/${clubId}/subscription`, { schema: subscriptionSchema }),
    enabled,
  });
}

export function useClubPlans(clubId: UUID, enabled = true) {
  return useQuery({
    queryKey: queryKeys.clubPlans(clubId),
    queryFn: () => api<ClubPlan[]>(`/clubs/${clubId}/subscription/plans`, { schema: clubPlansSchema }),
    enabled,
  });
}

export function useSubscriptionPaymentChannels(clubId: UUID, enabled = true) {
  return useQuery({
    queryKey: queryKeys.subscriptionPaymentChannels(clubId),
    queryFn: () =>
      api<SubscriptionPaymentChannel[]>(`/clubs/${clubId}/subscription/payment-methods`, {
        schema: subscriptionPaymentChannelsSchema,
      }),
    enabled,
  });
}

export function useChooseClubPlan(clubId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ChoosePlanInput) =>
      api<ClubSubscription>(`/clubs/${clubId}/subscription/plan`, {
        method: "POST",
        body: input,
        schema: subscriptionSchema,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.subscription(clubId) }),
  });
}

export function useRenewClubSubscription(clubId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: RenewSubscriptionInput) =>
      api<ClubSubscription>(`/clubs/${clubId}/subscription/renew`, {
        method: "POST",
        body: input,
        schema: subscriptionSchema,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.subscription(clubId) }),
  });
}

export function usePaySubscriptionInvoice(clubId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: PaySubscriptionInvoiceInput & { invoiceId: string }) =>
      api<ClubSubscription>(`/clubs/${clubId}/subscription/invoices/${input.invoiceId}/pay`, {
        method: "POST",
        body: { payment_method: input.payment_method, reference: input.reference },
        schema: subscriptionSchema,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.subscription(clubId) }),
  });
}

// ── Calendar and bookings ─────────────────────────────────

export function useCalendar(clubId: UUID, date: ISODate) {
  return useQuery({
    queryKey: queryKeys.calendar(clubId, date),
    queryFn: () =>
      api<CalendarDay>(`/clubs/${clubId}/calendar`, { query: { date }, schema: calendarDaySchema }),
    ...LIVE,
    refetchInterval: 60_000,
  });
}

export function useDailySummary(clubId: UUID, date: ISODate) {
  return useQuery({
    queryKey: queryKeys.summary(clubId, date),
    queryFn: () =>
      api<DailySummary>(`/clubs/${clubId}/reports/daily`, { query: { date }, schema: dailySummarySchema }),
    ...LIVE,
  });
}

export function useBooking(clubId: UUID, bookingId: UUID | null) {
  return useQuery({
    queryKey: queryKeys.booking(clubId, bookingId ?? ""),
    queryFn: () =>
      api<BookingDetail>(`/clubs/${clubId}/bookings/${bookingId}`, { schema: bookingDetailSchema }),
    enabled: !!bookingId,
    ...LIVE,
  });
}

export function useBookingLookup(clubId: UUID, code: string) {
  return useQuery({
    queryKey: queryKeys.bookingLookup(clubId, code),
    queryFn: () =>
      api<BookingDetail>(`/clubs/${clubId}/bookings/lookup`, {
        query: { code },
        schema: bookingDetailSchema,
      }),
    enabled: code.trim().length >= 5,
    retry: false,
    staleTime: 10_000,
  });
}

export function useAvailability(clubId: UUID, courtId: UUID | undefined, date: ISODate, minutes: number) {
  return useQuery({
    queryKey: queryKeys.availability(courtId ?? "", date, minutes),
    queryFn: () =>
      api<AvailabilitySlot[]>(`/clubs/${clubId}/courts/${courtId}/availability`, {
        query: { date, duration_minutes: String(minutes) },
        schema: availabilitySchema,
      }),
    enabled: !!courtId,
    ...LIVE,
  });
}

export function usePlayerSearch(clubId: UUID, q: string) {
  return useQuery({
    queryKey: queryKeys.playerSearch(clubId, q),
    queryFn: async () => {
      if (isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline()) {
        return searchOfflinePlayers(q);
      }
      try {
        return await api<PlayerSearchResult[]>(`/clubs/${clubId}/players`, {
          query: { search: q },
          schema: playerSearchSchema,
        });
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network") {
          return searchOfflinePlayers(q);
        }
        throw err;
      }
    },
    enabled: q.trim().length >= 2,
    staleTime: 30_000,
  });
}

function invalidateClubDay(qc: ReturnType<typeof useQueryClient>, clubId: UUID) {
  return Promise.all([
    qc.invalidateQueries({ queryKey: ["clubs", clubId] }),
    qc.invalidateQueries({ queryKey: ["courts"] }),
  ]);
}

export function useCreateWalkIn(clubId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: WalkInBookingInput) =>
      api<Booking>(`/clubs/${clubId}/bookings/walk-in`, {
        method: "POST",
        body: input,
        schema: bookingSchema,
      }),
    // Refresh even on failure: a conflict means our view of the day is stale.
    onSettled: () => invalidateClubDay(qc, clubId),
  });
}

export function useRecordPayment(clubId: UUID, bookingId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: RecordPaymentInput) =>
      api<PaymentRecord>(`/clubs/${clubId}/bookings/${bookingId}/payments`, {
        method: "POST",
        body: input,
        schema: paymentRecordSchema,
      }),
    onSettled: () => invalidateClubDay(qc, clubId),
  });
}

/** GCash and Maya bookings whose receipt is waiting for staff to check. */
export function useReceiptsToCheck(clubId: UUID | undefined) {
  return useQuery({
    queryKey: ["clubs", clubId, "receipts"],
    queryFn: () => api<Booking[]>(`/clubs/${clubId}/receipts`, { schema: z.array(bookingSchema) }),
    enabled: !!clubId,
    refetchInterval: 30_000,
  });
}

export type ReceiptAction =
  { action: "approve" } | { action: "reject"; reason: string } | { action: "pay-at-court" };

/** Approve a receipt (records the payment), turn it down with a reason, or switch to paying at the court. */
export function useReviewReceipt(clubId: UUID, bookingId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ action, ...body }: ReceiptAction) =>
      api<Booking>(
        `/clubs/${clubId}/bookings/${bookingId}/${action === "pay-at-court" ? "pay-at-court" : `receipt/${action}`}`,
        {
          method: "POST",
          body,
          schema: bookingSchema,
        },
      ),
    onSettled: () =>
      Promise.all([
        invalidateClubDay(qc, clubId),
        qc.invalidateQueries({ queryKey: ["clubs", clubId, "receipts"] }),
      ]),
  });
}

export function useCancelBooking(clubId: UUID, bookingId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { reason: string }) =>
      api<Booking>(`/clubs/${clubId}/bookings/${bookingId}/cancel`, {
        method: "POST",
        body: input,
        schema: bookingSchema,
      }),
    onSettled: () => invalidateClubDay(qc, clubId),
  });
}

// ── Courts, hours, prices, closures (§9.3) ────────────────

export function useCourt(clubId: UUID, courtId: UUID | undefined) {
  return useQuery({
    queryKey: ["clubs", clubId, "courts", courtId ?? ""],
    queryFn: () => api<CourtDetail>(`/clubs/${clubId}/courts/${courtId}`, { schema: courtDetailSchema }),
    enabled: !!courtId,
  });
}

export function useCreateCourt(clubId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CourtInput) =>
      api<CourtDetail>(`/clubs/${clubId}/courts`, { method: "POST", body: input, schema: courtDetailSchema }),
    onSettled: () => invalidateClubDay(qc, clubId),
  });
}

export function useUpdateCourt(clubId: UUID, courtId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CourtInput) =>
      api<CourtDetail>(`/clubs/${clubId}/courts/${courtId}`, {
        method: "PATCH",
        body: input,
        schema: courtDetailSchema,
      }),
    onSettled: () => invalidateClubDay(qc, clubId),
  });
}

export function useSaveCourtHours(clubId: UUID, courtId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (hours: OperatingHours[]) =>
      api<CourtDetail>(`/clubs/${clubId}/courts/${courtId}/hours`, {
        method: "PUT",
        body: { hours },
        schema: courtDetailSchema,
      }),
    onSettled: () => invalidateClubDay(qc, clubId),
  });
}

export function useSavePriceRules(clubId: UUID, courtId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (rules: PriceRuleInput[]) =>
      api<CourtDetail>(`/clubs/${clubId}/courts/${courtId}/price-rules`, {
        method: "PUT",
        body: { rules },
        schema: courtDetailSchema,
      }),
    onSettled: () => invalidateClubDay(qc, clubId),
  });
}

// ── Court photos ──────────────────────────────────────────

export function useAddCourtImages(clubId: UUID, courtId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (files: File[]) => {
      const form = new FormData();
      files.forEach((file) => form.append("images[]", file));
      return api<Court>(`/clubs/${clubId}/courts/${courtId}/images`, {
        method: "POST",
        body: form,
        schema: courtSchema,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clubs", clubId, "courts"] });
    },
  });
}

export function useDeleteCourtImage(clubId: UUID, courtId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (imageId: string) =>
      api<Court>(`/clubs/${clubId}/courts/${courtId}/images/${imageId}`, {
        method: "DELETE",
        schema: courtSchema,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clubs", clubId, "courts"] });
    },
  });
}

export function useReorderCourtImages(clubId: UUID, courtId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (images: CourtImage[]) =>
      api<Court>(`/clubs/${clubId}/courts/${courtId}/images/reorder`, {
        method: "POST",
        body: { image_ids: images.map((image) => Number(image.id)) },
        schema: courtSchema,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clubs", clubId, "courts"] });
    },
  });
}

// ── Payment channels ──────────────────────────────────────

export function usePaymentMethods(clubId: UUID) {
  return useQuery({
    queryKey: ["clubs", clubId, "payment-methods"],
    queryFn: () =>
      api<ClubPaymentMethod[]>(`/clubs/${clubId}/payment-methods`, {
        schema: z.array(clubPaymentMethodSchema),
      }),
  });
}

export function useSavePaymentMethod(clubId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: ClubPaymentMethodInput }) => {
      const form = new FormData();
      form.append("name", input.name);
      form.append("type", input.type);
      if (input.account_name) form.append("account_name", input.account_name);
      if (input.account_number) form.append("account_number", input.account_number);
      if (input.instructions) form.append("instructions", input.instructions);
      if (input.is_active !== undefined) form.append("is_active", input.is_active ? "1" : "0");
      if (input.sort_order !== undefined) form.append("sort_order", String(input.sort_order));
      if (input.qr_image) form.append("qr_image", input.qr_image);

      // PHP only parses multipart bodies on POST, so an update is a POST with
      // Laravel's _method override rather than a real PATCH.
      if (id) form.append("_method", "PATCH");

      return api<ClubPaymentMethod>(`/clubs/${clubId}/payment-methods${id ? `/${id}` : ""}`, {
        method: "POST",
        body: form,
        schema: clubPaymentMethodSchema,
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clubs", clubId, "payment-methods"] });
    },
  });
}

// ── Organizer payment methods ─────────────────────

/** The signed-in organizer's channels for sessions and tournaments they host. */
export function useOrganizerPaymentMethods() {
  return useQuery({
    queryKey: ["organizer", "payment-methods"],
    queryFn: () =>
      api<ClubPaymentMethod[]>("/organizer/payment-methods", {
        schema: z.array(clubPaymentMethodSchema),
      }),
  });
}

export function useSaveOrganizerPaymentMethod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: string; input: ClubPaymentMethodInput }) => {
      const form = new FormData();
      form.append("name", input.name);
      form.append("type", input.type);
      if (input.account_name) form.append("account_name", input.account_name);
      if (input.account_number) form.append("account_number", input.account_number);
      if (input.instructions) form.append("instructions", input.instructions);
      if (input.is_active !== undefined) form.append("is_active", input.is_active ? "1" : "0");
      if (input.sort_order !== undefined) form.append("sort_order", String(input.sort_order));
      if (input.qr_image) form.append("qr_image", input.qr_image);
      if (id) form.append("_method", "PATCH");

      return api<ClubPaymentMethod>(`/organizer/payment-methods${id ? `/${id}` : ""}`, {
        method: "POST",
        body: form,
        schema: clubPaymentMethodSchema,
      });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["organizer", "payment-methods"] }),
  });
}

export function useDeleteOrganizerPaymentMethod() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/organizer/payment-methods/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["organizer", "payment-methods"] }),
  });
}

export function useDeletePaymentMethod(clubId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/clubs/${clubId}/payment-methods/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["clubs", clubId, "payment-methods"] });
    },
  });
}

export function useClosures(clubId: UUID) {
  return useQuery({
    queryKey: ["clubs", clubId, "closures"],
    queryFn: () =>
      api<ScheduleException[]>(`/clubs/${clubId}/court-exceptions`, { schema: closureListSchema }),
  });
}

export function useCreateClosure(clubId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ClosureInput) =>
      api<ScheduleException>(`/clubs/${clubId}/court-exceptions`, {
        method: "POST",
        body: input,
        schema: scheduleExceptionSchema,
      }),
    onSettled: () => invalidateClubDay(qc, clubId),
  });
}

export function useDeleteClosure(clubId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: UUID) => api<void>(`/clubs/${clubId}/court-exceptions/${id}`, { method: "DELETE" }),
    onSettled: () => invalidateClubDay(qc, clubId),
  });
}

// ── Club profile and settings ─────────────────────────────

export function useUpdateClub(clubId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ClubUpdateInput) =>
      api<Club>(`/clubs/${clubId}`, { method: "PATCH", body: input, schema: clubSchema }),
    onSuccess: (club) => qc.setQueryData(queryKeys.club(clubId), club),
    // The club's name also appears in the signed-in user's club list.
    onSettled: () =>
      Promise.all([invalidateClubDay(qc, clubId), qc.invalidateQueries({ queryKey: queryKeys.me })]),
  });
}

// ── Staff ─────────────────────────────────────────────────

export function useStaff(clubId: UUID) {
  return useQuery({
    queryKey: ["clubs", clubId, "staff"],
    queryFn: () => api<StaffMember[]>(`/clubs/${clubId}/staff`, { schema: staffListSchema }),
  });
}

export function useCreateStaff(clubId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: StaffCreateInput) =>
      api<StaffMember>(`/clubs/${clubId}/staff`, { method: "POST", body: input, schema: staffMemberSchema }),
    onSettled: () => invalidateClubDay(qc, clubId),
  });
}

export function useUpdateStaffRole(clubId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ membershipId, staff_role }: { membershipId: UUID; staff_role: StaffRole }) =>
      api<StaffMember>(`/clubs/${clubId}/staff/${membershipId}`, {
        method: "PATCH",
        body: { staff_role },
        schema: staffMemberSchema,
      }),
    onSettled: () => invalidateClubDay(qc, clubId),
  });
}

export function useRemoveStaff(clubId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (membershipId: UUID) =>
      api<void>(`/clubs/${clubId}/staff/${membershipId}`, { method: "DELETE" }),
    onSettled: () => invalidateClubDay(qc, clubId),
  });
}

// ── Payment adjustments ───────────────────────────────────

export function useAdjustPayment(clubId: UUID, bookingId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ paymentId, ...input }: AdjustmentInput & { paymentId: UUID }) =>
      api<PaymentAdjustment>(`/clubs/${clubId}/bookings/${bookingId}/payments/${paymentId}/adjustments`, {
        method: "POST",
        body: input,
        schema: paymentAdjustmentSchema,
      }),
    onSettled: () => invalidateClubDay(qc, clubId),
  });
}
