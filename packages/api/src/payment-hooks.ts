import { offlineRead } from "./offline";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "./client";
import type { FeePaymentInput, FeeRefundInput, LedgerKind } from "./open-play-types";
import type { ISODateTime, Money, UUID } from "./types";

/**
 * One key per money form. Sending it again, after a double tap or a lost
 * connection, returns the first result instead of recording the money twice.
 */
export function newPaymentKey(): string {
  // randomUUID only exists on secure pages; a venue may open the app over plain http.
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
}

const money = z.string().regex(/^-?\d+\.\d{2}$/);
const iso = z.iso.datetime({ offset: true });

// ── What the signed-in person paid ────────────────────────

export interface MyPayment {
  id: string;
  kind: LedgerKind;
  description: string;
  paid_to: string;
  amount: Money;
  refunded: Money;
  method: string;
  reference_number: string | null;
  status: "pending" | "paid" | "rejected";
  paid_at: ISODateTime;
  /** Page in the player app the payment was for. */
  link: string | null;
}

const myPaymentsSchema = z
  .object({
    data: z.array(
      z.object({
        id: z.string(),
        kind: z.enum(["court_booking", "session_fee", "membership_dues", "court_fee", "tournament_fee"]),
        description: z.string(),
        paid_to: z.string(),
        amount: money,
        refunded: money,
        method: z.string(),
        reference_number: z.string().nullable(),
        status: z.enum(["pending", "paid", "rejected"]),
        paid_at: iso,
        link: z.string().nullable(),
      }),
    ),
    meta: z.object({
      current_page: z.number().int(),
      last_page: z.number().int(),
      per_page: z.number().int(),
      total: z.number().int(),
      summary: z.object({ count: z.number().int(), total_amount: money }),
    }),
  })
  .transform(({ data, meta }) => ({ entries: data, meta }));

export type MyPaymentsPage = z.infer<typeof myPaymentsSchema>;

export function useMyPayments(filters: { kind?: LedgerKind | ""; page?: number }) {
  return useQuery({
    queryKey: ["payments", "mine", filters],
    queryFn: () =>
      api<MyPaymentsPage>("/me/payments", {
        query: {
          kind: filters.kind || undefined,
          page: filters.page && filters.page > 1 ? String(filters.page) : undefined,
        },
        schema: myPaymentsSchema,
        paged: true,
      }),
    placeholderData: keepPreviousData,
  });
}

// ── Entry fees of one tournament ──────────────────────────

export interface EntryPayment {
  id: UUID;
  name: string;
  withdrawn: boolean;
  fee_due: Money;
  paid: Money;
  refunded: Money;
  balance: Money;
  status: "free" | "unpaid" | "pending" | "partially_paid" | "paid" | "refund_due" | "refunded";
  pending_payment: {
    amount: Money;
    method: string;
    reference: string | null;
    receipt_url: string | null;
    submitted_at: ISODateTime;
  } | null;
  history: Array<{
    id: string;
    type: "payment" | "refund";
    status: string;
    amount: Money;
    method: string;
    note: string | null;
    by: string | null;
    at: ISODateTime;
  }>;
}

export interface TournamentPayments {
  summary: { expected: Money; collected: Money; refunded: Money; pending: Money };
  entries: EntryPayment[];
  can_refund: boolean;
}

const tournamentPaymentsSchema: z.ZodType<TournamentPayments> = z.object({
  summary: z.object({ expected: money, collected: money, refunded: money, pending: money }),
  entries: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      withdrawn: z.boolean(),
      fee_due: money,
      paid: money,
      refunded: money,
      balance: money,
      status: z.enum(["free", "unpaid", "pending", "partially_paid", "paid", "refund_due", "refunded"]),
      pending_payment: z
        .object({
          amount: money,
          method: z.string(),
          reference: z.string().nullable(),
          receipt_url: z.string().nullable(),
          submitted_at: iso,
        })
        .nullable(),
      history: z.array(
        z.object({
          id: z.string(),
          type: z.enum(["payment", "refund"]),
          status: z.string(),
          amount: money,
          method: z.string(),
          note: z.string().nullable(),
          by: z.string().nullable(),
          at: iso,
        }),
      ),
    }),
  ),
  can_refund: z.boolean(),
});

const paymentsKey = (tournamentId: UUID) => ["tournaments", "payments", tournamentId] as const;

export function useTournamentPayments(tournamentId: UUID) {
  return useQuery({
    queryKey: paymentsKey(tournamentId),
    queryFn: ({ queryKey }) =>
      offlineRead("cached_payments", queryKey, () =>
        api<TournamentPayments>(`/tournaments/${tournamentId}/payments`, {
          schema: tournamentPaymentsSchema,
        }),
      ),
  });
}

function useEntryMoney<Input>(tournamentId: UUID, path: "payments" | "refund") {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ entryId, ...body }: Input & { entryId: UUID }) =>
      api<TournamentPayments>(`/tournaments/${tournamentId}/entries/${entryId}/${path}`, {
        method: "POST",
        body,
        schema: tournamentPaymentsSchema,
      }),
    onSuccess: (payments) => {
      qc.setQueryData(paymentsKey(tournamentId), payments);
      void qc.invalidateQueries({ queryKey: ["tournaments", "one"] });
    },
  });
}

export const useRecordEntryFee = (tournamentId: UUID) =>
  useEntryMoney<FeePaymentInput>(tournamentId, "payments");
export const useRefundEntryFee = (tournamentId: UUID) =>
  useEntryMoney<FeeRefundInput>(tournamentId, "refund");
