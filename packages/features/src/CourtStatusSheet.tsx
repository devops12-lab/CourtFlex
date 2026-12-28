import { useState } from "react";
import type { CourtHold, DashboardCourt } from "@courtflex/api";
import { useSetCourtStatus } from "@courtflex/api";
import { Button, cn, Field, Input, Sheet, useToast } from "@courtflex/ui";

export const courtHoldLabel: Record<CourtHold, string> = {
  paused: "Paused",
  maintenance: "Unavailable",
  closed: "Closed",
};

const choices: Array<{ value: CourtHold | "available"; label: string; detail: string }> = [
  { value: "available", label: "Open", detail: "Matches are played here." },
  { value: "paused", label: "Paused", detail: "A short break. No new matches for now." },
  { value: "maintenance", label: "Unavailable", detail: "Wet, damaged or in use by someone else." },
  { value: "closed", label: "Closed", detail: "Done for this session." },
];

/** The stop a host put on a court, whether it has begun or waits for the match to end. */
export const courtHold = (court: Pick<DashboardCourt, "status" | "hold_status">): CourtHold | null =>
  court.hold_status ?? (court.status in courtHoldLabel ? (court.status as CourtHold) : null);

/** The host pauses, closes or opens one court. */
export function CourtStatusSheet({
  sessionId,
  court,
  onClose,
}: {
  sessionId: string;
  court: DashboardCourt;
  onClose: () => void;
}) {
  const update = useSetCourtStatus(sessionId);
  const toast = useToast();
  const current = courtHold(court) ?? "available";
  const [status, setStatus] = useState<CourtHold | "available">(current);
  const [reason, setReason] = useState(court.hold_reason ?? "");

  const save = () =>
    update.mutate(
      { courtId: court.court_id, status, reason: status === "available" ? null : reason.trim() },
      {
        onSuccess: () => {
          toast({
            tone: "success",
            message:
              status === "available"
                ? `${court.court_name} is open.`
                : court.current_match
                  ? `${court.court_name} stops after this match.`
                  : `${court.court_name} gets no more matches until you open it.`,
          });
          onClose();
        },
        onError: (e) => toast({ tone: "error", message: e.message }),
      },
    );

  return (
    <Sheet
      open
      onClose={onClose}
      title={`${court.court_name} · Status`}
      description={
        court.current_match
          ? "The match on this court plays on. The change starts after it."
          : "Matches waiting for this court move to another one."
      }
      footer={
        <div className="flex w-full justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" loading={update.isPending} onClick={save}>
            Save
          </Button>
        </div>
      }
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">Court status</legend>
        {choices.map((choice) => (
          <label
            key={choice.value}
            className={cn(
              "flex cursor-pointer flex-col gap-0.5 rounded-xl border p-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ball",
              status === choice.value ? "border-ball/50 bg-ball/8" : "border-line/12 hover:border-line/25",
            )}
          >
            <input
              type="radio"
              name="court-status"
              className="sr-only"
              checked={status === choice.value}
              onChange={() => setStatus(choice.value)}
            />
            <span className="text-sm font-semibold">{choice.label}</span>
            <span className="text-xs text-line-dim">{choice.detail}</span>
          </label>
        ))}
      </fieldset>
      {status !== "available" && (
        <Field label="Reason (optional)" className="mt-4">
          {(p) => (
            <Input
              {...p}
              value={reason}
              maxLength={160}
              placeholder="Wet floor"
              onChange={(e) => setReason(e.target.value)}
            />
          )}
        </Field>
      )}
    </Sheet>
  );
}
