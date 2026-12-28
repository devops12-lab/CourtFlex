import { useEffect, useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { Button, cn, Sheet } from "@courtflex/ui";
import {
  installGuide,
  onHideInstallAlert,
  registerRootServiceWorker,
  useInstallApp,
  waitForInstallPrompt,
} from "./install";

const DISMISS_KEY = "cf-install-alert-dismissed-at";
const SHOWN_KEY = "cf-install-alert-shown";
// One brief nudge per launch: it fades out on its own, so it never sits over the app.
const SHOW_MS = 10_000;
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function isSnoozed(): boolean {
  try {
    const raw = window.localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const at = Number(raw);
    return Number.isFinite(at) && Date.now() - at < SNOOZE_MS;
  } catch {
    return false;
  }
}

function snooze(): void {
  try {
    window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    // Ignore storage quota / private-mode restrictions.
  }
}

/**
 * Floating pop-up alert that invites visitors on any phone, tablet, laptop, or desktop
 * to install CourtFlex as an app. Triggers the native install prompt when supported,
 * or opens tailored step-by-step instructions for iOS, macOS Safari, Samsung Internet,
 * Firefox, and in-app browsers.
 */
export function InstallAppAlert({ registerSw = false }: { registerSw?: boolean }) {
  const { canPrompt, installed, install } = useInstallApp();
  const [visible, setVisible] = useState(false);
  // Inside the app shells the bottom dock needs the space, so the pill sits above
  // it; on sign-in and marketing pages it hugs the bottom edge instead.
  const [hasDock, setHasDock] = useState(false);
  const [suppressed, setSuppressed] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    if (registerSw) registerRootServiceWorker();
  }, [registerSw]);

  useEffect(
    () =>
      onHideInstallAlert(() => {
        setSuppressed(true);
        setVisible(false);
      }),
    [],
  );

  useEffect(() => {
    if (installed || suppressed || isSnoozed()) return;
    let hideTimer = 0;
    const timer = window.setTimeout(() => {
      // The landing page already shows its own Install button in the hero.
      if (isSnoozed() || window.location.pathname === "/") return;
      try {
        if (window.sessionStorage.getItem(SHOWN_KEY)) return;
        window.sessionStorage.setItem(SHOWN_KEY, "1");
      } catch {
        // Storage blocked: show it anyway.
      }
      setHasDock(!!document.querySelector(".app-dock"));
      setVisible(true);
      hideTimer = window.setTimeout(() => setVisible(false), SHOW_MS);
    }, 2500);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(hideTimer);
    };
  }, [installed, suppressed]);

  if (installed || suppressed || (!visible && !guideOpen)) return null;

  const dismiss = () => {
    snooze();
    setVisible(false);
    setGuideOpen(false);
  };

  const handleInstall = async () => {
    setInstalling(true);
    try {
      const ready = canPrompt || (await waitForInstallPrompt(600));
      if (ready) {
        const result = await install();
        if (result === "prompted") {
          setVisible(false);
          return;
        }
      }
      setGuideOpen(true);
    } finally {
      setInstalling(false);
    }
  };

  const guide = installGuide();

  return (
    <>
      {visible && (
        <aside
          aria-label="Install CourtFlex app"
          // A single slim row that clears the bottom dock and the home indicator, so it
          // never sits on top of a page's primary button the way a full card did.
          data-install-alert=""
          className={cn(
            "fixed inset-x-3 z-40 mx-auto flex max-w-md items-center gap-2 rounded-full border border-line/15 bg-court-raised/95 py-1.5 pr-1.5 pl-2 shadow-[0_18px_40px_rgba(5,11,20,0.55)] backdrop-blur-md lg:right-6 lg:bottom-6 lg:left-auto lg:mx-0",
            hasDock
              ? "bottom-[calc(env(safe-area-inset-bottom)+5.75rem)]"
              : "bottom-[calc(env(safe-area-inset-bottom)+0.75rem)]",
          )}
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-ball/12 text-accent">
            <Smartphone className="size-3.5" aria-hidden />
          </span>
          <p className="min-w-0 flex-1 truncate text-xs font-semibold text-line">Get the app</p>
          <Button
            size="sm"
            variant="primary"
            loading={installing}
            onClick={handleInstall}
            className="shrink-0"
          >
            <Download className="size-3.5" aria-hidden />
            Install
          </Button>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss install alert"
            className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-line-dim transition-colors hover:bg-court-surface hover:text-line"
          >
            <X className="size-4" aria-hidden />
          </button>
        </aside>
      )}

      <Sheet
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        title="Install CourtFlex"
        description={`Steps for ${guide.browser}`}
      >
        <ol className="flex flex-col gap-3">
          {guide.steps.map((step, index) => (
            <li
              key={step}
              className="flex items-start gap-3 rounded-xl border border-line/10 bg-court-deep/35 p-3.5 text-sm"
            >
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ball/15 text-xs font-bold text-accent">
                {index + 1}
              </span>
              <span className="leading-relaxed text-line">{step}</span>
            </li>
          ))}
        </ol>
        {guide.note && <p className="mt-4 text-xs leading-relaxed text-line-dim">{guide.note}</p>}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={dismiss}>
            Don't show again
          </Button>
          <Button variant="primary" onClick={() => setGuideOpen(false)}>
            Got it
          </Button>
        </div>
      </Sheet>
    </>
  );
}
