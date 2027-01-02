import type { SessionDetail, SessionLifecycleAction } from "@courtflex/api";
import { useSessionLifecycle } from "@courtflex/api";
import { Button, useOnline, useToast } from "@courtflex/ui";

/** Players can be checked in from here on. An older server doesn't say, and then it decides. */
export const canCheckIn = (session: Pick<SessionDetail, "status" | "lifecycle_stage">) =>
  session.lifecycle_stage !== "published" && session.lifecycle_stage !== "registration_open";

type LifecycleStep = Exclude<SessionLifecycleAction, "open_registration">;

const lifecycleSteps: Record<LifecycleStep, { label: string; done: string }> = {
  publish: { label: "Publish", done: "Session published. Players can see it now." },
  open_check_in: {
    label: "Open check-in",
    done: "Check-in is open. Players were told to see you when they arrive.",
  },
  mark_ready: { label: "Mark ready", done: "Session marked ready. Start it when everyone's on court." },
};

/** Moves a session to its next stage before play starts. */
export function LifecycleButton({
  session,
  action,
  variant,
  onDone,
}: {
  session: SessionDetail;
  action: LifecycleStep;
  variant: "primary" | "secondary";
  onDone?: () => void;
}) {
  const lifecycle = useSessionLifecycle(session.id);
  const toast = useToast();
  const online = useOnline();
  const step = lifecycleSteps[action];
  return (
    <Button
      variant={variant}
      loading={lifecycle.isPending}
      disabled={!online}
      onClick={() =>
        lifecycle.mutate(action, {
          onSuccess: () => {
            toast({ tone: "success", message: step.done });
            onDone?.();
          },
          onError: (e) => toast({ tone: "error", message: e.message }),
        })
      }
    >
      {step.label}
    </Button>
  );
}
