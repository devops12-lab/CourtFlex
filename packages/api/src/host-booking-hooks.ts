import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "./client";
import type { ISODateTime, UUID } from "./types";

/** A court the organizer booked, and whether they can host on it. */
export interface HostCourtBooking {
  id: UUID;
  booking_code: string;
  venue: { id: UUID; name: string };
  court: { id: UUID; name: string };
  starts_at: ISODateTime;
  ends_at: ISODateTime;
  timezone: string;
  usable: boolean;
  /** Why it can't be used yet, in words for the organizer. */
  problem: string | null;
  /** Events already played on this booking. */
  events: Array<{
    type: "open_play" | "tournament";
    id: UUID;
    name: string;
    starts_at: ISODateTime;
    ends_at: ISODateTime;
  }>;
}

const iso = z.iso.datetime({ offset: true });
const ref = z.object({ id: z.string(), name: z.string() });

export const hostCourtBookingSchema: z.ZodType<HostCourtBooking> = z.object({
  id: z.string(),
  booking_code: z.string(),
  venue: ref,
  court: ref,
  starts_at: iso,
  ends_at: iso,
  timezone: z.string(),
  usable: z.boolean(),
  problem: z.string().nullable(),
  events: z.array(
    z.object({
      type: z.enum(["open_play", "tournament"]),
      id: z.string(),
      name: z.string(),
      starts_at: iso,
      ends_at: iso,
    }),
  ),
});

/** The organizer's upcoming court bookings. Clubs and organizers can only host on these. */
export function useHostCourtBookings(enabled = true) {
  return useQuery({
    queryKey: ["bookings", "hosting"],
    queryFn: () =>
      api<HostCourtBooking[]>("/organizer/court-bookings", { schema: z.array(hostCourtBookingSchema) }),
    enabled,
    // They may have just come back from booking a court.
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
}

/** Whether usable bookings, back to back if need be, hold the court for the whole time. */
export function bookingsCoverCourt(
  bookings: HostCourtBooking[],
  courtId: UUID,
  startsAt: ISODateTime,
  endsAt: ISODateTime,
): boolean {
  let covered = Date.parse(startsAt);
  const until = Date.parse(endsAt);
  const mine = bookings
    .filter((b) => b.usable && b.court.id === courtId)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
  for (const booking of mine) {
    if (Date.parse(booking.starts_at) > covered) break;
    covered = Math.max(covered, Date.parse(booking.ends_at));
  }
  return covered >= until;
}
