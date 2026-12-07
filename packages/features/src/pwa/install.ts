import { useEffect, useState } from "react";

/** Chrome/Edge/Samsung/Opera install prompt event (not yet in standard DOM typings). */
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

let deferredPrompt: InstallPromptEvent | null = null;
let installed = isStandalone();
const listeners = new Set<() => void>();

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const navigatorWithStandalone = navigator as Navigator & { standalone?: boolean };
  const matches = (query: string) =>
    typeof window.matchMedia === "function" && window.matchMedia(query).matches;
  return (
    matches("(display-mode: standalone)") ||
    matches("(display-mode: window-controls-overlay)") ||
    matches("(display-mode: minimal-ui)") ||
    navigatorWithStandalone.standalone === true
  );
}

function notify() {
  for (const listener of listeners) listener();
}

// Capture as early as this module loads so no browser install event is missed.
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

/**
 * Registers the root `/sw.js` service worker when running on a secure origin
 * (HTTPS or localhost) and not already registered. Safe to call from any portal,
 * even after the window `load` event has already fired.
 */
export function registerRootServiceWorker(): void {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  if (!window.isSecureContext) return;
  const metaEnv = (import.meta as { env?: { DEV?: boolean; VITE_PWA_DEV?: string } }).env;
  if (metaEnv?.DEV && metaEnv.VITE_PWA_DEV !== "true") return;

  const register = () => {
    navigator.serviceWorker
      .getRegistration("/")
      .then((existing) => {
        if (!existing) {
          return navigator.serviceWorker.register("/sw.js", { scope: "/" });
        }
        return existing;
      })
      .catch(() => {
        // Ignore registration errors when sw.js isn't served in a given environment.
      });
  };

  if (document.readyState === "complete") {
    register();
  } else {
    window.addEventListener("load", register, { once: true });
  }
}

const alertHideListeners = new Set<() => void>();

/** Hides the floating `<InstallAppAlert />` when install is triggered from another control. */
export function hideInstallAlert(): void {
  for (const listener of alertHideListeners) listener();
}

export function onHideInstallAlert(listener: () => void): () => void {
  alertHideListeners.add(listener);
  return () => {
    alertHideListeners.delete(listener);
  };
}

interface PlatformInfo {
  isIos: boolean;
  isAndroid: boolean;
  isMac: boolean;
  isSafari: boolean;
  isFirefox: boolean;
  isSamsung: boolean;
  isEdge: boolean;
  isOpera: boolean;
  isInApp: boolean;
}

function platform(): PlatformInfo {
  if (typeof navigator === "undefined") {
    return {
      isIos: false,
      isAndroid: false,
      isMac: false,
      isSafari: false,
      isFirefox: false,
      isSamsung: false,
      isEdge: false,
      isOpera: false,
      isInApp: false,
    };
  }
  const ua = navigator.userAgent;
  const isIos =
    /iphone|ipad|ipod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  const isAndroid = /android/i.test(ua);
  const isMac = /Macintosh/i.test(ua) && !isIos;
  const isSamsung = /SamsungBrowser/i.test(ua);
  const isFirefox = /Firefox|FxiOS/i.test(ua);
  const isEdge = /Edg|EdgA|EdgiOS/i.test(ua);
  const isOpera = /OPR|Opera/i.test(ua);
  const isSafari =
    /Safari/i.test(ua) && !/Chrome|CriOS|Chromium|Edg|OPR|Firefox|FxiOS|SamsungBrowser/i.test(ua);
  const isInApp =
    /FBAN|FBAV|Instagram|Line\/|WhatsApp|Twitter|MicroMessenger|TikTok|BytedanceWebview/i.test(ua) ||
    /; wv\)/i.test(ua);

  return { isIos, isAndroid, isMac, isSafari, isFirefox, isSamsung, isEdge, isOpera, isInApp };
}

/**
 * iPhone, iPad, macOS Safari, Firefox, and in-app browsers have no JS install prompt API:
 * the browser's own menu adds the app to the home screen or dock.
 */
export function canOfferInstallDialog(): boolean {
  const { isIos, isInApp, isSafari, isFirefox } = platform();
  return !isIos && !isInApp && !isSafari && !isFirefox;
}

/** Waits briefly for `beforeinstallprompt`, which can arrive after initial interaction. */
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

/** Platform-specific steps for browsers that don't expose an install prompt event. */
export interface InstallGuide {
  browser: string;
  steps: string[];
  note?: string;
}

export function installGuide(): InstallGuide {
  const p = platform();

  if (p.isInApp) {
    return {
      browser: "This in-app browser",
      steps: [
        "Tap the menu or share button in this app.",
        "Choose Open in browser (Safari or Chrome).",
        "Tap Install app once the page opens there.",
      ],
      note: "In-app browsers (Facebook, Instagram, Messenger, TikTok) can't add apps to your home screen directly.",
    };
  }

  if (p.isIos) {
    if (p.isSafari) {
      return {
        browser: "Safari on iPhone or iPad",
        steps: [
          "Tap the Share button at the bottom or top of Safari.",
          "Scroll down and tap Add to Home Screen.",
          "Tap Add in the top-right corner.",
        ],
      };
    }
    return {
      browser: "iPhone or iPad browser",
      steps: [
        "Tap the Share button in your browser's toolbar.",
        "Choose Add to Home Screen.",
        "Tap Add to place CourtFlex on your home screen.",
      ],
      note: "If Add to Home Screen isn't listed, open this page in Safari and use the Share button.",
    };
  }

  if (p.isAndroid) {
    if (p.isSamsung) {
      return {
        browser: "Samsung Internet",
        steps: [
          "Tap the menu icon (three lines) at the bottom-right corner.",
          "Tap Add page to, then choose Home screen.",
          "Tap Add to confirm.",
        ],
      };
    }
    if (p.isFirefox) {
      return {
        browser: "Firefox on Android",
        steps: [
          "Tap the three-dot menu in the browser bar.",
          "Tap Install or Add to Home screen.",
          "Confirm to add CourtFlex to your home screen.",
        ],
      };
    }
    return {
      browser: p.isEdge ? "Edge on Android" : p.isOpera ? "Opera on Android" : "Chrome on Android",
      steps: [
        "Tap the browser menu (three dots) in the corner.",
        "Tap Install app or Add to Home screen.",
        "Confirm by tapping Install or Add.",
      ],
      note: "Works on any Android phone or tablet. If the option isn't shown yet, reload the page once.",
    };
  }

  if (p.isMac && p.isSafari) {
    return {
      browser: "Safari on Mac",
      steps: [
        "Click File in the top menu bar (or the Share button in the toolbar).",
        "Choose Add to Dock.",
        "Click Add to keep CourtFlex as a standalone Mac app.",
      ],
      note: "Requires macOS Sonoma (14) or newer, or open this page in Chrome or Edge.",
    };
  }

  if (p.isFirefox) {
    return {
      browser: "Firefox on desktop",
      steps: [
        "Open this address in Chrome, Edge, or Safari (on Mac).",
        "Click the install icon in the address bar or choose Install CourtFlex from the menu.",
        "Confirm to install CourtFlex as a desktop app.",
      ],
      note: "Firefox on desktop doesn't include built-in web app installation yet.",
    };
  }

  return {
    browser: p.isEdge ? "Microsoft Edge" : "Chrome or Chromium desktop",
    steps: [
      "Click the install icon in the address bar, or open the browser menu.",
      "Choose Install CourtFlex or Install page as app.",
      "Click Install to add CourtFlex to your desktop and app launcher.",
    ],
    note: "Works on Windows, macOS, Linux, and ChromeOS laptops and desktops.",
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
    await prompt.prompt();
    void prompt.userChoice
      .then(({ outcome }) => {
        if (outcome === "accepted") {
          installed = true;
          setIsInstalled(true);
        }
      })
      .catch(() => {
        // User closed the native install dialog.
      });
    return "prompted";
  };

  return { canPrompt, installed: isInstalled, install };
}
