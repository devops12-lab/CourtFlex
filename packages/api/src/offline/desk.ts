import type {
  AvailabilitySlot,
  Booking,
  BookingDetail,
  CalendarBlock,
  CalendarDay,
  Court,
  PaymentRecord,
  PersonRef,
  WalkInBookingInput,
} from "../types";
import { getOfflineDb } from "./database";
import { isOfflineFeatureEnabled, isOfflineSyncEnabled, type SyncOperation } from "./database-schema";
import { offlineManager } from "./offline-manager";
import { enqueueSyncOperation } from "./sync-queue";

/**
 * Front desk work without internet: walk-ins and cash.
 *
 * - A walk-in made offline is saved here as "waiting for confirmation". When it syncs, the
 *   server books it through the normal walk-in endpoint, which checks the court is still
 *   free. If the time was taken meanwhile, it's kept for review, not booked.
 * - Cash received is saved here with a unique key, so it's recorded once however often it's
 *   sent. GCash, Maya and cards need the internet.
 * - The day's calendar and the booking show both at once, marked as not confirmed yet.
 */

const UNSENT: SyncOperation["status"][] = ["pending", "processing"];

interface WalkInStep {
  club_id: string;
  kind: "walk_in";
  body: WalkInBookingInput;
  temp_booking_id: string;
  /** Kept for the screen; the server reads `body` only. */
  display: {
    total: string;
    currency: string;
    player: PersonRef | null;
    created_by: PersonRef;
    created_at: string;
  };
}

interface CashStep {
  club_id: string;
  kind: "cash_payment";
  booking_id: string;
  body: { amount: string; reference_number?: string; idempotency_key: string };
  display: { received_by: PersonRef; received_at: string };
}

type DeskStep = WalkInStep | CashStep;

/** Desk work for this venue saved here and not yet accepted, oldest first. */
export async function unsentDeskSteps(clubId: string): Promise<Array<{ op: SyncOperation; step: DeskStep }>> {
  const rows = await getOfflineDb()
    .sync_queue.filter(
      (op) =>
        op.entityType === "desk" && String(op.payload.club_id ?? "") === clubId && UNSENT.includes(op.status),
    )
    .toArray();
  rows.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return rows.map((op) => ({ op, step: op.payload as unknown as DeskStep }));
}

async function signedIn(): Promise<PersonRef> {
  const me = await offlineManager.getCachedAuthenticatedUser<{ id: string; name?: string }>();
  if (!me?.id)
    throw new Error("Sign in again to work offline. What you saved earlier is still on this device.");
  return { id: me.id, name: me.name ?? "You" };
}

const money = (n: number) => n.toFixed(2);
const tempId = (prefix: string) =>
  `${prefix}${typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID().slice(0, 12) : Date.now().toString(36)}`;

function localBooking(step: WalkInStep, cash: CashStep[]): BookingDetail {
  const paid = cash.reduce((sum, c) => sum + Number(c.body.amount), 0);
  const total = Number(step.display.total);
  return {
    id: step.temp_booking_id,
    club_id: step.club_id,
    court_id: step.body.court_id,
    reservation_id: step.temp_booking_id,
    booking_code: "Not issued yet",
    source: "staff_walk_in",
    starts_at: step.body.starts_at,
    ends_at: step.body.ends_at,
    status: "pending",
    payment_status: paid <= 0 ? "unpaid" : paid >= total ? "paid" : "partially_paid",
    subtotal: money(total),
    discount: "0.00",
    total: money(total),
    amount_paid: money(paid),
    balance_due: money(Math.max(0, total - paid)),
    currency: step.display.currency,
    player: step.display.player,
    guest_name: step.body.guest_name ?? null,
    guest_phone: step.body.guest_phone ?? null,
    guest_email: null,
    notes: step.body.notes ?? null,
    created_by: step.display.created_by,
    created_at: step.display.created_at,
    payment_method: null,
    hold_expires_at: null,
    receipt: null,
    payments: [],
    adjustments: [],
    status_history: [],
    offline_pending: true,
  } as BookingDetail;
}

function withCash<T extends Booking>(booking: T, cash: CashStep[]): T {
  if (cash.length === 0) return booking;
  const added = cash.reduce((sum, c) => sum + Number(c.body.amount), 0);
  const paid = Number(booking.amount_paid) + added;
  const total = Number(booking.total);
  const payments: PaymentRecord[] = cash.map((c) => ({
    id: `local_${c.body.idempotency_key}`,
    booking_id: booking.id,
    amount: money(Number(c.body.amount)),
    currency: booking.currency,
    method: "cash",
    status: "paid",
    reference_number: c.body.reference_number ?? null,
    received_by: c.display.received_by,
    received_at: c.display.received_at,
  }));
  return {
    ...booking,
    amount_paid: money(paid),
    balance_due: money(Math.max(0, total - paid)),
    payment_status: paid >= total ? "paid" : "partially_paid",
    offline_cash: added,
    ...("payments" in booking
      ? { payments: [...(booking as unknown as BookingDetail).payments, ...payments] }
      : {}),
  };
}

const cashFor = (steps: DeskStep[], bookingId: string) =>
  steps.filter((s): s is CashStep => s.kind === "cash_payment" && s.booking_id === bookingId);

/** The day's calendar with the walk-ins and cash saved here added. */
export async function localCalendarDay(clubId: string, day: CalendarDay): Promise<CalendarDay> {
  if (!isOfflineSyncEnabled()) return day;
  const steps = (await unsentDeskSteps(clubId)).map((s) => s.step);
  if (steps.length === 0) return day;
  const opens = Date.parse(day.opens_at);
  const closes = Date.parse(day.closes_at);
  const blocks: CalendarBlock[] = day.blocks.map((b) =>
    b.booking ? { ...b, booking: withCash(b.booking, cashFor(steps, b.booking.id)) } : b,
  );
  for (const step of steps) {
    if (step.kind !== "walk_in") continue;
    const at = Date.parse(step.body.starts_at);
    if (at < opens || at >= closes) continue;
    const booking = localBooking(step, cashFor(steps, step.temp_booking_id));
    blocks.push({
      reservation_id: step.temp_booking_id,
      court_id: step.body.court_id,
      reservation_type: "booking",
      starts_at: step.body.starts_at,
      ends_at: step.body.ends_at,
      status: "held",
      label: step.display.player?.name ?? step.body.guest_name ?? "Walk-in",
      booking,
    });
  }
  return { ...day, blocks };
}

/** A booking with the cash saved here, or a walk-in made here. */
export async function localBookingDetail(
  clubId: string,
  bookingId: string,
  server: BookingDetail | null,
): Promise<BookingDetail | null> {
  if (!isOfflineSyncEnabled()) return server;
  const steps = (await unsentDeskSteps(clubId)).map((s) => s.step);
  const walkIn = steps.find((s): s is WalkInStep => s.kind === "walk_in" && s.temp_booking_id === bookingId);
  if (walkIn) return localBooking(walkIn, cashFor(steps, bookingId));
  return server ? withCash(server, cashFor(steps, bookingId)) : null;
}

/**
 * Court times for a walk-in, worked out from the day's saved calendar: every slot of the
 * chosen length from opening, free when no booking, event, closure or walk-in saved here
 * overlaps it. The price is the court's hourly rate, as the server charges walk-ins.
 */
export async function offlineWalkInSlots(
  clubId: string,
  day: CalendarDay,
  court: Pick<Court, "id" | "base_price">,
  minutes: number,
): Promise<AvailabilitySlot[]> {
  const local = await localCalendarDay(clubId, day);
  const busy = [
    ...local.blocks.filter((b) => b.court_id === court.id && b.booking?.status !== "cancelled"),
    ...local.closures.filter((c) => c.court_id === court.id),
  ].map((b) => [Date.parse(b.starts_at), Date.parse(b.ends_at)] as const);
  const step = minutes * 60_000;
  const price = money((Number(court.base_price) * minutes) / 60);
  const slots: AvailabilitySlot[] = [];
  for (let at = Date.parse(day.opens_at); at + step <= Date.parse(day.closes_at); at += step) {
    const end = at + step;
    slots.push({
      starts_at: new Date(at).toISOString(),
      ends_at: new Date(end).toISOString(),
      available: !busy.some(([s, e]) => s < end && e > at),
      price,
      currency: "PHP",
    });
  }
  return slots;
}

/** Saves a walk-in here and queues it; the server books it when it syncs. */
export async function recordOfflineWalkIn(input: {
  clubId: string;
  body: WalkInBookingInput;
  total: string;
  currency: string;
  player: PersonRef | null;
}): Promise<Booking> {
  if (!isOfflineFeatureEnabled("desk"))
    throw new Error("Walk-ins need the internet right now. Connect to book.");
  const me = await signedIn();
  const id = tempId("tmp_bk_");
  const step: WalkInStep = {
    club_id: input.clubId,
    kind: "walk_in",
    body: input.body,
    temp_booking_id: id,
    display: {
      total: input.total,
      currency: input.currency,
      player: input.player,
      created_by: me,
      created_at: new Date().toISOString(),
    },
  };
  await enqueueSyncOperation({
    entityType: "desk",
    entityId: id,
    clientTempId: id,
    operation: "UPDATE",
    userId: me.id,
    payload: step as unknown as Record<string, unknown>,
  });
  await offlineManager.afterQueued();
  return localBooking(step, []);
}

/** A unique key for one cash payment; the same key is never recorded twice. */
export const newCashKey = () => tempId("cash_");

/**
 * Saves cash received here and queues it after the booking's earlier desk steps (its
 * offline walk-in, or earlier cash), so it reaches the server in order.
 */
export async function recordOfflineCash(input: {
  clubId: string;
  booking: Pick<Booking, "id" | "balance_due">;
  amount: string;
  referenceNumber?: string;
  idempotencyKey: string;
}): Promise<void> {
  if (!isOfflineFeatureEnabled("desk"))
    throw new Error("Payments need the internet right now. Connect to record it.");
  const amount = Number(input.amount);
  if (!(amount > 0)) throw new Error("Enter the amount you collected.");
  if (amount > Number(input.booking.balance_due) + 0.001)
    throw new Error(`Only ${input.booking.balance_due} is owed.`);
  const me = await signedIn();
  const earlier = (await unsentDeskSteps(input.clubId)).filter(
    ({ step }) =>
      (step.kind === "walk_in" && step.temp_booking_id === input.booking.id) ||
      (step.kind === "cash_payment" && step.booking_id === input.booking.id),
  );
  const step: CashStep = {
    club_id: input.clubId,
    kind: "cash_payment",
    booking_id: input.booking.id,
    body: {
      amount: money(amount),
      reference_number: input.referenceNumber || undefined,
      idempotency_key: input.idempotencyKey,
    },
    display: { received_by: me, received_at: new Date().toISOString() },
  };
  await enqueueSyncOperation({
    entityType: "desk",
    entityId: input.booking.id,
    dependsOnOperationId: earlier.at(-1)?.op.id,
    operation: "UPDATE",
    userId: me.id,
    idempotencyKey: input.idempotencyKey,
    payload: step as unknown as Record<string, unknown>,
  });
  await offlineManager.afterQueued();
}
