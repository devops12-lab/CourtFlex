import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "./cn";

export interface TabItem<T extends string> {
  value: T;
  label: string;
  /** Small count shown after the label, e.g. bookings in a list. */
  count?: number;
  disabled?: boolean;
}

interface TabsProps<T extends string> {
  label: string;
  value: T;
  onChange: (value: T) => void;
  items: Array<TabItem<T>>;
  /** Renders the panel for the selected tab. */
  children: (value: T) => ReactNode;
  className?: string;
  /** Remember the selected tab per page across visits (defaults to true). */
  remember?: boolean;
}

function tabStorageKey(label: string): string | null {
  if (typeof window === "undefined") return null;
  return `cf-tab:${window.location.pathname}:${label}`;
}

/**
 * Tabs drawn on a baseline, like a court's back line. Arrow keys, Home and
 * End move between tabs (WAI-ARIA tabs pattern, automatic activation).
 * Automatically remembers the last selected tab per page in localStorage.
 */
export function Tabs<T extends string>({
  label,
  value,
  onChange,
  items,
  children,
  className,
  remember = true,
}: TabsProps<T>) {
  const base = useId();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const restoredRef = useRef(false);
  // Phones can't always fit every tab. The strip scrolls instead of clipping a
  // pill in half, and its edges fade so the cut looks deliberate.
  const [edges, setEdges] = useState({ left: false, right: false });
  const enabled = items.filter((i) => !i.disabled);

  // Restore last selected tab for this page+label on mount (unless URL already specifies ?tab=).
  useEffect(() => {
    if (!remember || restoredRef.current) return;
    restoredRef.current = true;
    const key = tabStorageKey(label);
    if (!key) return;
    try {
      const hasUrlTab = new URLSearchParams(window.location.search).has("tab");
      if (hasUrlTab) return;
      const saved = window.localStorage.getItem(key) as T | null;
      if (saved && saved !== value && enabled.some((item) => item.value === saved)) {
        onChange(saved);
      }
    } catch {
      // Ignore storage restrictions.
    }
  }, [remember, label, value, enabled, onChange]);

  const selectTab = useCallback(
    (nextValue: T) => {
      if (remember) {
        const key = tabStorageKey(label);
        if (key) {
          try {
            window.localStorage.setItem(key, nextValue);
          } catch {
            // Ignore storage restrictions.
          }
        }
      }
      onChange(nextValue);
    },
    [remember, label, onChange],
  );

  const measure = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    // Scroll snapping rests a few pixels in, so "at the start" isn't exactly 0.
    const left = el.scrollLeft > 12;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setEdges((current) => (current.left === left && current.right === right ? current : { left, right }));
  }, []);

  useEffect(() => {
    measure();
    const el = listRef.current;
    if (!el) return;
    el.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    // Fonts settle after the first paint and can change whether the strip overflows.
    const frame = requestAnimationFrame(measure);
    const timer = window.setTimeout(measure, 300);
    void document.fonts?.ready.then(measure).catch(() => undefined);
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(el);
    // A late webfont can widen the labels without resizing the strip itself.
    for (const tab of refs.current) if (tab) observer?.observe(tab);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      observer?.disconnect();
      el.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [measure, items.length]);

  // A selected tab that sits past the edge comes into view, so the answer to a
  // tap is never hidden off-screen.
  useEffect(() => {
    const el = listRef.current;
    const tab = refs.current[items.findIndex((item) => item.value === value)];
    if (!el || !tab) return;
    if (typeof el.scrollTo !== "function") return;
    // Measure against the strip itself: the tab's offsetParent may be further up.
    const start = tab.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft;
    const end = start + tab.offsetWidth;
    if (start < el.scrollLeft + 4) {
      el.scrollTo({ left: Math.max(start - 8, 0), behavior: "smooth" });
    } else if (end > el.scrollLeft + el.clientWidth - 4) {
      el.scrollTo({ left: end - el.clientWidth + 8, behavior: "smooth" });
    }
  }, [value, items]);

  const mask = `linear-gradient(to right, transparent 0, #000 ${edges.left ? "0.75rem" : "0"}, #000 ${edges.right ? "calc(100% - 0.75rem)" : "100%"}, transparent 100%)`;

  const move = (e: KeyboardEvent, current: T) => {
    const idx = enabled.findIndex((i) => i.value === current);
    let next: number | null = null;
    if (e.key === "ArrowRight") next = (idx + 1) % enabled.length;
    if (e.key === "ArrowLeft") next = (idx - 1 + enabled.length) % enabled.length;
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = enabled.length - 1;
    if (next === null) return;
    e.preventDefault();
    const target = enabled[next]!;
    selectTab(target.value);
    refs.current[items.indexOf(target)]?.focus();
  };

  return (
    <div className={className}>
      {/* The shell keeps its outline; only the strip inside fades at an edge. */}
      <div className="w-fit max-w-full rounded-full border border-line-faint/80 bg-court-surface/65 p-1.5 shadow-[0_12px_36px_-30px_rgb(0_0_0/0.9)]">
        <div
          ref={listRef}
          role="tablist"
          aria-label={label}
          style={{ maskImage: mask, WebkitMaskImage: mask }}
          className="flex max-w-full snap-x snap-mandatory gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item, i) => {
            const selected = item.value === value;
            return (
              <button
                key={item.value}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`${base}-tab-${item.value}`}
                data-guide={`${item.label} tab`}
                aria-selected={selected}
                aria-controls={`${base}-panel-${item.value}`}
                tabIndex={selected ? 0 : -1}
                disabled={item.disabled}
                onClick={() => selectTab(item.value)}
                onKeyDown={(e) => move(e, item.value)}
                className={cn(
                  "flex h-11 shrink-0 cursor-pointer snap-start items-center gap-2 rounded-full px-3.5 text-sm font-semibold whitespace-nowrap transition-[background-color,color,box-shadow] duration-200",
                  selected
                    ? "bg-line text-court-deep shadow-[0_4px_14px_-8px_rgb(0_0_0/0.8)]"
                    : "text-line-dim hover:bg-court-raised/60 hover:text-line",
                  item.disabled && "cursor-not-allowed opacity-40 hover:bg-transparent hover:text-line-dim",
                )}
              >
                {item.label}
                {item.count !== undefined && (
                  <span
                    className={cn(
                      "text-xs font-condensed tabular-nums",
                      selected ? "text-court-deep/75" : "text-line-dim",
                    )}
                    aria-label={`, ${item.count}`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div
        role="tabpanel"
        id={`${base}-panel-${value}`}
        aria-labelledby={`${base}-tab-${value}`}
        tabIndex={0}
        className="pt-5 focus-visible:outline-offset-4 sm:pt-6"
      >
        {children(value)}
      </div>
    </div>
  );
}
