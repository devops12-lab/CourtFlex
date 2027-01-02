import { type RefObject, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button } from "@courtflex/ui";
import { finder, isShown, targetsOf } from "./find-targets";
import type { GuideStep } from "./types";

const CONTROLS = "input, select, textarea, button";
const isOff = (els: Element[]) => {
  const controls = els.flatMap((el) =>
    el.matches(CONTROLS) ? [el] : [...el.querySelectorAll(CONTROLS)].filter(isShown),
  );
  return controls.length > 0 && controls.every((c) => c.matches(":disabled"));
};

interface Spot {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** Around every field of the step, measured in the window. */
function spotOf(els: Element[]): Spot {
  const boxes = els.map((el) => {
    if (!el.matches("h1, h2")) return el.getBoundingClientRect();
    // A title is as wide as the page, so go by its words.
    const words = document.createRange();
    words.selectNodeContents(el);
    return words.getBoundingClientRect?.() ?? el.getBoundingClientRect();
  });
  const top = Math.min(...boxes.map((b) => b.top));
  const left = Math.min(...boxes.map((b) => b.left));
  return {
    top,
    left,
    width: Math.max(...boxes.map((b) => b.right)) - left,
    height: Math.max(...boxes.map((b) => b.bottom)) - top,
  };
}

const GAP = 14;
const EDGE = 12;
/** Below the page's fixed header. */
const HEADER = 84;

/** Beside the field where there is room, else at the end of the window it doesn't cover. */
function placeCard(spot: Spot, card: { width: number; height: number }) {
  const { innerWidth: w, innerHeight: h } = window;
  if (w < 640) {
    // Phones keep their menu at the bottom reachable.
    return spot.top + spot.height / 2 > h * 0.55
      ? { left: EDGE, top: EDGE }
      : { left: EDGE, top: h - card.height - 88 };
  }
  const level = Math.min(Math.max(spot.top, HEADER), h - card.height - EDGE);
  const right = spot.left + spot.width + GAP;
  if (right + card.width + EDGE <= w) return { left: right, top: level };
  const left = spot.left - GAP - card.width;
  if (left >= EDGE) return { left, top: level };
  const across = Math.min(Math.max(spot.left, EDGE), w - card.width - EDGE);
  const below = spot.top + spot.height + GAP;
  if (below + card.height + EDGE <= h) return { left: across, top: below };
  const above = spot.top - GAP - card.height;
  if (above >= EDGE) return { left: across, top: above };
  // Too big to stand beside: the corner that hides the least of it.
  const hidden = (at: { left: number; top: number }) =>
    Math.max(0, Math.min(at.left + card.width, right) - Math.max(at.left, spot.left - GAP)) *
    Math.max(0, Math.min(at.top + card.height, below) - Math.max(at.top, spot.top - GAP));
  return [w - card.width - EDGE, EDGE]
    .flatMap((x) => [h - card.height - EDGE, HEADER].map((y) => ({ left: x, top: y })))
    .reduce((best, at) => (hidden(at) < hidden(best) ? at : best));
}

const sameList = (a: number[], b: number[]) => a.length === b.length && a.every((n, i) => n === b[i]);

/** The open side panel, which covers the page. */
const topSheet = () => [...document.querySelectorAll<HTMLDialogElement>("dialog[open]")].at(-1);

/**
 * Walks past the real parts of the page, or of one side panel. It only explains: it never fills
 * in or presses anything.
 */
export function GuideTour({
  steps,
  note,
  sheet,
  onClose,
}: {
  steps: GuideStep[];
  /** Said after the count, such as "in this step". */
  note?: string;
  /** The side panel to explain, instead of the page. */
  sheet?: HTMLDialogElement;
  onClose: () => void;
}) {
  const root: HTMLElement = sheet ?? document.body;
  // Which steps this page can show now. The form and the tabs change it while the guide is open.
  const [present, setPresent] = useState<number[]>([]);
  const [at, setAt] = useState<number | null>(null);
  const [off, setOff] = useState(false);
  const [aside, setAside] = useState(false);
  const ringRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    let before: number[] = [];
    const look = () => {
      if (sheet && !sheet.open) return onClose();
      const find = finder(root);
      const now = steps.flatMap((step, i) => (targetsOf(step, find).length ? [i] : []));
      setPresent((was) => (sameList(was, now) ? was : now));
      const fresh = now.find((i) => !before.includes(i));
      before = now;
      // Something new on the page, such as the form's next step, is where the guide goes when
      // it was waiting for that, or when what it pointed at is gone.
      setAt((was) => {
        if (was === null || !now.includes(was))
          return fresh ?? now.find((i) => i > (was ?? -1)) ?? now[0] ?? was;
        return steps[was]?.wait && fresh !== undefined ? fresh : was;
      });
      setAside(topSheet() !== sheet);
    };
    look();
    const watcher = new MutationObserver(look);
    watcher.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["open", "disabled", "data-guide"],
    });
    return () => watcher.disconnect();
  }, [steps, root, sheet, onClose]);

  const step = at === null ? undefined : steps[at];

  // The field comes into view once, then the ring and the card stay with it.
  useEffect(() => {
    if (!step) return;
    const els = targetsOf(step, finder(root));
    if (!els.length) return;
    if (sheet) {
      els[0]!.scrollIntoView({ block: "center" });
      return;
    }
    const spot = spotOf(els);
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const room = window.innerHeight - HEADER;
    const aim =
      window.innerWidth < 640 || spot.height > room * 0.6 ? HEADER + 8 : HEADER + (room - spot.height) / 2;
    window.scrollBy?.({ top: spot.top - aim, behavior: calm ? "auto" : "smooth" });
  }, [step, root, sheet]);

  useFollow(step, root, ringRef, cardRef, setOff, aside);

  useEffect(() => {
    cardRef.current?.focus({ preventScroll: true });
    if (sheet) return;
    // On phones the card sits on the page, so leave room to scroll the last buttons clear of it.
    const { style } = document.body;
    const was = style.paddingBottom;
    if (window.innerWidth < 640) style.paddingBottom = "20rem";
    return () => {
      style.paddingBottom = was;
    };
  }, [sheet]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || topSheet() !== sheet) return;
      if (e.key === "Escape") {
        // Escape closes the guide first, and the panel under it the next time.
        e.preventDefault();
        onClose();
      }
      if (e.key === "F6" && step) {
        e.preventDefault();
        if (cardRef.current?.contains(document.activeElement)) {
          const el = targetsOf(step, finder(root))[0];
          (el?.matches(CONTROLS) ? (el as HTMLElement) : el?.querySelector<HTMLElement>(CONTROLS))?.focus();
        } else cardRef.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [step, root, sheet, onClose]);

  if (!step || at === null) return null;
  const place = present.indexOf(at);
  const next = present[place + 1];
  const back = present[place - 1];

  return createPortal(
    <div hidden={aside} data-guide-card>
      <div
        ref={ringRef}
        aria-hidden
        className="pointer-events-none fixed top-0 left-0 z-50 rounded-2xl border-2 border-ball shadow-[0_0_0_9999px_rgb(2_6_23/0.45)]"
      />
      <div
        ref={cardRef}
        role="dialog"
        aria-labelledby={`${id}-title`}
        aria-describedby={`${id}-body`}
        tabIndex={-1}
        className="fixed top-0 left-0 z-50 flex max-h-[60dvh] w-[calc(100vw-1.5rem)] flex-col rounded-2xl border border-line/20 bg-court-surface text-line shadow-[0_24px_60px_-20px_rgb(0_0_0/0.8)] outline-none sm:w-80"
      >
        <div className="flex items-start justify-between gap-3 px-4 pt-3.5">
          <p className="pt-1 text-xs font-semibold text-line-dim tabular-nums">
            {place + 1} of {present.length}
            {note && ` ${note}`}
          </p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close the guide"
            className="-mt-0.5 -mr-1.5 grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-line-dim hover:bg-court-raised hover:text-line"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        <div aria-live="polite" className="min-h-0 overflow-y-auto px-4 pb-1">
          <h2 id={`${id}-title`} className="font-bold tracking-[-0.01em]">
            {step.title}
          </h2>
          <div id={`${id}-body`} className="mt-1 text-sm leading-relaxed">
            <p>{step.body}</p>
            {off && step.off ? (
              <p className="mt-2 rounded-xl border border-signal-amber/45 bg-signal-amber/8 px-3 py-2">
                {step.off}
              </p>
            ) : (
              step.example && (
                <p className="mt-2 text-line-dim">
                  <span className="font-semibold text-line">Example: </span>
                  {step.example}
                </p>
              )
            )}
          </div>
          <p className="sr-only">Press F6 to move between this guide and the page.</p>
        </div>
        <div className="flex items-center justify-between gap-2 px-4 pt-2.5 pb-3.5">
          <Button size="sm" variant="ghost" disabled={back === undefined} onClick={() => setAt(back!)}>
            Back
          </Button>
          {step.wait && next === undefined ? (
            <p className="text-right text-xs font-semibold text-accent">{step.wait}</p>
          ) : (
            <Button
              size="sm"
              variant="primary"
              onClick={() => (next === undefined ? onClose() : setAt(next))}
            >
              {next === undefined ? "Done" : "Next"}
            </Button>
          )}
        </div>
      </div>
    </div>,
    root,
  );
}

/** Keeps the ring and the card on the field while the page scrolls, grows or changes. */
function useFollow(
  step: GuideStep | undefined,
  root: Element,
  ringRef: RefObject<HTMLDivElement | null>,
  cardRef: RefObject<HTMLDivElement | null>,
  setOff: (off: boolean) => void,
  aside: boolean,
) {
  useLayoutEffect(() => {
    if (!step || aside) return;
    let frame = 0;
    let last = "";
    let els: Element[] = [];
    const follow = () => {
      frame = requestAnimationFrame(follow);
      const ring = ringRef.current;
      const card = cardRef.current;
      if (!els.length || !els.every((el) => el.isConnected && isShown(el)))
        els = targetsOf(step, finder(root));
      if (!ring || !card || !els.length) return;
      setOff(isOff(els));
      const spot = spotOf(els);
      const size = { width: card.offsetWidth, height: card.offsetHeight };
      const key = [
        ...Object.values(spot),
        size.width,
        size.height,
        window.innerWidth,
        window.innerHeight,
      ].join();
      if (key === last) return;
      last = key;
      ring.style.transform = `translate(${spot.left - 6}px, ${spot.top - 6}px)`;
      ring.style.width = `${spot.width + 12}px`;
      ring.style.height = `${spot.height + 12}px`;
      const { left, top } = placeCard(spot, size);
      card.style.transform = `translate(${left}px, ${top}px)`;
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, [step, root, ringRef, cardRef, setOff, aside]);
}
