import { useEffect } from "react";
import { CalendarX2, RefreshCw, ShieldCheck, WifiOff } from "lucide-react";
import { Button, useOnline, Wordmark } from "@courtflex/ui";

/**
 * Shown when a signed-in page is opened while the device is offline. It never
 * pretends cached data is live: bookings, payments and scores need the server.
 */
export function OfflinePage({ onRetry }: { onRetry?: () => void }) {
  const online = useOnline();

  // Reconnect automatically instead of making someone hunt for a refresh button.
  useEffect(() => {
    if (!online) return;
    const timer = window.setTimeout(() => {
      if (onRetry) void onRetry();
      else window.location.reload();
    }, 600);
    return () => window.clearTimeout(timer);
  }, [online, onRetry]);

  const retry = () => {
    if (onRetry) void onRetry();
    else window.location.reload();
  };

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden px-5 py-12">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(38rem_28rem_at_50%_-10%,rgb(252_191_14/0.1),transparent_70%)]"
      />
      <section
        aria-labelledby="offline-h"
        aria-live="polite"
        className="app-panel relative z-10 w-full max-w-lg overflow-hidden p-6 sm:p-9"
      >
        <Wordmark size="lg" />
        <div className="mt-8 flex items-start gap-4">
          <span
            className={
              online
                ? "grid size-12 shrink-0 place-items-center rounded-2xl border border-field/30 bg-field/10 text-success"
                : "grid size-12 shrink-0 place-items-center rounded-2xl border border-signal-amber/30 bg-signal-amber/10 text-signal-amber"
            }
          >
            {online ? (
              <RefreshCw className="size-5 animate-spin" aria-hidden />
            ) : (
              <WifiOff className="size-5" aria-hidden />
            )}
          </span>
          <div className="min-w-0">
            <p className="app-eyebrow">{online ? "Connection restored" : "No connection"}</p>
            <h1 id="offline-h" className="mt-1 text-3xl font-extrabold tracking-[-0.035em]">
              {online ? "Back online. Reconnecting…" : "You're offline."}
            </h1>
          </div>
        </div>

        <p className="mt-5 leading-relaxed text-line-dim">
          {online
            ? "CourtFlex is refreshing your account and the latest court availability."
            : "CourtFlex needs a connection for your account, live court availability and anything that changes a booking. Nothing has been queued or charged."}
        </p>

        <ul className="mt-5 flex flex-col gap-2.5 text-sm text-line-dim">
          <li className="flex items-start gap-2.5">
            <CalendarX2 className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
            Bookings, payments and match scores wait until you're back online.
          </li>
          <li className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
            Your account and saved data are unchanged.
          </li>
        </ul>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <Button variant="primary" onClick={retry} loading={online}>
            <RefreshCw className="size-4" aria-hidden />
            {online ? "Continue" : "Try again"}
          </Button>
          <span className="text-xs text-line-dim">
            {online ? "This usually takes a moment." : "This page updates when you reconnect."}
          </span>
        </div>
      </section>
    </main>
  );
}
