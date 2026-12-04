import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "./cn";
import { CourtMark, LogoBall, Wordmark } from "./Wordmark";

/**
 * A centred lightbox for a person's avatar, in a CourtFlex frame. The caller
 * supplies the photo and the fallback artwork so every app keeps its own
 * illustrated/initials look. Built on <dialog>, so Escape, focus trapping and
 * the backdrop come from the browser.
 */
export function AvatarPreview({
  open,
  onClose,
  name,
  src,
  fallback,
  label = "CourtFlex profile",
}: {
  open: boolean;
  onClose: () => void;
  name: string;
  src?: string | null;
  fallback?: ReactNode;
  label?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    // Clicking the backdrop closes the preview; Escape is handled by onCancel.
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-labelledby={titleId}
      className={cn(
        "m-auto max-h-[92dvh] w-[min(92vw,27rem)] max-w-none overflow-y-auto rounded-[2rem] border border-ball/25 bg-court-surface p-0 text-line shadow-[0_40px_120px_-30px_rgb(0_0_0/0.95)] backdrop:bg-scrim/80 backdrop:backdrop-blur-md",
        "[background:var(--panel-bg)]",
      )}
    >
      {open && (
        <div className="relative overflow-hidden rounded-[2rem]">
          <PreviewCourtGlow />
          <header className="relative z-10 flex items-center justify-between gap-3 border-b border-line/10 px-5 py-4">
            <Wordmark size="sm" />
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-ball/25 bg-ball/8 px-2.5 py-1 text-[0.6rem] font-bold tracking-[0.14em] text-accent uppercase">
                <span className="size-1.5 rounded-full bg-ball" aria-hidden />
                Avatar
              </span>
              <button
                type="button"
                onClick={onClose}
                className="-mr-1.5 grid size-9 place-items-center rounded-full text-line-dim transition-colors hover:bg-court-raised hover:text-line"
                aria-label="Close avatar preview"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
          </header>

          <div className="relative z-10 flex flex-col items-center px-6 pt-8 pb-7">
            <div className="relative">
              <span
                aria-hidden
                className="absolute -inset-2 rounded-full bg-[conic-gradient(from_150deg,rgb(252_191_14/0.55),rgb(0_210_154/0.35),transparent_70%)] opacity-70 blur-[2px]"
              />
              <div className="relative grid size-48 place-items-center overflow-hidden rounded-full border border-line/25 bg-linear-to-br from-court-raised to-court-outer p-1.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.08)] sm:size-60">
                <span className="grid size-full place-items-center overflow-hidden rounded-full">
                  {src ? (
                    <img src={src} alt={`${name}'s avatar`} className="size-full object-cover" />
                  ) : (
                    fallback
                  )}
                </span>
              </div>
              <LogoBall
                className="absolute -right-1 -bottom-1 size-9 drop-shadow-[0_6px_14px_rgb(0_0_0/0.55)]"
                label=""
              />
            </div>

            <div className="mt-6 text-center">
              <h2 id={titleId} className="text-xl leading-tight font-extrabold tracking-[-0.02em]">
                {name}
              </h2>
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-line/12 bg-court-deep/30 px-3 py-1 text-[0.62rem] font-bold tracking-[0.12em] text-line-dim uppercase">
                <CourtMark className="h-2.5 text-accent/80" /> {label}
              </p>
            </div>

            <p className="mt-5 text-[0.62rem] font-semibold tracking-[0.16em] text-line-dim/60 uppercase">
              CourtFlex
            </p>
          </div>
        </div>
      )}
    </dialog>
  );
}

function PreviewCourtGlow() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 60 30"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 size-full text-line/[0.05]"
    >
      <rect x="1" y="1" width="58" height="28" fill="none" stroke="currentColor" strokeWidth="1" />
      <line x1="19" y1="1" x2="19" y2="29" stroke="currentColor" strokeWidth="1" />
      <line x1="41" y1="1" x2="41" y2="29" stroke="currentColor" strokeWidth="1" />
      <line x1="1" y1="15" x2="19" y2="15" stroke="currentColor" strokeWidth="1" />
      <line x1="41" y1="15" x2="59" y2="15" stroke="currentColor" strokeWidth="1" />
      <line x1="30" y1="0" x2="30" y2="30" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}
