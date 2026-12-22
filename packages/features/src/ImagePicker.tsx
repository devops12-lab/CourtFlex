import { useId, useRef, useState, type DragEvent } from "react";
import { ImageUp, Trash2, Upload } from "lucide-react";
import { cn } from "@courtflex/ui";

const MAX_BYTES = 1_000_000;
const TYPES = ["image/png", "image/jpeg", "image/webp"];

/** Read back the cap in the same unit the hint uses: KB under 1 MB, MB above. */
const limit = (bytes: number) =>
  bytes < 1_000_000 ? `${Math.round(bytes / 1_000)} KB` : `${Math.round(bytes / 1_000_000)} MB`;

/**
 * Responsive, drag-and-drop image picker for logos, covers, and profile photos.
 * Emits a preview data URL and, when the caller needs it, the original File for multipart upload.
 */
export function ImagePicker({
  label,
  hint,
  value,
  onChange,
  onFile,
  shape = "square",
  disabled,
  error,
  maxBytes = MAX_BYTES,
}: {
  label: string;
  hint?: string;
  value: string | null;
  onChange: (dataUrl: string | null) => void;
  /** The picked file, for callers that upload it instead of saving inline. */
  onFile?: (file: File | null) => void;
  shape?: "square" | "wide" | "circle";
  disabled?: boolean;
  error?: string;
  /** Largest file accepted. 1 MB by default; receipts allow 5 MB, QR codes 500 KB. */
  maxBytes?: number;
}) {
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const message = problem ?? error;
  const isWide = shape === "wide";

  const handleFile = (file: File | undefined) => {
    if (!file || disabled) return;
    if (!TYPES.includes(file.type)) {
      setProblem("Use a PNG, JPG or WebP image.");
      return;
    }
    if (file.size > maxBytes) {
      setProblem(`That image is over ${limit(maxBytes)}. Use a smaller one.`);
      return;
    }
    setProblem(null);
    onFile?.(file);
    const reader = new FileReader();
    reader.onload = () => onChange(String(reader.result));
    reader.readAsDataURL(file);
  };

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    if (disabled) return;
    handleFile(e.dataTransfer.files?.[0]);
  };

  const openPicker = () => {
    if (!disabled) inputRef.current?.click();
  };

  const remove = () => {
    setProblem(null);
    onChange(null);
    onFile?.(null);
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-line" id={`${id}-label`}>
          {label}
        </span>
        <span className="text-[0.7rem] font-medium text-line-dim">
          PNG, JPG, WebP · max {limit(maxBytes)}
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={TYPES.join(",")}
        className="sr-only"
        aria-labelledby={`${id}-label`}
        disabled={disabled}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          handleFile(file);
        }}
      />

      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "rounded-2xl border p-3.5 transition-colors sm:p-4",
          dragging
            ? "border-ball bg-ball/8"
            : message
              ? "border-signal-red/50 bg-signal-red/5"
              : "border-line-faint bg-court-surface/65",
          disabled && "opacity-60",
        )}
      >
        <div
          className={cn(
            "flex gap-3.5",
            isWide ? "flex-col" : "flex-col items-start min-[360px]:flex-row min-[360px]:items-center",
          )}
        >
          {/* Interactive preview / dropzone */}
          <button
            type="button"
            disabled={disabled}
            onClick={openPicker}
            aria-label={value ? `Replace ${label.toLowerCase()}` : `Upload ${label.toLowerCase()}`}
            className={cn(
              "group relative grid shrink-0 cursor-pointer place-items-center overflow-hidden border border-dashed border-line-faint bg-court-deep/65 transition-colors hover:border-ball/55 focus-visible:outline-2 focus-visible:outline-ball disabled:cursor-not-allowed",
              isWide ? "h-28 w-full rounded-xl sm:h-32" : "size-20 rounded-xl",
              shape === "circle" && "rounded-full",
            )}
          >
            {value ? (
              <>
                <img src={value} alt="" className="size-full object-cover" />
                {!disabled && (
                  <span className="absolute inset-0 grid place-items-center bg-scrim/55 opacity-0 transition-opacity group-hover:opacity-100">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-court-surface/95 px-3 py-1 text-xs font-semibold text-line shadow-sm">
                      <Upload className="size-3.5 text-accent" aria-hidden />
                      Replace
                    </span>
                  </span>
                )}
              </>
            ) : (
              <div className="flex flex-col items-center gap-1.5 px-3 text-center">
                <span className="grid size-9 place-items-center rounded-full bg-ball/12 text-accent transition-transform group-hover:scale-105">
                  <ImageUp className="size-4.5" aria-hidden />
                </span>
                {isWide && (
                  <span className="text-xs font-medium text-line-dim">
                    Tap or drag a banner image here
                  </span>
                )}
              </div>
            )}
          </button>

          {/* Actions */}
          <div
            className={cn(
              "flex min-w-0 flex-1 flex-wrap items-center gap-2",
              isWide ? "justify-between" : "flex-col items-start min-[360px]:items-start",
            )}
          >
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={disabled}
                onClick={openPicker}
                className={cn(
                  "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-line-faint bg-court-raised/70 px-4 text-xs font-semibold whitespace-nowrap text-line transition-colors hover:border-ball/45 hover:bg-court-raised focus-visible:outline-2 focus-visible:outline-ball disabled:pointer-events-none disabled:opacity-50",
                )}
              >
                <Upload className="size-3.5 shrink-0 text-accent" aria-hidden />
                {value ? "Replace image" : "Upload image"}
              </button>
              {value && !disabled && (
                <button
                  type="button"
                  onClick={remove}
                  className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-transparent px-3 text-xs font-semibold whitespace-nowrap text-line-dim transition-colors hover:border-signal-red/35 hover:bg-signal-red/10 hover:text-signal-red"
                >
                  <Trash2 className="size-3.5 shrink-0" aria-hidden />
                  Remove
                </button>
              )}
            </div>
            {hint && !message && (
              <p className="text-xs leading-relaxed text-line-dim">{hint}</p>
            )}
          </div>
        </div>
      </div>

      {message && <p className="text-xs font-medium text-signal-red">{message}</p>}
    </div>
  );
}
