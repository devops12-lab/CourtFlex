import { useState } from "react";
import { CircleAlert, CircleCheck, Info } from "lucide-react";
import { useCompletionChecks, useSessionControl } from "@courtflex/api";
import { Button, cn, ErrorState, Sheet, Skeleton, useOnline, useToast } from "@courtflex/ui";

/** What is settled and what isn't, before a session ends and its report is made. */
export function EndSessionSheet({
  sessionId,
  open,
  onClose,
}: {
  sessionId: string;
  open: boolean;
  onClose: () => void;
}) {
  const checks = useCompletionChecks(sessionId, open);
  const control = useSessionControl(sessionId);
  const online = useOnline();
  const toast = useToast();
  const [skip, setSkip] = useState(false);
  const stops = (checks.data ?? []).filter((check) => check.blocks);
  const mustSettle = stops.some((check) => !check.can_skip);
  const canSkip = stops.length > 0 && !mustSettle;

  const end = () =>
    control.mutate(
      { action: "complete", skip_playoffs: canSkip && skip },
      {
        onSuccess: () => {
          toast({ tone: "success", message: "Session ended. The final report is ready." });
          onClose();
        },
        // Something changed since the list was read, so show it as it is now.
        onError: () => void checks.refetch(),
      },
    );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={mustSettle ? "This session can't end yet" : "End this session?"}
      description="Players can no longer join or be called, the standings become final, and everyone can read the report."
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Keep playing</Button>
          <Button
            variant="danger"
            loading={control.isPending}
            disabled={!online || !checks.data || mustSettle || (canSkip && !skip)}
            onClick={end}
          >
            End session
          </Button>
        </div>
      }
    >
      {checks.isPending ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : checks.error && !checks.data ? (
        <ErrorState message={checks.error.message} onRetry={() => void checks.refetch()} />
      ) : (
        <ul className="flex flex-col gap-2">
          {checks.data?.map((check) => {
            const Icon = check.blocks ? CircleAlert : check.ok ? CircleCheck : Info;
            return (
              <li
                key={check.key}
                className={cn(
                  "flex items-start gap-3 rounded-xl border p-3 text-sm leading-relaxed",
                  check.blocks ? "border-signal-amber/40 bg-signal-amber/8" : "border-line/12",
                )}
              >
                <Icon
                  className={cn(
                    "mt-0.5 size-4 shrink-0",
                    check.blocks ? "text-signal-amber" : check.ok ? "text-success" : "text-line-dim",
                  )}
                  aria-hidden
                />
                <span className="min-w-0">
                  <span className="sr-only">
                    {check.blocks ? "To settle: " : check.ok ? "Settled: " : "Note: "}
                  </span>
                  {check.message}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {canSkip && (
        <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3 text-sm font-semibold">
          <input
            type="checkbox"
            checked={skip}
            onChange={(e) => setSkip(e.target.checked)}
            className="size-4 accent-(--color-ball)"
          />
          End without finishing the playoffs
        </label>
      )}
      {control.error && <p className="mt-3 text-sm text-signal-red">{control.error.message}</p>}
    </Sheet>
  );
}
