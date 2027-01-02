import { queryOptions, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./client";
import { forgetPageAddresses } from "./page-addresses";
import {
  connectivityManager,
  isOfflineSessionExpired,
  isOfflineSyncEnabled,
  offlineManager,
  searchOfflinePlayers,
  touchOfflineSession,
  offlineRead,
  localBookingDetail,
  localCalendarDay,
  offlineWalkInSlots,
  recordOfflineCash,
  recordOfflineWalkIn,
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
  Permission,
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
  PersonRef,
  PasswordChangeInput,
  PlayerSearchResult,
  PriceRuleInput,
  RecordPaymentInput,
  RenewSubscriptionInput,
  ScheduleException,
  StaffCreateInput,
  StaffCredentialsInput,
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

const SESSION_HINT = "cf-had-session";

function rememberSession(signedIn: boolean) {
  try {
    if (signedIn) localStorage.setItem(SESSION_HINT, "1");
    else localStorage.removeItem(SESSION_HINT);
  } catch {
    // Private windows can refuse storage; the hint only saves a flash of the wrong page.
  }
}

/**
 * Whether someone was signed in here last time. Only for choosing what to show while
 * `useMe` is loading: it grants nothing, and the server still decides who is signed in.
 */
export function hadSession(): boolean {
  try {
    return localStorage.getItem(SESSION_HINT) === "1";
  } catch {
    return false;
  }
}

export function useMe() {
  return useQuery({
    queryKey: queryKeys.me,
    queryFn: async () => {
      try {
        const me = await api<Me>("/me", { schema: meSchema });
        rememberSession(true);
        if (isOfflineSyncEnabled()) {
          void offlineManager.cacheAuthenticatedUser(
            me as unknown as Record<string, unknown> & { id: string },
          );
          void touchOfflineSession(me.id);
        }
        return me;
      } catch (err) {
        if (err instanceof ApiError && err.isUnauthenticated) rememberSession(false);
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
    mutationFn: (input: { email: string; password: string; mfa_code?: string }) =>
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
      forgetPageAddresses();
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

const twoStepKeySchema = z.object({ secret: z.string(), uri: z.string() });

/** Two-step sign-in for platform admins: get a key, then confirm a code from it. */
export function useTwoStepSetup() {
  return useMutation({
    mutationFn: (input: { current_password: string }) =>
      api<{ secret: string; uri: string }>("/account/two-step/setup", {
        method: "POST",
        body: input,
        schema: twoStepKeySchema,
      }),
  });
}

export function useTwoStepConfirm() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { code: string }) =>
      api<Me>("/account/two-step/confirm", { method: "POST", body: input, schema: meSchema }),
    onSuccess: (me) => qc.setQueryData(queryKeys.me, me),
  });
}

export function useTwoStepDisable() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { current_password: string; code: string }) =>
      api<Me>("/account/two-step/disable", { method: "POST", body: input, schema: meSchema }),
    onSuccess: (me) => qc.setQueryData(queryKeys.me, me),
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
    queryFn: ({ queryKey }) =>
      offlineRead("cached_clubs", queryKey, () => api<Club>(`/clubs/${clubId}`, { schema: clubSchema })),
    enabled: !!clubId,
  });
}

/**
 * The venue screens "Prepare for offline use" downloads ahead of time. The hooks below use
 * the same definitions, so a download lands exactly where the screen reads it offline.
 */
export const venueQueries = {
  courts: (clubId: UUID) =>
    queryOptions({
      queryKey: queryKeys.courts(clubId),
      queryFn: ({ queryKey }) =>
        offlineRead("cached_courts", queryKey, () =>
          api<Court[]>(`/clubs/${clubId}/courts`, { schema: courtListSchema }),
        ),
    }),
  staff: (clubId: UUID) =>
    queryOptions({
      queryKey: ["clubs", clubId, "staff"],
      queryFn: ({ queryKey }) =>
        offlineRead("cached_clubs", queryKey, () =>
          api<StaffMember[]>(`/clubs/${clubId}/staff`, { schema: staffListSchema }),
        ),
    }),
  paymentMethods: (clubId: UUID) =>
    queryOptions({
      queryKey: ["clubs", clubId, "payment-methods"],
      queryFn: ({ queryKey }) =>
        offlineRead("cached_clubs", queryKey, () =>
          api<ClubPaymentMethod[]>(`/clubs/${clubId}/payment-methods`, {
            schema: z.array(clubPaymentMethodSchema),
          }),
        ),
    }),
  closures: (clubId: UUID) =>
    queryOptions({
      queryKey: ["clubs", clubId, "closures"],
      queryFn: ({ queryKey }) =>
        offlineRead("cached_courts", queryKey, () =>
          api<ScheduleException[]>(`/clubs/${clubId}/court-exceptions`, { schema: closureListSchema }),
        ),
    }),
  calendar: (clubId: UUID, date: ISODate) =>
    queryOptions({
      queryKey: queryKeys.calendar(clubId, date),
      queryFn: async ({ queryKey }) =>
        // Walk-ins and cash saved at the desk while offline show until CourtFlex has them.
        localCalendarDay(
          clubId,
          await offlineRead("cached_bookings", queryKey, () =>
            api<CalendarDay>(`/clubs/${clubId}/calendar`, { query: { date }, schema: calendarDaySchema }),
          ),
        ),
    }),
  receipts: (clubId: UUID) =>
    queryOptions({
      queryKey: ["clubs", clubId, "receipts"],
      queryFn: ({ queryKey }) =>
        offlineRead("cached_payments", queryKey, () =>
          api<Booking[]>(`/clubs/${clubId}/receipts`, { schema: z.array(bookingSchema) }),
        ),
    }),
};

/**
 * Downloads a venue's screens for offline use: courts, closures, the calendar for the given
 * days, and the staff list, payment methods and receipts when this person may see them.
 */
export async function prefetchVenueForOffline(
  qc: QueryClient,
  clubId: UUID,
  dates: ISODate[],
  can: (permission: Permission) => boolean,
): Promise<{ failed: number }> {
  const wanted = [
    venueQueries.courts(clubId),
    venueQueries.closures(clubId),
    ...dates.map((date) => venueQueries.calendar(clubId, date)),
    ...(can("manageClubStaff") ? [venueQueries.staff(clubId)] : []),
    ...(can("recordOnsitePayment") || can("updateClub") ? [venueQueries.paymentMethods(clubId)] : []),
    ...(can("viewBookings") ? [venueQueries.receipts(clubId)] : []),
  ];
  const results = await Promise.allSettled(
    wanted.map((options) =>
      qc.fetchQuery({ ...(options as Parameters<QueryClient["fetchQuery"]>[0]), staleTime: 0 }),
    ),
  );
  return { failed: results.filter((r) => r.status === "rejected").length };
}

export function useCourts(clubId: UUID) {
  return useQuery(venueQueries.courts(clubId));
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

/** The venue's plan; `null` when it has none yet. */
export function useSubscription(clubId: UUID, enabled = true) {
  return useQuery({
    queryKey: queryKeys.subscription(clubId),
    queryFn: () =>
      api<ClubSubscription | null>(`/clubs/${clubId}/subscription`, {
        schema: subscriptionSchema.nullable(),
      }),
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
  return useQuery({ ...venueQueries.calendar(clubId, date), ...LIVE, refetchInterval: 60_000 });
}

/** The day's takings. Only the owner and managers may see them (`viewClubReports`). */
export function useDailySummary(clubId: UUID, date: ISODate, enabled = true) {
  return useQuery({
    queryKey: queryKeys.summary(clubId, date),
    queryFn: ({ queryKey }) =>
      offlineRead("cached_payments", queryKey, () =>
        api<DailySummary>(`/clubs/${clubId}/reports/daily`, { query: { date }, schema: dailySummarySchema }),
      ),
    ...LIVE,
    enabled,
  });
}

export function useBooking(clubId: UUID, bookingId: UUID | null) {
  return useQuery({
    queryKey: queryKeys.booking(clubId, bookingId ?? ""),
    queryFn: async ({ queryKey }) => {
      // A walk-in made at the desk while offline lives only on this device until it syncs.
      if (bookingId?.startsWith("tmp_")) {
        const local = await localBookingDetail(clubId, bookingId, null);
        if (local) return local;
      }
      const server = await offlineRead("cached_bookings", queryKey, () =>
        api<BookingDetail>(`/clubs/${clubId}/bookings/${bookingId}`, { schema: bookingDetailSchema }),
      );
      return (await localBookingDetail(clubId, bookingId!, server)) ?? server;
    },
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
  const qc = useQueryClient();
  return useQuery({
    queryKey: queryKeys.availability(courtId ?? "", date, minutes),
    queryFn: async () => {
      // Offline, the desk works the times out from the day's saved calendar; the server
      // checks the court again when the walk-in syncs.
      const fromCalendar = async () => {
        const [day, courts] = await Promise.all([
          qc.fetchQuery(venueQueries.calendar(clubId, date)),
          qc.fetchQuery(venueQueries.courts(clubId)),
        ]);
        const court = courts.find((c) => c.id === courtId);
        if (!court) throw new Error("This court isn't saved on this device. Connect to see its times.");
        return offlineWalkInSlots(clubId, day, court, minutes);
      };
      if (isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline()) return fromCalendar();
      try {
        return await api<AvailabilitySlot[]>(`/clubs/${clubId}/courts/${courtId}/availability`, {
          query: { date, duration_minutes: String(minutes) },
          schema: availabilitySchema,
        });
      } catch (err) {
        if (isOfflineSyncEnabled() && err instanceof ApiError && err.kind === "network")
          return fromCalendar();
        throw err;
      }
    },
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
    // Runs offline too: it saves the walk-in on this device instead of waiting for a connection.
    networkMode: "always",
    mutationFn: async ({ player, ...input }: WalkInBookingInput & { player?: PersonRef | null }) => {
      // Only when the browser is offline: a walk-in has no retry key, so one that may have
      // reached the server is never queued a second time.
      if (isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline()) {
        const courts = await qc.fetchQuery(venueQueries.courts(clubId));
        const court = courts.find((c) => c.id === input.court_id);
        if (!court) throw new Error("This court isn't saved on this device. Connect to book it.");
        const hours = (Date.parse(input.ends_at) - Date.parse(input.starts_at)) / 3_600_000;
        return recordOfflineWalkIn({
          clubId,
          body: input,
          total: (Number(court.base_price) * hours).toFixed(2),
          currency: "PHP",
          player: player ?? null,
        });
      }
      return api<Booking>(`/clubs/${clubId}/bookings/walk-in`, {
        method: "POST",
        body: input,
        schema: bookingSchema,
      });
    },
    // Refresh even on failure: a conflict means our view of the day is stale.
    onSettled: () => invalidateClubDay(qc, clubId),
  });
}

export function useRecordPayment(clubId: UUID, bookingId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    // Runs offline too: cash is saved on this device instead of waiting for a connection.
    networkMode: "always",
    mutationFn: async (input: RecordPaymentInput): Promise<PaymentRecord | null> => {
      const keep = async () => {
        if (input.method !== "cash") {
          throw new Error("Only cash can be recorded offline. GCash, Maya and cards need the internet.");
        }
        // The booking as the desk sees it (its balance includes cash saved here already).
        const booking =
          qc.getQueryData<BookingDetail>(queryKeys.booking(clubId, bookingId)) ??
          (await localBookingDetail(clubId, bookingId, null));
        if (!booking) throw new Error("This booking isn't saved on this device. Connect to take payment.");
        await recordOfflineCash({
          clubId,
          booking,
          amount: input.amount,
          referenceNumber: input.reference_number,
          idempotencyKey: input.idempotency_key ?? `cash_${Date.now().toString(36)}`,
        });
        return null;
      };
      const offline = isOfflineSyncEnabled() && !connectivityManager.isBrowserOnline();
      if (offline || bookingId.startsWith("tmp_")) return keep();
      try {
        return await api<PaymentRecord>(`/clubs/${clubId}/bookings/${bookingId}/payments`, {
          method: "POST",
          body: input,
          schema: paymentRecordSchema,
        });
      } catch (err) {
        // The same key goes with it, so cash that did arrive is never recorded twice.
        if (
          isOfflineSyncEnabled() &&
          err instanceof ApiError &&
          err.kind === "network" &&
          input.method === "cash"
        )
          return keep();
        throw err;
      }
    },
    onSettled: () => invalidateClubDay(qc, clubId),
  });
}

/** GCash and Maya bookings whose receipt is waiting for staff to check. */
export function useReceiptsToCheck(clubId: UUID | undefined) {
  return useQuery({ ...venueQueries.receipts(clubId ?? ""), enabled: !!clubId, refetchInterval: 30_000 });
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
    queryFn: ({ queryKey }) =>
      offlineRead("cached_courts", queryKey, () =>
        api<CourtDetail>(`/clubs/${clubId}/courts/${courtId}`, { schema: courtDetailSchema }),
      ),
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
  return useQuery(venueQueries.paymentMethods(clubId));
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
  return useQuery(venueQueries.closures(clubId));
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
  return useQuery(venueQueries.staff(clubId));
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

export function useUpdateStaffCredentials(clubId: UUID) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ membershipId, email, password }: StaffCredentialsInput & { membershipId: UUID }) =>
      api<StaffMember>(`/clubs/${clubId}/staff/${membershipId}/credentials`, {
        method: "PUT",
        body: {
          ...(email !== undefined && { email }),
          ...(password !== undefined && { password, password_confirmation: password }),
        },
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
