import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { ArrowRight, Search, X } from "lucide-react";
import { cn } from "@courtflex/ui";

export interface QuickJumpItem {
  id: string;
  label: string;
  description?: string;
  group: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  keywords?: string[];
  to?: string;
  onSelect?: () => void;
}

interface QuickJumpContextValue {
  open: () => void;
  close: () => void;
  isOpen: boolean;
}

const QuickJumpContext = createContext<QuickJumpContextValue>({
  open: () => {},
  close: () => {},
  isOpen: false,
});

export function useQuickJump() {
  return useContext(QuickJumpContext);
}

/**
 * Role-aware `Ctrl+K` / `Cmd+K` command palette so users can jump straight to any
 * permitted page or action from anywhere in the app.
 */
export function QuickJumpProvider({
  items,
  onNavigate,
  placeholder = "Jump to a page or action…",
  children,
}: {
  items: readonly QuickJumpItem[];
  onNavigate: (to: string) => void;
  placeholder?: string;
  children: ReactNode;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const open = useCallback(() => {
    setQuery("");
    setActiveIndex(0);
    setIsOpen(true);
  }, []);

  const close = useCallback(() => {
    setIsOpen(false);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setIsOpen((prev) => {
          if (!prev) {
            setQuery("");
            setActiveIndex(0);
          }
          return !prev;
        });
      } else if (event.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [isOpen]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      const hay = [item.label, item.description ?? "", item.group, ...(item.keywords ?? [])]
        .join(" ")
        .toLowerCase();
      return q.split(/\s+/).every((term) => hay.includes(term));
    });
  }, [items, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, Array<QuickJumpItem & { flatIndex: number }>>();
    filtered.forEach((item, index) => {
      const bucket = map.get(item.group) ?? [];
      bucket.push({ ...item, flatIndex: index });
      map.set(item.group, bucket);
    });
    return Array.from(map.entries());
  }, [filtered]);

  const runItem = useCallback(
    (item: QuickJumpItem) => {
      setIsOpen(false);
      if (item.onSelect) {
        item.onSelect();
      } else if (item.to) {
        onNavigate(item.to);
      }
    },
    [onNavigate],
  );

  const onInputKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((i) => (filtered.length === 0 ? 0 : (i + 1) % filtered.length));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((i) => (filtered.length === 0 ? 0 : (i - 1 + filtered.length) % filtered.length));
    } else if (event.key === "Enter" && filtered[activeIndex]) {
      event.preventDefault();
      runItem(filtered[activeIndex]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  };

  return (
    <QuickJumpContext.Provider value={{ open, close, isOpen }}>
      {children}
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Quick navigation"
          className="fixed inset-0 z-50 flex items-start justify-center bg-scrim/75 p-3 pt-[max(3.5rem,10dvh)] backdrop-blur-sm sm:p-6"
        >
          <button
            type="button"
            aria-label="Close quick navigation"
            className="fixed inset-0 -z-10 cursor-default"
            onClick={close}
          />
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-line/20 bg-court-surface shadow-[0_32px_90px_-24px_rgb(0_0_0/0.9)]">
            <div className="flex items-center gap-3 border-b border-line/12 px-4 py-3">
              <Search className="size-4 shrink-0 text-accent" aria-hidden />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={onInputKey}
                placeholder={placeholder}
                aria-label="Search pages and actions"
                className="min-w-0 flex-1 bg-transparent text-sm text-line placeholder:text-line-dim focus:outline-none"
              />
              <button
                type="button"
                onClick={close}
                aria-label="Close quick navigation"
                className="grid size-8 shrink-0 place-items-center rounded-full text-line-dim transition-colors hover:bg-court-raised hover:text-line"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            <div className="max-h-[min(60dvh,26rem)] overflow-y-auto p-2">
              {grouped.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-line-dim">
                  No pages match &ldquo;{query}&rdquo;.
                </p>
              ) : (
                grouped.map(([group, entries]) => (
                  <div key={group} className="mb-2 last:mb-0">
                    <p className="px-3 py-1.5 text-[0.62rem] font-bold tracking-[0.14em] text-line-dim/80 uppercase">
                      {group}
                    </p>
                    <ul className="flex flex-col gap-0.5">
                      {entries.map((entry) => {
                        const Icon = entry.icon;
                        const active = entry.flatIndex === activeIndex;
                        return (
                          <li key={entry.id}>
                            <button
                              type="button"
                              onMouseEnter={() => setActiveIndex(entry.flatIndex)}
                              onClick={() => runItem(entry)}
                              className={cn(
                                "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
                                active
                                  ? "bg-ball/12 text-line"
                                  : "text-line-dim hover:bg-court-raised/50 hover:text-line",
                              )}
                            >
                              <span
                                className={cn(
                                  "grid size-8 shrink-0 place-items-center rounded-lg border",
                                  active
                                    ? "border-ball/35 bg-ball/15 text-accent"
                                    : "border-line/10 bg-court-deep/40 text-line-dim",
                                )}
                              >
                                <Icon className="size-4" aria-hidden />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold text-line">
                                  {entry.label}
                                </span>
                                {entry.description && (
                                  <span className="block truncate text-xs text-line-dim">
                                    {entry.description}
                                  </span>
                                )}
                              </span>
                              <ArrowRight
                                className={cn(
                                  "size-4 shrink-0 transition-opacity",
                                  active ? "text-accent opacity-100" : "opacity-0",
                                )}
                                aria-hidden
                              />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))
              )}
            </div>

            <footer className="hidden items-center justify-between border-t border-line/10 bg-court-deep/35 px-4 py-2 text-[0.68rem] text-line-dim sm:flex">
              <span>Use ↑ ↓ to pick, Enter to open</span>
              <span>Esc to close</span>
            </footer>
          </div>
        </div>
      )}
    </QuickJumpContext.Provider>
  );
}

/** Button that opens the QuickJump palette (compact icon on mobile, full search bar in sidebars). */
export function QuickJumpTrigger({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { open } = useQuickJump();
  if (compact) {
    return (
      <button
        type="button"
        onClick={open}
        aria-label="Search pages"
        title="Quick jump (Ctrl+K)"
        className={cn(
          "grid size-10 shrink-0 place-items-center rounded-full border border-line/15 bg-court-raised/45 text-line-dim transition-colors hover:border-line/30 hover:text-line",
          className,
        )}
      >
        <Search className="size-4" aria-hidden />
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={open}
      className={cn(
        "flex h-9 w-full items-center gap-2 rounded-xl border border-line/15 bg-court-deep/45 px-3 text-xs font-medium text-line-dim transition-colors hover:border-line/30 hover:text-line",
        className,
      )}
    >
      <Search className="size-3.5 shrink-0 text-accent" aria-hidden />
      <span className="min-w-0 flex-1 truncate text-left">Quick jump…</span>
      <kbd className="rounded border border-line/15 bg-court-raised/70 px-1.5 py-0.5 font-mono text-[0.6rem] text-line-dim">
        Ctrl K
      </kbd>
    </button>
  );
}
