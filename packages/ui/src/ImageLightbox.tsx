import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Maximize2, Minimize2, X } from "lucide-react";
import { cn } from "./cn";
import { CourtMark, LogoBall, Wordmark } from "./Wordmark";

export interface ImageLightboxItem {
  src: string;
  alt?: string;
  label?: string;
  shape?: "circle" | "frame";
}

interface ImageLightboxContextValue {
  openImage: (item: ImageLightboxItem) => void;
  closeImage: () => void;
}

const ImageLightboxContext = createContext<ImageLightboxContextValue>({
  openImage: () => {},
  closeImage: () => {},
});

export function useImageLightbox() {
  return useContext(ImageLightboxContext);
}

const IGNORED_SRC = /\/(brand\/logo|favicon|icons\/|splash\/)/i;

function shouldIgnoreImage(img: HTMLImageElement): boolean {
  if (!img.currentSrc && !img.src) return true;
  if (img.dataset.noPreview === "true") return true;
  if (img.closest("dialog")) return true;
  const src = img.currentSrc || img.src;
  if (IGNORED_SRC.test(src)) return true;

  const rect = img.getBoundingClientRect();
  if (rect.width < 28 && rect.height < 28) return true;

  const explicit = img.dataset.preview === "true";
  const interactiveParent = img.closest("a, button, label, [role='radio'], [role='option']");
  if (interactiveParent) {
    // Never hijack navigation links, radio cards, or buttons that already handle clicks.
    if (!explicit) return true;
    if (interactiveParent.matches("a, [role='radio'], [role='option'], label")) return true;
    // Allow explicit preview images only if not inside another dedicated action button.
    if (interactiveParent.matches("button")) return true;
  }

  return false;
}

/**
 * Global provider that makes content images (profile avatars, covers, court photos,
 * club logos, receipts, ads) clickable and viewable in the CourtFlex Official Frame modal.
 */
export function ImageLightboxProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<ImageLightboxItem | null>(null);

  const openImage = useCallback((next: ImageLightboxItem) => {
    setItem(next);
  }, []);

  const closeImage = useCallback(() => {
    setItem(null);
  }, []);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) {
        return;
      }
      const target = event.target;
      if (!(target instanceof HTMLImageElement)) return;
      if (shouldIgnoreImage(target)) return;

      const src = target.currentSrc || target.src;
      const shape = target.dataset.previewShape === "circle" ? "circle" : "frame";
      const label =
        target.dataset.previewLabel ||
        (shape === "circle" ? "Profile avatar" : "CourtFlex photo");
      const alt = target.dataset.previewTitle || target.alt || label;

      event.preventDefault();
      event.stopPropagation();
      setItem({ src, alt, label, shape });
    };

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return (
    <ImageLightboxContext.Provider value={{ openImage, closeImage }}>
      {children}
      <CourtFlexImageModal item={item} onClose={closeImage} />
    </ImageLightboxContext.Provider>
  );
}

function CourtFlexImageModal({
  item,
  onClose,
}: {
  item: ImageLightboxItem | null;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (item && !dialog.open) {
      setZoomed(false);
      dialog.showModal();
    }
    if (!item && dialog.open) {
      dialog.close();
    }
  }, [item]);

  const isCircle = item?.shape === "circle";

  return (
    // Clicking the backdrop closes the lightbox; Escape is handled by onCancel.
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
        "m-auto max-h-[94dvh] max-w-none overflow-hidden rounded-[2rem] border border-ball/30 bg-court-surface p-0 text-line shadow-[0_40px_120px_-30px_rgb(0_0_0/0.95)] backdrop:bg-scrim/85 backdrop:backdrop-blur-md",
        "[background:var(--panel-bg)]",
        isCircle ? "w-[min(92vw,28rem)]" : "w-[min(94vw,56rem)]",
      )}
    >
      {item && (
        <div className="relative flex max-h-[94dvh] flex-col overflow-hidden rounded-[2rem]">
          <LightboxCourtGlow />
          <header className="relative z-10 flex shrink-0 items-center justify-between gap-3 border-b border-line/10 px-4 py-3.5 sm:px-5 sm:py-4">
            <Wordmark size="sm" />
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-ball/25 bg-ball/10 px-2.5 py-1 text-[0.62rem] font-bold tracking-[0.14em] text-accent uppercase">
                <span className="size-1.5 rounded-full bg-ball" aria-hidden />
                {item.label ?? "Photo"}
              </span>
              {!isCircle && (
                <button
                  type="button"
                  onClick={() => setZoomed((z) => !z)}
                  className="grid size-9 place-items-center rounded-full text-line-dim transition-colors hover:bg-court-raised hover:text-line"
                  aria-label={zoomed ? "Fit to frame" : "Zoom image"}
                  title={zoomed ? "Fit to frame" : "Zoom image"}
                >
                  {zoomed ? <Minimize2 className="size-4" aria-hidden /> : <Maximize2 className="size-4" aria-hidden />}
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="-mr-1 grid size-9 place-items-center rounded-full text-line-dim transition-colors hover:bg-court-raised hover:text-line"
                aria-label="Close image viewer"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
          </header>

          <div className="relative z-10 flex min-h-0 flex-1 flex-col items-center justify-center overflow-auto px-4 py-6 sm:px-6 sm:py-7">
            {isCircle ? (
              <div className="relative">
                <span
                  aria-hidden
                  className="absolute -inset-2 rounded-full bg-[conic-gradient(from_150deg,rgb(5_150_105/0.6),rgb(13_148_136/0.4),transparent_72%)] opacity-80 blur-[2px]"
                />
                <div className="relative grid size-52 place-items-center overflow-hidden rounded-full border border-ball/35 bg-linear-to-br from-court-raised to-court-outer p-1.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.1)] sm:size-64">
                  <span className="grid size-full place-items-center overflow-hidden rounded-full">
                    <img
                      src={item.src}
                      alt={item.alt ?? "Profile avatar"}
                      data-no-preview="true"
                      className="size-full object-cover"
                    />
                  </span>
                </div>
                <LogoBall
                  className="absolute -right-1 -bottom-1 size-9 drop-shadow-[0_6px_14px_rgb(0_0_0/0.55)]"
                  label=""
                />
              </div>
            ) : (
              <div className="relative w-full">
                <div className="relative overflow-hidden rounded-2xl border border-ball/30 bg-court-deep/75 p-1.5 shadow-[0_24px_60px_-24px_rgb(0_0_0/0.85)]">
                  <div className="overflow-auto rounded-xl bg-court-deep/90">
                    <button
                      type="button"
                      onClick={() => setZoomed((z) => !z)}
                      aria-label={zoomed ? "Zoom out" : "Zoom in"}
                      className="block w-full bg-transparent p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ball"
                    >
                      <img
                        src={item.src}
                        alt={item.alt ?? "CourtFlex preview"}
                        data-no-preview="true"
                        className={cn(
                          "mx-auto block transition-transform duration-200",
                          zoomed
                            ? "max-h-none w-auto max-w-none cursor-zoom-out"
                            : "max-h-[66dvh] w-full cursor-zoom-in object-contain",
                        )}
                      />
                    </button>
                  </div>
                </div>
                <LogoBall
                  className="pointer-events-none absolute -right-2 -bottom-2 size-9 drop-shadow-[0_6px_14px_rgb(0_0_0/0.65)]"
                  label=""
                />
              </div>
            )}

            <div className="mt-5 text-center">
              <h2 id={titleId} className="text-base leading-tight font-bold tracking-[-0.015em] sm:text-lg">
                {item.alt || item.label || "CourtFlex"}
              </h2>
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-line/12 bg-court-deep/40 px-3 py-1 text-[0.62rem] font-bold tracking-[0.14em] text-line-dim uppercase">
                <CourtMark className="h-2.5 text-accent/85" />
                CourtFlex Official Frame
              </p>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}

function LightboxCourtGlow() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 60 30"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 size-full text-line/[0.045]"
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
