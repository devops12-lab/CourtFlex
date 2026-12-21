import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "courtflex-sidebar-collapsed";
const DESKTOP_MQ = "(min-width: 1024px)";
const SIDEBAR_MQ = "(min-width: 768px)";

function readStoredPreference(storageKey: string): boolean | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw === "1") return true;
    if (raw === "0") return false;
    return null;
  } catch {
    return null;
  }
}

function readInitial(storageKey: string): boolean {
  if (typeof window === "undefined") return false;
  // Tablets (768px–1023px) start in icon-rail mode so the canvas stays wide.
  if (!window.matchMedia(DESKTOP_MQ).matches) return true;
  return readStoredPreference(storageKey) ?? false;
}

/**
 * Persists the desktop sidebar collapsed state across reloads, auto-collapses
 * to an icon rail on tablet viewports (`md`–`lg`), and supports `Ctrl+B` / `Cmd+B`.
 */
export function useSidebarCollapsed(storageKey = STORAGE_KEY) {
  const [collapsed, setCollapsedState] = useState<boolean>(() => readInitial(storageKey));

  const setCollapsed = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      setCollapsedState((prev) => {
        const value = typeof next === "function" ? next(prev) : next;
        // Persist user choice only on desktop so tablet auto-rail doesn't clobber desktop preference.
        if (typeof window !== "undefined" && window.matchMedia(DESKTOP_MQ).matches) {
          try {
            window.localStorage.setItem(storageKey, value ? "1" : "0");
          } catch {
            // Ignore private-mode storage restrictions.
          }
        }
        return value;
      });
    },
    [storageKey],
  );

  const toggle = useCallback(() => {
    setCollapsed((prev) => !prev);
  }, [setCollapsed]);

  // Adapt cleanly when resizing across the tablet/desktop breakpoint.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const desktopMq = window.matchMedia(DESKTOP_MQ);
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) {
        setCollapsedState(readStoredPreference(storageKey) ?? false);
      } else {
        setCollapsedState(true);
      }
    };
    desktopMq.addEventListener("change", onChange);
    return () => desktopMq.removeEventListener("change", onChange);
  }, [storageKey]);

  // Keyboard shortcut: Ctrl+B / Cmd+B toggles the sidebar on tablet and desktop.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "b") return;
      if (!window.matchMedia(SIDEBAR_MQ).matches) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      toggle();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggle]);

  return { collapsed, toggle, setCollapsed } as const;
}
