import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  ExternalLink,
  Lightbulb,
  Minimize2,
  MousePointerClick,
  Play,
  X,
} from "lucide-react";
import type { StaffRole } from "@courtflex/api";
import { Button, cn } from "@courtflex/ui";
import { getRoleTour, type TourRole } from "./tours";

interface RoleTourContextValue {
  startTour: () => void;
  isOpen: boolean;
}

const RoleTourContext = createContext<RoleTourContextValue>({
  startTour: () => {},
  isOpen: false,
});

export function useRoleTour() {
  return useContext(RoleTourContext);
}

const storageKey = (role: TourRole, userId?: string) =>
  `cf-tour-done:${role}:${userId ?? "anon"}`;

function isDone(role: TourRole, userId?: string): boolean {
  try {
    return window.localStorage.getItem(storageKey(role, userId)) === "1";
  } catch {
    return false;
  }
}

function markDone(role: TourRole, userId?: string): void {
  try {
    window.localStorage.setItem(storageKey(role, userId), "1");
  } catch {
    // Ignore storage errors in restricted browsing contexts.
  }
}

export interface RoleTourProviderProps {
  role: TourRole;
  userId?: string;
  staffRole?: StaffRole | null;
  clubSlug?: string;
  onNavigate?: (route: string) => void;
  children: ReactNode;
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

const CARD_WIDTH = 410;
const CARD_ESTIMATED_HEIGHT = 380;

/**
 * Interactive role-specific tour guide:
 * - Click-through spotlight cutout so the highlighted nav item is directly clickable
 * - Live follow-along navigation so each step opens the real page behind the card
 * - Minimize-to-pill mode so users can try the page and resume where they left off
 * - Step progress tracking with clickable step dots and keyboard shortcuts
 */
export function RoleTourProvider({
  role,
  userId,
  staffRole,
  clubSlug,
  onNavigate,
  children,
}: RoleTourProviderProps) {
  const tour = useMemo(
    () => getRoleTour(role, { staffRole, clubSlug }),
    [role, staffRole, clubSlug],
  );
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [autoFollow, setAutoFollow] = useState(true);
  const [stepIndex, setStepIndex] = useState(0);
  const [visited, setVisited] = useState<Set<string>>(() => new Set());
  const [spot, setSpot] = useState<Rect | null>(null);
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });
  const cardRef = useRef<HTMLDivElement>(null);

  const step = tour.steps[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex >= tour.steps.length - 1;

  const markVisited = useCallback((id?: string) => {
    if (!id) return;
    setVisited((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const goToStep = useCallback(
    (index: number, shouldNavigate = autoFollow) => {
      const clamped = Math.max(0, Math.min(index, tour.steps.length - 1));
      const targetStep = tour.steps[clamped];
      setStepIndex(clamped);
      markVisited(targetStep?.id);
      if (shouldNavigate && targetStep?.route && onNavigate) {
        onNavigate(targetStep.route);
      }
    },
    [autoFollow, tour.steps, markVisited, onNavigate],
  );

  // Auto-open once per (role, userId) on first visit.
  useEffect(() => {
    if (!userId || isDone(role, userId)) return;
    const timer = window.setTimeout(() => {
      setStepIndex(0);
      setMinimized(false);
      setOpen(true);
      markVisited(tour.steps[0]?.id);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [role, userId, markVisited, tour.steps]);

  const startTour = useCallback(() => {
    setMinimized(false);
    setOpen(true);
    goToStep(0, autoFollow);
  }, [goToStep, autoFollow]);

  const closeTour = useCallback(() => {
    markDone(role, userId);
    setOpen(false);
    setMinimized(false);
    setSpot(null);
  }, [role, userId]);

  const next = useCallback(() => {
    if (isLast) closeTour();
    else goToStep(stepIndex + 1);
  }, [isLast, closeTour, goToStep, stepIndex]);

  const prev = useCallback(() => {
    goToStep(stepIndex - 1);
  }, [goToStep, stepIndex]);

  // Focus dialog when opened or expanded.
  useEffect(() => {
    if (open && !minimized) cardRef.current?.focus();
  }, [open, minimized, stepIndex]);

  // Listen for direct clicks on the highlighted sidebar nav item!
  useEffect(() => {
    if (!open || minimized || !step?.target) return;
    const el = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
    if (!el) return;

    const onTargetClick = () => {
      markVisited(step.id);
    };
    el.addEventListener("click", onTargetClick);
    return () => el.removeEventListener("click", onTargetClick);
  }, [open, minimized, step?.target, step?.id, markVisited]);

  // Measure the highlighted nav item bounding box.
  useEffect(() => {
    if (!open || minimized) {
      setSpot(null);
      return;
    }

    const measure = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
      if (!step?.target) {
        setSpot(null);
        return;
      }
      const el = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
      if (!el) {
        setSpot(null);
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        setSpot(null);
        return;
      }
      setSpot({
        top: Math.max(0, rect.top - 4),
        left: Math.max(0, rect.left - 4),
        width: rect.width + 8,
        height: rect.height + 8,
      });
    };

    if (step?.target) {
      const el = document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`);
      el?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    measure();

    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, minimized, step?.target]);

  // Keyboard shortcuts while expanded.
  useEffect(() => {
    if (!open || minimized) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeTour();
      else if (e.key === "ArrowRight") next();
      else if (e.key === "ArrowLeft" && !isFirst) prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, minimized, closeTour, next, prev, isFirst]);

  const value = useMemo<RoleTourContextValue>(
    () => ({ startTour, isOpen: open }),
    [startTour, open],
  );

  const anchoredDesktop =
    spot !== null &&
    viewport.width >= 1024 &&
    spot.left + spot.width + 20 + CARD_WIDTH <= viewport.width - 16;

  const cardStyle: CSSProperties | undefined =
    anchoredDesktop && spot
      ? {
          position: "fixed",
          left: spot.left + spot.width + 18,
          top: Math.max(
            16,
            Math.min(spot.top - 20, viewport.height - CARD_ESTIMATED_HEIGHT - 16),
          ),
          width: CARD_WIDTH,
        }
      : undefined;

  const arrowTop =
    anchoredDesktop && spot && cardStyle && typeof cardStyle.top === "number"
      ? Math.max(24, Math.min(spot.top + spot.height / 2 - cardStyle.top, CARD_ESTIMATED_HEIGHT - 36))
      : 36;

  const currentPath = typeof window !== "undefined" ? window.location.pathname : "";
  const alreadyOnRoute =
    !!step?.route && (currentPath === step.route || currentPath.endsWith(step.route));

  return (
    <RoleTourContext.Provider value={value}>
      {children}

      {/* Minimized floating pill so users can test the page freely and resume anytime */}
      {open && minimized && step && (
        <div className="fixed right-4 bottom-24 z-50 flex items-center gap-1.5 rounded-full border border-ball/40 bg-court-raised/95 p-1.5 pl-3.5 shadow-[0_16px_40px_rgba(0,0,0,0.6)] backdrop-blur-md lg:right-6 lg:bottom-6">
          <button
            type="button"
            onClick={() => setMinimized(false)}
            className="inline-flex items-center gap-2 text-xs font-semibold text-line transition-colors hover:text-accent"
          >
            <Play className="size-3.5 fill-ball text-accent" aria-hidden />
            <span>
              Resume {tour.roleLabel} ({stepIndex + 1}/{tour.steps.length})
            </span>
          </button>
          <button
            type="button"
            onClick={closeTour}
            aria-label="End tour"
            className="grid size-7 place-items-center rounded-full text-line-dim transition-colors hover:bg-court-surface hover:text-line"
          >
            <X className="size-3.5" aria-hidden />
          </button>
        </div>
      )}

      {open && !minimized && step && (
        <div
          className={cn(
            "pointer-events-none fixed inset-0 z-50",
            !anchoredDesktop && "flex items-end justify-center p-3 sm:items-center sm:p-4",
          )}
          role="dialog"
          aria-modal="true"
          aria-label={`${tour.roleLabel}: ${step.title}`}
        >
          {/* 4-panel click-through scrim around the spotlight so the highlighted nav item is directly clickable */}
          {spot ? (
            <>
              <div
                aria-hidden
                onClick={() => setMinimized(true)}
                className="pointer-events-auto fixed top-0 right-0 left-0 bg-court-deep/65 transition-all duration-200"
                style={{ height: spot.top }}
              />
              <div
                aria-hidden
                onClick={() => setMinimized(true)}
                className="pointer-events-auto fixed right-0 bottom-0 left-0 bg-court-deep/65 transition-all duration-200"
                style={{ top: spot.top + spot.height }}
              />
              <div
                aria-hidden
                onClick={() => setMinimized(true)}
                className="pointer-events-auto fixed left-0 bg-court-deep/65 transition-all duration-200"
                style={{ top: spot.top, height: spot.height, width: spot.left }}
              />
              <div
                aria-hidden
                onClick={() => setMinimized(true)}
                className="pointer-events-auto fixed right-0 bg-court-deep/65 transition-all duration-200"
                style={{
                  top: spot.top,
                  height: spot.height,
                  left: spot.left + spot.width,
                }}
              />
              {/* Pulsing interactive target ring (pointer-events-none so clicks pass right through to the nav item) */}
              <div
                aria-hidden
                className="pointer-events-none fixed z-50 rounded-xl border-2 border-ball ring-4 ring-ball/20 transition-all duration-200"
                style={{
                  top: spot.top,
                  left: spot.left,
                  width: spot.width,
                  height: spot.height,
                }}
              />
            </>
          ) : (
            <div
              aria-hidden
              onClick={() => setMinimized(true)}
              className="pointer-events-auto fixed inset-0 bg-court-deep/70 backdrop-blur-[2px]"
            />
          )}

          {/* Interactive tour card */}
          <div
            ref={cardRef}
            tabIndex={-1}
            style={cardStyle}
            className={cn(
              "pointer-events-auto relative z-50 w-full max-w-md rounded-2xl border border-line/20 bg-court-raised p-5 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.7)] transition-[top,left] duration-200 focus:outline-none sm:p-6",
              anchoredDesktop && "max-w-none",
            )}
          >
            {anchoredDesktop && (
              <span
                aria-hidden
                style={{ top: arrowTop }}
                className="absolute -left-2 size-4 -translate-y-1/2 rotate-45 border-b border-l border-line/20 bg-court-raised"
              />
            )}

            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-ball/30 bg-ball/12 px-2.5 py-1 text-[0.65rem] font-bold tracking-[0.14em] text-accent uppercase">
                <Compass className="size-3.5" aria-hidden />
                {tour.roleLabel}
              </span>
              <div className="flex items-center gap-1">
                <span className="mr-1 text-xs font-semibold text-line-dim tabular-nums">
                  {stepIndex + 1} / {tour.steps.length}
                </span>
                <button
                  type="button"
                  onClick={() => setMinimized(true)}
                  aria-label="Pause and explore page"
                  title="Pause & explore this page"
                  className="grid size-7 place-items-center rounded-full text-line-dim transition-colors hover:bg-court-surface hover:text-line"
                >
                  <Minimize2 className="size-3.5" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={closeTour}
                  aria-label="Close tour guide"
                  title="Close tour"
                  className="grid size-7 place-items-center rounded-full text-line-dim transition-colors hover:bg-court-surface hover:text-line"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            </div>

            <h2 className="mt-4 text-lg font-extrabold tracking-[-0.02em] text-line sm:text-xl">
              {step.title}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-line-dim">{step.body}</p>

            {step.tip && (
              <div className="mt-3.5 flex items-start gap-2 rounded-xl border border-line/10 bg-court-deep/45 px-3 py-2.5 text-xs leading-relaxed text-line-dim">
                <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden />
                <span>{step.tip}</span>
              </div>
            )}

            {/* Interactive action row: click highlighted item, open page, or pause & try */}
            <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
              {step.route && onNavigate && (
                alreadyOnRoute ? (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-success">
                    <Check className="size-3.5" aria-hidden />
                    Viewing this page
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      markVisited(step.id);
                      onNavigate(step.route!);
                    }}
                    className="inline-flex items-center gap-1.5 font-semibold text-accent underline-offset-4 hover:underline"
                  >
                    <ExternalLink className="size-3.5" aria-hidden />
                    {step.actionLabel ?? "Open this page"}
                  </button>
                )
              )}
              {spot && (
                <button
                  type="button"
                  onClick={() => setMinimized(true)}
                  className="inline-flex items-center gap-1 font-semibold text-line-dim transition-colors hover:text-line"
                >
                  <MousePointerClick className="size-3.5" aria-hidden />
                  Try this page
                </button>
              )}
            </div>

            {/* Follow-along toggle + clickable step dots */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5" role="tablist" aria-label="Tour steps">
                {tour.steps.map((s, idx) => {
                  const isCurrent = idx === stepIndex;
                  const isExplored = visited.has(s.id);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={isCurrent}
                      aria-label={`Step ${idx + 1}: ${s.title}`}
                      onClick={() => goToStep(idx)}
                      className={cn(
                        "h-2 rounded-full transition-all",
                        isCurrent
                          ? "w-6 bg-ball"
                          : isExplored
                            ? "w-2 bg-field hover:bg-field/80"
                            : "w-2 bg-line/20 hover:bg-line/40",
                      )}
                    />
                  );
                })}
              </div>

              {onNavigate && (
                <label className="flex cursor-pointer items-center gap-1.5 text-[0.68rem] font-medium text-line-dim select-none">
                  <input
                    type="checkbox"
                    checked={autoFollow}
                    onChange={(e) => setAutoFollow(e.target.checked)}
                    className="size-3.5 rounded accent-[var(--color-ball)]"
                  />
                  Auto-open pages
                </label>
              )}
            </div>

            {isLast && (
              <p className="mt-3 text-xs font-medium text-success">
                {visited.size} of {tour.steps.length} sections explored. You can replay this guide anytime
                from the sidebar.
              </p>
            )}

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-line/10 pt-4">
              <Button size="sm" variant="ghost" onClick={closeTour}>
                Skip tour
              </Button>
              <div className="flex items-center gap-2">
                {!isFirst && (
                  <Button size="sm" variant="secondary" onClick={prev}>
                    <ArrowLeft className="size-3.5" aria-hidden />
                    Back
                  </Button>
                )}
                <Button size="sm" variant="primary" onClick={next}>
                  {isLast ? "Finish" : "Next"}
                  {!isLast && <ArrowRight className="size-3.5" aria-hidden />}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </RoleTourContext.Provider>
  );
}

/** Button to start or replay the current role's tour guide on demand. */
export function TourTriggerButton({
  compact = false,
  className,
}: {
  compact?: boolean;
  className?: string;
}) {
  const { startTour } = useRoleTour();

  if (compact) {
    return (
      <button
        type="button"
        onClick={startTour}
        aria-label="Open tour guide"
        title="Tour guide"
        className={cn(
          "grid size-9 place-items-center rounded-full border border-line/15 bg-court-raised/50 text-line-dim transition-colors hover:border-ball/40 hover:text-accent",
          className,
        )}
      >
        <Compass className="size-4" aria-hidden />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={startTour}
      className={cn(
        "flex h-9 w-full items-center justify-center gap-2 rounded-xl border border-line/12 bg-court-deep/30 px-3 text-xs font-semibold text-line-dim transition-colors hover:border-ball/35 hover:bg-ball/8 hover:text-accent",
        className,
      )}
    >
      <Compass className="size-3.5" aria-hidden />
      Tour guide
    </button>
  );
}
