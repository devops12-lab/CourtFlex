import { useEffect } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { Button } from "@courtflex/ui";

const HOUR = 60 * 60 * 1000;
// A focus can happen often (switching tabs, clicking back into the window).
// Polling at most once a minute keeps that quiet without missing an update.
const FOCUS_COOLDOWN = 60 * 1000;

/**
 * The app-shell service worker (blueprint §10.2.6). It caches the app's own files
 * only, never API responses, so availability and bookings are always live.
 */
export function UpdatePrompt() {
  if (!("serviceWorker" in navigator)) return null;
  return <RegisteredUpdatePrompt />;
}

function RegisteredUpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({ immediate: true });

  useEffect(() => {
    let registration: ServiceWorkerRegistration | null = null;
    let lastCheck = 0;
    let disposed = false;

    const check = async (force = false) => {
      if (disposed || !navigator.onLine) return;
      const now = Date.now();
      if (!force && now - lastCheck < FOCUS_COOLDOWN) return;
      lastCheck = now;
      try {
        registration = (await navigator.serviceWorker.getRegistration()) ?? registration;
        if (!registration) return;
        // Ask the browser for a new worker; if one is waiting, show the prompt
        // again even after someone chose "Later" earlier in this session.
        await registration.update();
        if (!disposed && registration.waiting) setNeedRefresh(true);
      } catch {
        // Network/browser hiccups just mean the next scheduled check tries again.
      }
    };

    const onFocus = () => void check();
    const onVisibility = () => {
      if (document.visibilityState === "visible") void check();
    };
    const onOnline = () => void check(true);

    // The first check catches a worker that was already waiting when the app opened.
    const initial = window.setTimeout(() => void check(true), 5_000);
    const interval = window.setInterval(() => void check(true), HOUR);
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      disposed = true;
      window.clearTimeout(initial);
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [setNeedRefresh]);

  if (!needRefresh) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-3 bottom-24 z-50 mx-auto flex max-w-md flex-wrap items-center gap-3 rounded-md border border-line bg-court-raised p-4 shadow-[0_16px_40px_rgba(5,11,20,0.7)] md:bottom-6"
    >
      <p className="min-w-0 flex-1 text-sm">A new version of CourtFlex is ready.</p>
      <Button size="sm" variant="primary" onClick={() => updateServiceWorker(true)}>
        Update now
      </Button>
      <Button size="sm" variant="ghost" onClick={() => setNeedRefresh(false)}>
        Later
      </Button>
    </div>
  );
}
