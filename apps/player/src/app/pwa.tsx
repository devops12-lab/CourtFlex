import { useCallback, useEffect, useRef, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { Loader2, ShieldCheck } from "lucide-react";
import { isOfflineSyncEnabled, offlineManager, syncEngine, useMe } from "@courtflex/api";
import { Button } from "@courtflex/ui";

// Poll frequently while the tab is visible so new frontend builds pop up within 1–5 seconds.
const UPDATE_POLL_MS = 3_000;
const INITIAL_CHECK_MS = 1_500;
const FOCUS_COOLDOWN_MS = 1_000;
// While draining the offline queue before an update: poll interval and cap.
const DRAIN_POLL_MS = 1_500;
const DRAIN_TIMEOUT_MS = 20_000;

type UpdatePhase =
  | { step: "offer" }
  | { step: "saving" }
  | { step: "blocked"; pending: number; conflicts: number }
  | { step: "updating" };

/**
 * The app-shell service worker (blueprint A10.2.6). It caches the app's own files
 * only, never API responses, so availability and bookings are always live.
 */
export function UpdatePrompt() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  return <RegisteredUpdatePrompt />;
}

function RegisteredUpdatePrompt() {
  const me = useMe();
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({ immediate: true });

  const [phase, setPhase] = useState<UpdatePhase>({ step: "offer" });
  const timers = useRef<Array<number>>([]);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const dismissedWorkerRef = useRef<ServiceWorker | null>(null);

  useEffect(() => {
    let lastCheck = 0;
    let checking = false;
    let disposed = false;
    // Snapshot the ref so the cleanup reads the same array it populated.
    const timerList = timers.current;

    const notifyIfWaiting = (reg: ServiceWorkerRegistration | null) => {
      if (disposed || !reg?.waiting) return;
      if (dismissedWorkerRef.current === reg.waiting) return;
      setNeedRefresh(true);
    };

    const check = async (force = false) => {
      if (disposed || checking || !navigator.onLine) return;
      if (!force && document.visibilityState !== "visible") return;
      const now = Date.now();
      if (!force && now - lastCheck < FOCUS_COOLDOWN_MS) return;
      lastCheck = now;
      checking = true;
      try {
        const reg = (await navigator.serviceWorker.getRegistration()) ?? registrationRef.current;
        if (!reg) return;
        registrationRef.current = reg;
        // Ask the browser for a new worker; if one is waiting (and not already dismissed),
        // show the Update now prompt immediately.
        await reg.update();
        notifyIfWaiting(reg);
      } catch {
        // Network/browser hiccups just mean the next scheduled check tries again.
      } finally {
        checking = false;
      }
    };

    const onFocus = () => void check();
    const onVisibility = () => {
      if (document.visibilityState === "visible") void check(true);
    };
    const onOnline = () => void check(true);

    // Quick initial check + 3s poll while visible so frontend changes pop up in 1–5 seconds.
    const initial = window.setTimeout(() => void check(true), INITIAL_CHECK_MS);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void check(true);
    }, UPDATE_POLL_MS);
    window.addEventListener("focus", onFocus);
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      disposed = true;
      window.clearTimeout(initial);
      window.clearInterval(interval);
      timerList.forEach((t) => window.clearTimeout(t));
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [setNeedRefresh]);

  const dismissPrompt = useCallback(() => {
    dismissedWorkerRef.current = registrationRef.current?.waiting ?? null;
    setNeedRefresh(false);
  }, [setNeedRefresh]);

  /**
   * The service worker update itself never touches IndexedDB, but a reload in
   * the middle of an in-flight mutation could drop an unsent request. So
   * "Update now" first waits for the offline queue to drain; only an explicit
   * user decision overrides the wait — and even then pending work stays
   * queued on the device for the next session.
   */
  const applyUpdate = useCallback(async (force = false) => {
    const userId = me.data?.id;

    if (force || !isOfflineSyncEnabled()) {
      setPhase({ step: "updating" });
      updateServiceWorker(true);
      return;
    }

    setPhase({ step: "saving" });

    const checkOnce = async () => {
      const check = await offlineManager.checkBeforeLogout(userId);
      return check.pendingCount + check.conflictCount;
    };

    let remaining = await checkOnce();

    if (remaining > 0) {
      // Nudge the sync engine, then wait for the queue to drain.
      void syncEngine.syncNow("update_gate");
      const deadline = Date.now() + DRAIN_TIMEOUT_MS;

      while (remaining > 0 && Date.now() < deadline) {
        await new Promise((resolve) => timers.current.push(window.setTimeout(resolve, DRAIN_POLL_MS)));
        remaining = await checkOnce();
      }
    }

    if (remaining > 0) {
      setPhase({ step: "blocked", pending: remaining, conflicts: 0 });
      return;
    }

    setPhase({ step: "updating" });
    updateServiceWorker(true);
  }, [me.data?.id, updateServiceWorker]);

  if (!needRefresh) return null;

  if (phase.step === "updating") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed inset-x-3 bottom-24 z-50 mx-auto flex max-w-md items-center gap-3 rounded-md border border-line bg-court-raised p-4 shadow-[0_16px_40px_rgba(5,11,20,0.7)] md:bottom-6"
      >
        <Loader2 className="size-5 shrink-0 animate-spin text-ball" aria-hidden />
        <p className="min-w-0 flex-1 text-sm">Updating CourtFlex — reloading in a moment…</p>
      </div>
    );
  }

  if (phase.step === "saving") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="fixed inset-x-3 bottom-24 z-50 mx-auto flex max-w-md items-center gap-3 rounded-md border border-line bg-court-raised p-4 shadow-[0_16px_40px_rgba(5,11,20,0.7)] md:bottom-6"
      >
        <Loader2 className="size-5 shrink-0 animate-spin text-ball" aria-hidden />
        <p className="min-w-0 flex-1 text-sm">
          Saving your offline changes before updating<span className="animate-pulse">…</span>
        </p>
      </div>
    );
  }

  if (phase.step === "blocked") {
    return (
      <div
        role="alertdialog"
        aria-live="assertive"
        className="fixed inset-x-3 bottom-24 z-50 mx-auto flex max-w-md flex-col gap-3 rounded-md border border-line bg-court-raised p-4 shadow-[0_16px_40px_rgba(5,11,20,0.7)] md:bottom-6"
      >
        <p className="flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck className="size-4 shrink-0 text-signal-amber" aria-hidden />
          You still have {phase.pending} unsynced change{phase.pending === 1 ? "" : "s"}
        </p>
        <p className="text-sm text-line-dim">
          Updating now won't delete them — they stay saved on this device and sync next time you're online.
          But nothing new will upload until after the update.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="primary" onClick={() => void applyUpdate(true)}>
            Update anyway
          </Button>
          <Button size="sm" variant="secondary" onClick={() => void applyUpdate()}>
            Try syncing again
          </Button>
          <Button size="sm" variant="ghost" onClick={dismissPrompt}>
            Later
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-3 bottom-24 z-50 mx-auto flex max-w-md flex-wrap items-center gap-3 rounded-md border border-line bg-court-raised p-4 shadow-[0_16px_40px_rgba(5,11,20,0.7)] md:bottom-6"
    >
      <p className="min-w-0 flex-1 text-sm">
        A new version of CourtFlex is ready.
        <span className="block text-xs text-line-dim">
          Your offline work is safe. If the home-screen icon keeps its old look afterwards, remove and re-add
          the app once.
        </span>
      </p>
      <Button size="sm" variant="primary" onClick={() => void applyUpdate()}>
        Update now
      </Button>
      <Button size="sm" variant="ghost" onClick={dismissPrompt}>
        Later
      </Button>
    </div>
  );
}
