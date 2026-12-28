import type { ReactNode } from "react";
import { Button } from "./Button";
import { Sheet } from "./Sheet";

/** One last question before something that is hard or impossible to take back. */
export function ConfirmSheet({
  open,
  onClose,
  title,
  body,
  confirmLabel,
  keepLabel = "Go back",
  danger = true,
  pending = false,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  body: ReactNode;
  /** Says what will happen, such as "Cancel match". Never just "Yes". */
  confirmLabel: string;
  keepLabel?: string;
  danger?: boolean;
  pending?: boolean;
  onConfirm: () => void;
}) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={onClose} disabled={pending}>
            {keepLabel}
          </Button>
          <Button variant={danger ? "danger" : "primary"} loading={pending} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="leading-relaxed text-line-dim">{body}</div>
    </Sheet>
  );
}
