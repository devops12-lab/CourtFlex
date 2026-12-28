import { useEffect, useState } from "react";
import { CloudOff } from "lucide-react";
import { isOfflineHolder, offlineManager, subscribePreparedEvents } from "@courtflex/api";
import { cn, useOnline } from "@courtflex/ui";

/** Whether this device runs the tournament offline (it took the hold when it was prepared). */
export function useRunsTournamentOffline(tournamentId: string): boolean {
  const online = useOnline();
  const [runs, setRuns] = useState(false);
  useEffect(() => {
    let active = true;
    const check = () =>
      void offlineManager
        .getCachedAuthenticatedUser<{ id: string }>()
        .then((me) => (me?.id ? isOfflineHolder(me.id, "tournament", tournamentId) : false))
        .then((value) => active && setRuns(value));
    check();
    const stop = subscribePreparedEvents(check);
    return () => {
      active = false;
      stop();
    };
  }, [tournamentId, online]);
  return runs;
}

/**
 * What works on the draw without internet, for whoever runs the tournament, and how many
 * results and matches saved here are still waiting to be sent.
 */
export function OfflineDrawNote({
  tournamentId,
  pending,
  champion,
  className,
}: {
  tournamentId: string;
  pending?: number;
  /** The winner of the final as scored on this device, before CourtFlex confirms it. */
  champion?: string | null;
  className?: string;
}) {
  const online = useOnline();
  const runs = useRunsTournamentOffline(tournamentId);
  if (online && !pending) return null;
  const waiting = pending
    ? ` ${pending} result${pending === 1 ? "" : "s"} or match${pending === 1 ? "" : "es"} saved here ${online ? "are being sent" : "will be sent when you're back online"}.`
    : "";
  return (
    <p
      role="status"
      className={cn(
        "flex items-start gap-2 rounded-2xl border border-signal-amber/60 bg-signal-amber/10 p-3 text-sm",
        className,
      )}
    >
      <CloudOff className="mt-0.5 size-4 shrink-0 text-signal-amber" aria-hidden />
      <span>
        {!online &&
          (runs
            ? "You're offline, and this device runs the tournament. Results scored here move winners on in the draw, and the next knockout match opens here once both players are known. Seeding the knockout from the groups, and finishing a round robin, happen once you're back online."
            : "You're offline. Matches you can score still work here, and the draw moves on once CourtFlex has the results.")}
        {waiting}
        {champion && pending ? ` Champion on this device: ${champion}.` : ""}
        {" Results stay provisional until CourtFlex accepts them."}
      </span>
    </p>
  );
}
