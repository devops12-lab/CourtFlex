import { useEffect, useState } from "react";

/** Chrome/Edge's install event isn't in the DOM typings yet. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

let deferredPrompt: InstallPromptEvent | null = null;
let installed = isStandalone();
const listeners = new Set<() => void>();

export function isStandalone() {
  if (typeof window === "undefined") return false;
  const navigatorWithStandalone = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches || navigatorWithStandalone.standalone === true
  );
}

function notify() {
  for (const listener of listeners) listener();
}

// Captured as early as this module loads: Chrome fires the event once, shortly after
// the page becomes installable. Prevent the default mini-infobar so the landing page
// can offer its own button instead.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredPrompt = event as InstallPromptEvent;
    notify();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    deferredPrompt = null;
    notify();
  });
}

function platform() {
  const userAgent = navigator.userAgent;
  return {
    isIos:
      /iphone|ipad|ipod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && navigator.maxTouchPoints > 1),
    isAndroid: /android/i.test(userAgent),
    // Social apps open links in their own browser, which can't install a PWA.
    isInApp: /FBAN|FBAV|Instagram|Line\/|WhatsApp|Twitter/i.test(userAgent) || /; wv\)/i.test(userAgent),
  };
}

/**
 * iPhone, iPad and in-app browsers have no install API at all: only their own
 * menu can add the app to the home screen. Everywhere else the browser can
 * open its install dialog itself.
 */
export function canOfferInstallDialog() {
  const { isIos, isInApp } = platform();
  return !isIos && !isInApp;
}

/** Waits a moment for `beforeinstallprompt`, which can arrive after the first tap. */
export function waitForInstallPrompt(timeout = 1500): Promise<boolean> {
  if (deferredPrompt) return Promise.resolve(true);
  return new Promise<boolean>((resolve) => {
    const finish = (found: boolean) => {
      window.clearTimeout(timer);
      listeners.delete(check);
      resolve(found);
    };
    const check = () => {
      if (deferredPrompt) finish(true);
    };
    const timer = window.setTimeout(() => finish(false), timeout);
    listeners.add(check);
  });
}

/** Platform-specific steps for browsers that don't expose an install prompt. */
export interface InstallGuide {
  browser: string;
  steps: string[];
  note?: string;
}

export function installGuide(): InstallGuide {
  const { isIos, isAndroid, isInApp } = platform();

  if (isInApp) {
    return {
      browser: "This in-app browser",
      steps: [
        "Tap the menu or share button in this app.",
        "Choose Open in browser (Safari or Chrome).",
        "Then use Install app on that page.",
      ],
      note: "Apps like Facebook, Instagram and Messenger can't add apps to your home screen themselves.",
    };
  }

  if (isIos) {
    return {
      browser: "Safari on iPhone or iPad",
      steps: [
        "Open this page in Safari if you're in another browser.",
        "Tap the Share button at the bottom of the screen.",
        "Scroll down and tap Add to Home Screen.",
        "Tap Add in the top-right corner.",
      ],
      note: "Chrome and Firefox on iPhone can't install apps; use Safari.",
    };
  }

  if (isAndroid) {
    return {
      browser: "Chrome on Android",
      steps: [
        "Open this page in Chrome if you're in another browser.",
        "Tap the three-dot menu in the top-right corner.",
        "Tap Install app or Add to Home screen.",
        "Confirm by tapping Install or Add.",
      ],
      note: "If the option is missing, open the page once more in Chrome and try again.",
    };
  }

  return {
    browser: "Chrome or Edge on desktop",
    steps: [
      "Click the install icon in the address bar, or open the browser menu.",
      "Choose Install CourtFlex or Install page as app.",
      "Confirm by clicking Install.",
    ],
    note: "The install icon only appears after the app has loaded once.",
  };
}

export function useInstallApp() {
  const [canPrompt, setCanPrompt] = useState(deferredPrompt !== null);
  const [isInstalled, setIsInstalled] = useState(installed);

  useEffect(() => {
    const sync = () => {
      setCanPrompt(deferredPrompt !== null);
      setIsInstalled(installed || isStandalone());
    };
    listeners.add(sync);
    sync();
    return () => {
      listeners.delete(sync);
    };
  }, []);

  /** Returns "unavailable" when the browser expects the user to use its own menu. */
  const install = async (): Promise<"prompted" | "unavailable"> => {
    const prompt = deferredPrompt;
    if (!prompt) return "unavailable";

    deferredPrompt = null;
    setCanPrompt(false);
    // Open the browser's dialog now. `userChoice` settles only after the user
    // answers it, so don't block the button on it: a browser that never resolves
    // the choice would leave the control stuck on "Opening install…".
    await prompt.prompt();
    void prompt.userChoice
      .then(({ outcome }) => {
        if (outcome === "accepted") {
          installed = true;
          setIsInstalled(true);
        }
      })
      .catch(() => {
        // A rejected choice just means the browser closed the dialog.
      });
    return "prompted";
  };

  return { canPrompt, installed: isInstalled, install };
}
