import { useState } from "react";
import type { MyGuest, MyRegistration, SessionDetail } from "@courtflex/api";
import { ApiError, formatDateShort, formatTime, useRegistrationStep } from "@courtflex/api";
import { Button, ConfirmSheet, useOnline, useToast } from "@courtflex/ui";
import { AddGuestSheet, pesos } from "@courtflex/features";
import { FeePaymentSheet } from "./FeePaymentSheet";

const TZ = "Asia/Manila";
const until = (iso: string) => `${formatDateShort(iso, TZ)}, ${formatTime(iso, TZ)}`;

type Spot = Pick<
  MyRegistration,
  "id" | "status" | "fee_due" | "fee_status" | "fee_paid" | "payment_due_at" | "payment_rejection_reason"
>;

const stillOwed = (spot: Spot) => Number(spot.fee_due) - Number(spot.fee_paid ?? 0);

/** A spot that came free and is held for the player, or for a guest they brought. */
export function SpotOffer({
  session,
  spot,
  guestName,
}: {
  session: SessionDetail;
  spot: Pick<MyRegistration, "id" | "offer_expires_at" | "fee_due">;
  guestName?: string;
}) {
  const step = useRegistrationStep(session.id);
  const toast = useToast();
  const online = useOnline();
  const answer = (choice: "accept" | "give-up", message: string) =>
    step.mutate(
      { participantId: spot.id, step: choice },
      { onSuccess: () => toast({ tone: "success", message }) },
    );

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-signal-amber/40 bg-signal-amber/8 p-4">
      <div>
        <p className="font-bold">
          {guestName ? `A spot opened up for ${guestName}` : "A spot opened up for you"}
        </p>
        <p className="mt-1 text-sm leading-relaxed text-line-dim">
          {spot.offer_expires_at ? `It's held until ${until(spot.offer_expires_at)}. ` : ""}
          Then it goes to the next player.
          {Number(spot.fee_due) > 0 ? ` The fee is ${pesos(spot.fee_due)}.` : ""}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          loading={step.isPending && step.variables?.step === "accept"}
          disabled={!online || step.isPending}
          onClick={() => answer("accept", guestName ? `${guestName} has a spot.` : "You're in.")}
        >
          Take the spot
        </Button>
        <Button
          variant="ghost"
          disabled={!online || step.isPending}
          onClick={() => answer("give-up", "Thanks for telling us. The spot goes to the next player.")}
        >
          No thanks
        </Button>
      </div>
      {step.error && (
        <p role="alert" className="text-sm text-signal-red">
          {step.error.message}
        </p>
      )}
    </div>
  );
}

/** Send a receipt for a spot that isn't paid yet, or a new one after the host turned the last one down. */
export function PayForSpot({
  session,
  spot,
  guestName,
}: {
  session: SessionDetail;
  spot: Spot;
  guestName?: string;
}) {
  const step = useRegistrationStep(session.id);
  const toast = useToast();
  const online = useOnline();
  const [open, setOpen] = useState(false);
  const canSend = session.payment_channels.some((c) => c.type !== "cash");

  if (spot.fee_status !== "unpaid" || spot.status === "waitlisted" || spot.status === "requested")
    return null;

  return (
    <div className="flex flex-col gap-2.5">
      {spot.payment_rejection_reason !== undefined && spot.payment_rejection_reason !== null ? (
        <p className="rounded-2xl border border-signal-red/30 bg-signal-red/6 p-3 text-sm leading-relaxed">
          The host didn't accept your last payment: {spot.payment_rejection_reason}
        </p>
      ) : null}
      {spot.payment_due_at && (
        <p className="text-sm font-semibold text-signal-amber">
          Pay by {until(spot.payment_due_at)} or the spot goes to the next player.
        </p>
      )}
      {canSend && (
        <Button variant="primary" className="w-full" disabled={!online} onClick={() => setOpen(true)}>
          Pay {pesos(stillOwed(spot))}
          {guestName ? ` for ${guestName}` : ""}
        </Button>
      )}
      <FeePaymentSheet
        open={open}
        onClose={() => {
          step.reset();
          setOpen(false);
        }}
        title={guestName ? `Pay for ${guestName}` : "Pay your session fee"}
        description={`${session.title} · ${session.venue.name}`}
        channels={session.payment_channels}
        amount={stillOwed(spot).toFixed(2)}
        pending={step.isPending}
        error={step.error}
        submitLabel="Send payment"
        registered
        onSubmit={({ receipt_text: _read, ...values }) =>
          step.mutate(
            { participantId: spot.id, step: "receipt", ...values },
            {
              onSuccess: () => {
                setOpen(false);
                toast({ tone: "success", message: "Payment sent. The host checks your receipt next." });
              },
            },
          )
        }
      />
    </div>
  );
}

const guestLine = (guest: MyGuest) => {
  if (guest.status === "requested") return "Waiting for the host's approval";
  if (guest.status === "waitlisted") return `Number ${guest.waitlist_position ?? "—"} on the waitlist`;
  if (guest.status === "checked_in") return "Checked in";
  if (guest.fee_status === "pending") return "Payment sent. The host is checking it.";
  if (guest.fee_status === "unpaid") return `Has a spot. ${pesos(guest.fee_due)} to pay`;
  return "Has a spot";
};

/** The guests a player brought, and adding one while the host allows it. */
export function MyGuests({ session, canAdd }: { session: SessionDetail; canAdd: boolean }) {
  const step = useRegistrationStep(session.id);
  const toast = useToast();
  const online = useOnline();
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<MyGuest | null>(null);
  const guests = session.my_guests ?? [];
  const allowed = session.join_rules?.guests_per_player ?? 0;
  const mayAdd = canAdd && guests.length < allowed;

  if (guests.length === 0 && !mayAdd) return null;

  return (
    <section aria-labelledby="my-guests" className="flex flex-col gap-3 border-t border-line/10 pt-4">
      <h3 id="my-guests" className="text-sm font-bold">
        Your guests
      </h3>
      {guests.map((guest) => (
        <div
          key={guest.id}
          className="flex flex-col gap-3 rounded-2xl border border-line/10 bg-court-deep/25 p-3"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold break-words">{guest.name}</p>
              <p className="text-sm text-line-dim">{guestLine(guest)}</p>
            </div>
            {guest.status !== "checked_in" && guest.status !== "completed" && (
              <Button size="sm" variant="ghost" disabled={!online} onClick={() => setRemoving(guest)}>
                Remove
              </Button>
            )}
          </div>
          {guest.offer_expires_at ? (
            <SpotOffer session={session} spot={guest} guestName={guest.name} />
          ) : (
            <PayForSpot session={session} spot={guest} guestName={guest.name} />
          )}
        </div>
      ))}
      {mayAdd && (
        <Button className="w-full" disabled={!online} onClick={() => setAdding(true)}>
          Bring a guest
        </Button>
      )}
      <AddGuestSheet
        session={session}
        open={adding}
        onClose={() => setAdding(false)}
        description={`Someone without a CourtFlex account. They take a spot of their own${Number(session.fee) > 0 ? ` and you pay their ${pesos(session.fee)} fee` : ""}.`}
      />
      {removing && (
        <ConfirmSheet
          open
          onClose={() => setRemoving(null)}
          title={`Remove ${removing.name}?`}
          body={
            step.error instanceof ApiError
              ? step.error.message
              : "Their spot goes to the next player waiting. Ask the host about money you already sent."
          }
          confirmLabel="Remove guest"
          pending={step.isPending}
          onConfirm={() =>
            step.mutate(
              { participantId: removing.id, step: "give-up" },
              {
                onSuccess: () => {
                  toast({ tone: "success", message: `${removing.name} is off the list.` });
                  setRemoving(null);
                },
              },
            )
          }
        />
      )}
    </section>
  );
}
