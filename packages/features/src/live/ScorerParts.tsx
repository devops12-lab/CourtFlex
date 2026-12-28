import { Check, LoaderCircle, WifiOff } from "lucide-react";
import { Button, Sheet } from "@courtflex/ui";

/** Tells the scorer whether the last tap reached the server. */
export function ScorerSyncStatus({
  sending,
  reconnecting,
  online,
  waitingToSend = 0,
}: {
  sending: boolean;
  reconnecting: boolean;
  online: boolean;
  /** Taps saved on this device that haven't reached CourtFlex yet. */
  waitingToSend?: number;
}) {
  const waiting = reconnecting || !online;
  const Icon = waiting ? WifiOff : sending ? LoaderCircle : Check;
  if (waitingToSend > 0) {
    return (
      <span
        role="status"
        className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-line-dim"
      >
        <WifiOff className="size-3.5 text-signal-amber" aria-hidden />
        {online
          ? `Sending ${waitingToSend} saved ${waitingToSend === 1 ? "tap" : "taps"}…`
          : `Saved here · ${waitingToSend} ${waitingToSend === 1 ? "tap" : "taps"} to send`}
      </span>
    );
  }
  return (
    <span
      role="status"
      className="inline-flex min-w-0 items-center gap-1.5 text-xs font-semibold text-line-dim"
    >
      <Icon
        className={
          waiting ? "size-3.5 text-signal-amber" : sending ? "size-3.5 animate-spin" : "size-3.5 text-success"
        }
        aria-hidden
      />
      {waiting ? (sending ? "Last tap not sent yet" : "Offline") : sending ? "Saving" : "Score saved"}
    </span>
  );
}

/** The last check before a result is final, so one stray tap can't end a match. */
export function ConfirmResultSheet({
  open,
  onClose,
  winner,
  score,
  early,
  submitting,
  disabled,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  winner: string;
  score: string;
  /** The match is being ended by hand, before the score decided it. */
  early: boolean;
  submitting: boolean;
  disabled: boolean;
  onConfirm: () => void;
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Submit this result?"
      description="Check the winner and the score. You can't undo rallies after this."
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={onClose}>Go back</Button>
          <Button variant="primary" loading={submitting} disabled={disabled} onClick={onConfirm}>
            Submit result
          </Button>
        </div>
      }
    >
      <p className="text-lg">
        <strong>{winner}</strong> won{score ? `, ${score}` : ""}.
      </p>
      {early && (
        <p className="mt-2 text-sm text-line-dim">
          You are ending this match early and picking the winner by hand.
        </p>
      )}
    </Sheet>
  );
}
