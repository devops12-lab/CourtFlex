import { type ReactNode, useState } from "react";
import { Hourglass, OctagonX } from "lucide-react";
import type { CourtRequest, OpenPlaySession, TournamentDetail } from "@courtflex/api";
import { ApiError, formatDateShort, formatTime, useDecideTournamentCourts } from "@courtflex/api";
import { Button, cn, Field, Sheet, Textarea, useOnline, useToast } from "@courtflex/ui";

/** An event whose courts the venue hasn't approved, for its host and for players. */
export function CourtRequestNote({
  request,
  venueName,
  isHost,
  noun,
  className,
}: {
  request: CourtRequest | null | undefined;
  venueName: string;
  isHost: boolean;
  noun: "session" | "tournament";
  className?: string;
}) {
  if (!request || request.status === "approved") return null;
  const waiting = request.status === "pending";
  const Icon = waiting ? Hourglass : OctagonX;

  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-3 rounded-2xl border p-3.5 text-sm",
        waiting ? "border-signal-amber/60 bg-signal-amber/10" : "border-signal-red/45 bg-signal-red/8",
        className,
      )}
    >
      <Icon
        className={cn("mt-0.5 size-4 shrink-0", waiting ? "text-signal-amber" : "text-signal-red")}
        aria-hidden
      />
      <div className="min-w-0">
        <p className="font-semibold">
          {waiting
            ? "Waiting for the venue"
            : isHost
              ? `${venueName} turned down the courts`
              : "Courts not confirmed"}
        </p>
        <p className="mt-0.5 leading-relaxed text-line-dim">
          {waiting
            ? isHost
              ? `${venueName} has to approve the courts before players can register. Until then the courts stay open to other bookings. Booking them yourself skips the wait.`
              : `Registration opens once ${venueName} approves the courts.`
            : isHost
              ? `Edit this ${noun} to choose another time or place.`
              : "The host is choosing another time or place."}
        </p>
        {isHost && request.reason && <p className="mt-1">“{request.reason}”</p>}
      </div>
    </div>
  );
}

/** A session waiting for a yes, or told no: what that means, and what the host can do next. */
export function SessionRequestNote({
  session: s,
  action,
  className,
}: {
  session: OpenPlaySession;
  /** Shown to the host of a declined session, to choose again. */
  action?: ReactNode;
  className?: string;
}) {
  const waiting = s.status === "pending_approval";
  if (!waiting && s.status !== "rejected") return null;
  const isHost = s.can_edit ?? s.can_manage;
  const byOwner = s.organizer.type === "venue";
  const reason = s.court_request?.reason ?? s.status_reason;
  const Icon = waiting ? Hourglass : OctagonX;

  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-3 rounded-2xl border p-4 text-sm",
        waiting ? "border-signal-amber/60 bg-signal-amber/10" : "border-signal-red/45 bg-signal-red/8",
        className,
      )}
    >
      <Icon
        className={cn("mt-0.5 size-4 shrink-0", waiting ? "text-signal-amber" : "text-signal-red")}
        aria-hidden
      />
      <div className="min-w-0">
        <p className="font-semibold">
          {waiting
            ? byOwner
              ? "Waiting for the owner"
              : "Waiting for the venue"
            : byOwner
              ? "The owner turned this down"
              : `${s.venue.name} turned this down`}
        </p>
        <p className="mt-0.5 leading-relaxed text-line-dim">
          {!waiting
            ? isHost
              ? "Choose another time or court to send it again."
              : "The host can choose another time or court."
            : s.can_approve
              ? "Players can join once you approve it."
              : isHost
                ? `Players can join once ${byOwner ? "the owner" : s.venue.name} approves it. You're told when they answer.${
                    s.court_request ? " Until then the courts stay open to other bookings." : ""
                  }`
                : "Sign-ups open once it's approved."}
        </p>
        {!waiting && reason && <p className="mt-1 break-words">“{reason}”</p>}
        {!waiting && isHost && action && <div className="mt-3">{action}</div>}
      </div>
    </div>
  );
}

/** The venue's answer to a tournament that asked for its courts. */
export function DecideTournamentCourts({
  tournament: t,
  timeZone,
}: {
  tournament: TournamentDetail;
  timeZone: string;
}) {
  const decide = useDecideTournamentCourts(t.id);
  const online = useOnline();
  const toast = useToast();
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  if (!t.can_decide_courts) return null;

  const close = () => {
    decide.reset();
    setDeclining(false);
    setReason("");
  };

  return (
    <section
      aria-labelledby="court-request-h"
      className="rounded-2xl border border-signal-amber/60 bg-signal-amber/10 p-4"
    >
      <h2 id="court-request-h" className="text-base font-bold">
        {t.host.name} asks for your courts
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-line-dim">
        <strong className="text-line">
          {t.courts.map((c) => c.name).join(", ")}, {formatDateShort(t.starts_at, timeZone)},{" "}
          {formatTime(t.starts_at, timeZone)}
          {t.ends_at ? ` to ${formatTime(t.ends_at, timeZone)}` : ""}.
        </strong>{" "}
        Approving holds them for this tournament and opens its registration. No booking or payment is made in
        CourtFlex, so agree on any court fee with the host.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          variant="primary"
          disabled={!online}
          loading={decide.isPending && !declining}
          onClick={() =>
            decide.mutate(
              { decision: "approve" },
              {
                onSuccess: () =>
                  toast({ tone: "success", message: `Approved. ${t.name} can take entries now.` }),
                onError: (e) => toast({ tone: "error", message: e.message }),
              },
            )
          }
        >
          Approve courts
        </Button>
        <Button variant="danger" disabled={!online} onClick={() => setDeclining(true)}>
          Turn down
        </Button>
      </div>

      <Sheet
        open={declining}
        onClose={close}
        title="Turn down this request?"
        description={t.name}
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={close}>Go back</Button>
            <Button
              variant="danger"
              loading={decide.isPending}
              disabled={!reason.trim()}
              onClick={() =>
                decide.mutate(
                  { decision: "decline", reason: reason.trim() },
                  {
                    onSuccess: () => {
                      close();
                      toast({ tone: "success", message: "Request turned down. The host was told." });
                    },
                  },
                )
              }
            >
              Turn down
            </Button>
          </div>
        }
      >
        <Field
          label="Reason"
          hint="The host sees it, so they can choose another time."
          error={
            decide.error instanceof ApiError
              ? (decide.error.field("reason") ?? decide.error.message)
              : undefined
          }
        >
          {(p) => (
            <Textarea
              {...p}
              rows={3}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          )}
        </Field>
      </Sheet>
    </section>
  );
}
