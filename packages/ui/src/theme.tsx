import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { cn } from "./cn";

/**
 * The appearance preference: the night court by default, with light or
 * follow-the-device available on request.
 *
 * Kept as a module store rather than a React context so any app can drop the
 * toggle in without wrapping its tree, and so the choice survives a reload.
 * `data-theme` on <html> is what theme.css keys off; the inline boot script in
 * each index.html sets it before the first paint, so there is no flash.
 */
export type ThemeMode = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export const THEME_STORAGE_KEY = "cf-theme-mode";
/** Key used before the palette work; dropped on sight so an old saved choice cannot override the default. */
const LEGACY_STORAGE_KEY = "cf-theme";

const modes: ThemeMode[] = ["system", "light", "dark"];

function prefersLight(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: light)").matches;
}

function readStoredMode(): ThemeMode {
  if (typeof window === "undefined") return "dark";
  try {
    // Retire the pre-light-mode key so old "system"/"light" picks do not win.
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return modes.includes(stored as ThemeMode) ? (stored as ThemeMode) : "dark";
  } catch {
    return "dark";
  }
}

export function resolveTheme(mode: ThemeMode): ResolvedTheme {
  if (mode === "system") return prefersLight() ? "light" : "dark";
  return mode;
}

/** Paint the theme: the class theme.css reads, plus the browser chrome color. */
export function applyTheme(mode: ThemeMode): ResolvedTheme {
  const resolved = resolveTheme(mode);
  if (typeof document === "undefined") return resolved;
  const root = document.documentElement;
  root.dataset.theme = resolved;
  root.style.colorScheme = resolved;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", resolved === "light" ? "#f4f6f9" : "#001321");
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
  mode = next;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // A blocked storage (private mode) just means the choice lasts this session.
  }
  resolved = applyTheme(mode);
  emit();
}

// Apply once on import (the boot script already did it; this keeps them in sync
// when the script is skipped, e.g. in tests) and follow the device afterwards.
if (typeof window !== "undefined") {
  resolved = applyTheme(mode);
  const media = window.matchMedia("(prefers-color-scheme: light)");
  media.addEventListener("change", () => {
    if (mode !== "system") return;
    resolved = applyTheme(mode);
    emit();
  });
}

export function useTheme(): { mode: ThemeMode; resolved: ResolvedTheme; setMode: (m: ThemeMode) => void } {
  const raw = useSyncExternalStore(subscribe, snapshot, snapshot);
  const [currentMode, currentResolved] = raw.split(":") as [ThemeMode, ResolvedTheme];
  return { mode: currentMode, resolved: currentResolved, setMode: setThemeMode };
}

const options: { value: ThemeMode; label: string; icon: typeof Sun }[] = [
  { value: "system", label: "Match device", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

/**
 * A three-way appearance switch. `segmented` is the settings control; `icon`
 * is the compact version for a top bar, which flips light/dark directly and
 * returns to "match device" on a long press via the title.
 */
export function ThemeToggle({
  variant = "segmented",
  className,
  labels = true,
}: {
  variant?: "segmented" | "icon";
  className?: string;
  labels?: boolean;
}) {
  const { mode, resolved, setMode } = useTheme();

  if (variant === "icon") {
    const next = resolved === "dark" ? "light" : "dark";
    const Icon = resolved === "dark" ? Sun : Moon;
    return (
      <button
        type="button"
        onClick={() => setMode(next)}
        aria-label={resolved === "dark" ? "Switch to light theme" : "Switch to dark theme"}
        title={mode === "system" ? "Following your device — click to pin" : `Theme: ${mode}`}
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-full border border-line/15 bg-court-raised/40 text-line-dim transition-colors hover:border-line/30 hover:bg-court-raised hover:text-line",
          className,
        )}
      >
        <Icon className="size-[1.05rem]" aria-hidden />
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label="Appearance"
      className={cn(
        "inline-flex items-center gap-1 rounded-full border border-line/12 bg-court-raised/45 p-1",
        className,
      )}
    >
      {options.map((option) => {
        const active = mode === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => setMode(option.value)}
            aria-pressed={active}
            title={option.label}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors",
              active
                ? "bg-ball/18 text-accent shadow-[inset_0_0_0_1px_rgb(252_191_14/0.35)]"
                : "text-line-dim hover:text-line",
            )}
          >
            <option.icon className="size-4" aria-hidden />
            {labels && <span>{option.label}</span>}
            {labels ? null : <span className="sr-only">{option.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
