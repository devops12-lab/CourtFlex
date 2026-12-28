import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { CircleAlert, Flag, WifiOff } from "lucide-react";
import { isOfflineSyncEnabled, isSimulatedOffline, subscribeSimulatedNetwork } from "@courtflex/api";
import { Button } from "./Button";
import { cn } from "./cn";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("cf-shimmer rounded-md bg-court-raised", className)} />;
}

export function EmptyState({ title, body, action }: { title: string; body?: ReactNode; action?: ReactNode }) {
  return (
    <div className="app-card flex flex-col items-start gap-3 p-6 sm:p-7">
      <span className="grid size-11 place-items-center rounded-full border border-line-faint/80 bg-court-raised/50 text-accent">
        <Flag className="size-5" aria-hidden />
      </span>
      <h3 className="text-lg font-bold tracking-[-0.02em] sm:text-xl">{title}</h3>
      {body && <p className="max-w-prose leading-relaxed text-line-dim">{body}</p>}
      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-4 rounded-md border border-signal-red/30 bg-signal-red/5 p-5 sm:p-6"
    >
      <span className="grid size-10 place-items-center rounded-full border border-signal-red/30 bg-signal-red/10">
        <CircleAlert className="size-5 shrink-0 text-signal-red" aria-hidden />
      </span>
      <p className="leading-relaxed font-medium">{message}</p>
      {onRetry && (
        <Button size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

function subscribe(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  const unsubscribeSim = subscribeSimulatedNetwork(cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
    unsubscribeSim();
  };
}

/** False when the browser is offline or offline is being simulated. */
export function useOnline() {
  return useSyncExternalStore(
    subscribe,
    () => navigator.onLine && !isSimulatedOffline(),
    () => true,
  );
}

/** Ticks every ~20 seconds so elapsed-time labels refresh without per-second rerenders. */
export function useMinuteTick() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 20_000);
    return () => window.clearInterval(id);
  }, []);
  return now;
}

/** Shown whenever the browser is offline. Actions that can't be kept on the device must also be disabled. */
export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return (
    <div
      role="alert"
      className="flex items-center gap-2 bg-signal-amber px-4 py-2 text-sm font-semibold text-on-warning"
    >
      <WifiOff className="size-4 shrink-0" aria-hidden />
      {isOfflineSyncEnabled()
        ? "You're offline. Saved pages still work, and what you do on events and the desk prepared here is kept on this device and sent when you're back online. Card, GCash and Maya payments need a connection."
        : "You're offline. Bookings and payments are paused until you reconnect, and what you see may be out of date."}
    </div>
  );
}
