import { useSyncExternalStore } from "react";
import { Moon, Sun } from "lucide-react";
import { cn } from "./cn";

/**
 * The appearance preference: Dark Mode by default, with Light Mode available
 * via explicit toggle. Does not depend on the OS/device system theme.
 *
 * Kept as a module store rather than a React context so any app can drop the
 * toggle in without wrapping its tree, and so the choice survives a reload.
 * `data-theme` on <html> is what theme.css keys off; the inline boot script in
 * each index.html sets it before the first paint, so there is no flash.
 */
export type ThemeMode = "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "cf-theme-mode";
/** Key used before the palette work; dropped on sight so an old saved choice cannot override the default. */
const LEGACY_STORAGE_KEY = "cf-theme";

const modes: ThemeMode[] = ["light", "dark"];

function readStoredMode(): ThemeMode {
  if (typeof window === "undefined") return "dark";
  try {
    // Retire the pre-light-mode key so old saved picks do not win.
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return modes.includes(stored as ThemeMode) ? (stored as ThemeMode) : "dark";
  } catch {
    return "dark";
  }
}

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  return mode === "light" ? "light" : "dark";
}

/** Paint the theme: the attribute theme.css reads, plus the browser chrome color. */
export function applyTheme(mode: ThemeMode): ResolvedTheme {
  const resolved = resolveTheme(mode);
  if (typeof document === "undefined") return resolved;
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", resolved === "light" ? "#f8fafc" : "#0f172a");
  return resolved;
}

let mode: ThemeMode = readStoredMode();
let resolved: ResolvedTheme = typeof document === "undefined" ? "dark" : resolveTheme(mode);
const listeners = new Set<() => void>();

function snapshot(): string {
  return `${mode}:${resolved}`;
}

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setThemeMode(next: ThemeMode) {
  mode = resolveTheme(next);
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // A blocked storage (private mode) just means the choice lasts this session.
  }
  resolved = applyTheme(mode);
  emit();
}

// Apply once on import (the boot script already did it; this keeps them in sync
// when the script is skipped, e.g. in tests).
if (typeof window !== "undefined") {
  resolved = applyTheme(mode);
}

export function useTheme(): { mode: ThemeMode; resolved: ResolvedTheme; setMode: (m: ThemeMode) => void } {
  const raw = useSyncExternalStore(subscribe, snapshot, snapshot);
  const [currentMode, currentResolved] = raw.split(":") as [ThemeMode, ResolvedTheme];
  return { mode: currentMode, resolved: currentResolved, setMode: setThemeMode };
}

/**
 * One-click Light / Dark appearance toggle.
 * `icon` is the compact circular button for top bars & collapsed sidebars;
 * default (`segmented` / `button`) is a sleek one-click pill showing the mode icon + label.
 */
export function ThemeToggle({
  variant = "segmented",
  className,
  labels = true,
}: {
  variant?: "segmented" | "button" | "icon";
  className?: string;
  labels?: boolean;
}) {
  const { resolved, setMode } = useTheme();
  const isDark = resolved === "dark";
  const next: ThemeMode = isDark ? "light" : "dark";
  const Icon = isDark ? Sun : Moon;
  const actionLabel = isDark ? "Switch to light mode" : "Switch to dark mode";

  if (variant === "icon") {
    return (
      <button
        type="button"
        onClick={() => setMode(next)}
        aria-label={actionLabel}
        title={actionLabel}
        className={cn(
          "grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border border-line/15 bg-court-raised/40 text-line-dim transition-colors hover:border-line/30 hover:bg-court-raised hover:text-line sm:size-10",
          className,
        )}
      >
        <Icon className="size-[1.05rem]" aria-hidden />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setMode(next)}
      aria-label={actionLabel}
      title={actionLabel}
      className={cn(
        "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-line/15 bg-court-raised/45 px-3.5 text-xs font-semibold text-line transition-colors hover:border-line/30 hover:bg-court-raised",
        className,
      )}
    >
      <Icon className="size-4 shrink-0 text-accent" aria-hidden />
      {labels ? <span>{isDark ? "Light mode" : "Dark mode"}</span> : <span className="sr-only">{actionLabel}</span>}
    </button>
  );
}
