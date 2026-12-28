import { useEffect, useState } from "react";
import { RefreshCw, WifiOff } from "lucide-react";
import { cn, useOnline } from "@courtflex/ui";

/** Older than this, a live page is told apart from an up-to-date one. */
const STALE_AFTER_MS = 45_000;

const clock = new Intl.DateTimeFormat("en-PH", { hour: "numeric", minute: "2-digit" });

export type LiveState = "offline" | "reconnecting" | "stale" | "current";

export function liveState({
  online,
  failing,
  live,
  updatedAt,
  now,
}: {
  online: boolean;
  failing: boolean;
  live: boolean;
  updatedAt: number;
  now: number;
}): LiveState {
  if (!online) return "offline";
  if (failing) return "reconnecting";
  if (live && now - updatedAt > STALE_AFTER_MS) return "stale";
  return "current";
}

/**
 * When a live page was last updated, and whether it still is. Scores that
 * stopped moving must never look current.
 */
export function LiveStatus({
  updatedAt,
  failing,
  live,
  onRefresh,
  className,
}: {
  /** When the shown data left the server, in milliseconds. */
  updatedAt: number;
  /** The last refresh didn't get through. */
  failing: boolean;
  /** The event is being played, so the page should keep changing. */
  live: boolean;
  onRefresh: () => void;
  className?: string;
}) {
  const online = useOnline();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 5_000);
    return () => window.clearInterval(id);
  }, []);

  const state = liveState({ online, failing, live, updatedAt, now });
  const time = clock.format(new Date(updatedAt));
  const text = {
    offline: `You're offline. Showing what was saved at ${time}.`,
    reconnecting: `Reconnecting. Scores are from ${time}.`,
    stale: `Not updated since ${time}.`,
    current: live ? `Updates by itself · ${time}` : `Last updated ${time}`,
  }[state];
  const behind = state !== "current";

  return (
    <div
      className={cn(
        "flex min-h-9 flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold",
        behind
          ? "rounded-xl border border-signal-amber/35 bg-signal-amber/8 px-3 py-2 text-line"
          : "text-line-dim",
        className,
      )}
    >
      {state === "offline" ? (
        <WifiOff className="size-3.5 shrink-0 text-signal-amber" aria-hidden />
      ) : behind ? (
        <RefreshCw
          className={cn(
            "size-3.5 shrink-0 text-signal-amber",
            state === "reconnecting" && "animate-spin motion-reduce:animate-none",
          )}
          aria-hidden
        />
      ) : (
        <span
          aria-hidden
          className={cn("size-1.5 shrink-0 rounded-full", live ? "animate-pulse bg-field" : "bg-line-dim/50")}
        />
      )}
      {/* Only a problem is announced: reading out every refresh would never stop. */}
      <span role={behind ? "status" : undefined} className="min-w-0 tabular-nums">
        {text}
      </span>
      {behind && online && (
        <button
          type="button"
          onClick={onRefresh}
          className="ml-auto min-h-9 rounded-full px-2 font-bold text-accent underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ball"
        >
          Refresh now
        </button>
      )}
    </div>
  );
}
