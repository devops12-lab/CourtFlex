import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "./cn";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** A wider side panel for scoreboards and other two-up content. */
  wide?: boolean;
  /** Names its "How it works" guide when the title changes, such as a person's name. */
  guide?: string;
}

/**
 * Side panel on wide screens, bottom sheet on phones. Built on <dialog> so
 * focus trapping, Escape and the backdrop come from the browser.
 */
export function Sheet({ open, onClose, title, description, children, footer, wide, guide }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    // Clicking the backdrop closes the sheet. Keyboard users close it with Escape (onCancel).
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={ref}
      // The browser reports a close a moment later. By then the page may have opened another
      // sheet, so only a close the page doesn't know about yet is passed on.
      onClose={() => {
        if (open) onClose();
      }}
      onCancel={(e) => {
        // A file picker inside the sheet sends its own "cancel" up here; only the sheet's own closes it.
        if (e.target !== ref.current) return;
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-labelledby={titleId}
      className={cn(
        "cf-sheet-enter m-0 max-w-none overflow-hidden bg-court-surface p-0 text-line backdrop:bg-scrim/75 backdrop:backdrop-blur-sm open:flex open:flex-col",
        "fixed inset-x-0 top-auto bottom-0 max-h-[90dvh] w-full rounded-t-[1.75rem] border-t border-line/20 shadow-[0_-24px_70px_-20px_rgb(0_0_0/0.92)]",
        "[background:var(--panel-bg)]",
        "sm:inset-y-0 sm:right-0 sm:left-auto sm:h-dvh sm:max-h-dvh sm:rounded-none sm:border-t-0 sm:border-l sm:border-line/20",
        wide ? "sm:w-[min(56rem,100vw)]" : "sm:w-[30rem]",
      )}
    >
      {open && (
        <>
          {/* Mobile grab handle */}
          <div className="flex shrink-0 justify-center pt-2.5 pb-1 sm:hidden" aria-hidden>
            <span className="h-1 w-10 rounded-full bg-line/20" />
          </div>
          <header className="flex shrink-0 items-start gap-3 border-b court-line px-5 pt-2.5 pb-3.5 sm:px-6 sm:pt-5 sm:pb-4">
            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="text-lg leading-tight font-expanded font-bold sm:text-xl">
                {title}
              </h2>
              {description && (
                <div className="mt-1 text-xs leading-relaxed text-line-dim sm:text-sm">{description}</div>
              )}
            </div>
            {/* The app puts "How it works" here when it has a guide for this panel. */}
            <div
              data-guide-slot={guide ?? title}
              className="flex h-11 shrink-0 items-center empty:hidden sm:h-9"
            />
            <button
              type="button"
              onClick={onClose}
              className="-mr-1.5 grid size-11 shrink-0 place-items-center rounded-full text-line-dim transition-colors hover:bg-court-raised hover:text-line sm:size-9"
              aria-label="Close"
            >
              <X className="size-5" aria-hidden />
            </button>
          </header>
          <div data-guide-question className="shrink-0 px-5 pt-4 empty:hidden sm:px-6" />
          {/* `relative` keeps visually hidden inputs inside this scroll area. Without it, focusing one
              (choosing a file does) scrolls the whole sheet and pushes its header out of reach. */}
          <div
            className={cn(
              "relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6 sm:py-5",
              !footer && "pb-[max(1.25rem,env(safe-area-inset-bottom))]",
            )}
          >
            {children}
          </div>
          {footer && (
            <footer className="shrink-0 border-t court-line bg-court-deep/45 px-5 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur sm:px-6 [&>div]:flex-wrap">
              {footer}
            </footer>
          )}
        </>
      )}
    </dialog>
  );
}
