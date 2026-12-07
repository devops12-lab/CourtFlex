import { useEffect, useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { Button, Sheet } from "@courtflex/ui";
import {
  installGuide,
  onHideInstallAlert,
  registerRootServiceWorker,
  useInstallApp,
  waitForInstallPrompt,
} from "./install";

const DISMISS_KEY = "cf-install-alert-dismissed-at";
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
    if (installed || suppressed || isSnoozed()) {
      setVisible(false);
      return;
    }
    const timer = window.setTimeout(() => {
      if (!isSnoozed()) setVisible(true);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [installed, suppressed]);

  if (installed || (!visible && !guideOpen)) return null;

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
          className="fixed inset-x-3 bottom-24 z-40 mx-auto flex max-w-md items-start gap-3 rounded-2xl border border-line/15 bg-court-raised/95 p-4 shadow-[0_20px_50px_rgba(5,11,20,0.65)] backdrop-blur-md lg:right-6 lg:bottom-6 lg:left-auto lg:mx-0"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-ball/25 bg-ball/12 text-accent">
            <Smartphone className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-line">Install CourtFlex</p>
            <p className="mt-0.5 text-xs leading-relaxed text-line-dim">
              Add CourtFlex to your home screen or desktop for faster access and a full-screen app feel.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button size="sm" variant="primary" loading={installing} onClick={handleInstall}>
                <Download className="size-3.5" aria-hidden />
                {canPrompt ? "Install app" : "How to install"}
              </Button>
              <Button size="sm" variant="ghost" onClick={dismiss}>
                Not now
              </Button>
            </div>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Dismiss install alert"
            className="grid size-7 shrink-0 place-items-center rounded-full text-line-dim transition-colors hover:bg-court-surface hover:text-line"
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
