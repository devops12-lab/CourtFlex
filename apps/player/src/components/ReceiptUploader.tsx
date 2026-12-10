import { useId, useRef, useState, type DragEvent } from "react";
import { Check, CircleAlert, CircleCheck, ImageUp, LoaderCircle, X } from "lucide-react";
import { cn } from "@courtflex/ui";
import type { ReceiptUpload } from "../lib/use-receipt-upload";
import { RECEIPT_TYPES } from "../lib/use-receipt-upload";

/**
 * Pick the GCash or Maya screenshot and show what the phone reads from it.
 * The player sees the reference appear while the receipt is still previewing,
 * and a receipt with no readable text is called out before they send it.
 */
export function ReceiptUploader({
  upload,
  label = "Receipt screenshot",
  hint = "PNG, JPG or WebP, up to 5 MB. We read the reference for you.",
  compact = false,
  error,
}: {
  upload: ReceiptUpload;
  label?: string;
  hint?: string;
  /** A shorter preview, for the payment sheets and membership page. */
  compact?: boolean;
  error?: string;
}) {
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const unreadable = upload.status === "unreadable" && !upload.problem;
  const message = upload.problem ?? error;

  const drop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    upload.select(event.dataTransfer.files[0]);
  };

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={inputId} className="text-sm font-semibold text-line">
          {label}
        </label>
        <Status upload={upload} />
      </div>

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
        className={cn(
          "relative overflow-hidden rounded-2xl border transition-colors",
          dragging
            ? "border-ball/65 bg-ball/[0.07]"
            : upload.image
              ? "border-field/25 bg-court-deep/25"
              : "border-dashed border-line/20 bg-court-deep/25 hover:border-line/35 hover:bg-court-raised/20",
        )}
      >
        {upload.image ? (
          <>
            <div className="relative bg-white/95 p-2">
              <img
                src={upload.image}
                alt="Receipt preview"
                className={cn("mx-auto w-full rounded-xl object-contain", compact ? "max-h-52" : "max-h-64")}
              />
              {upload.busy && (
                <div className="absolute inset-0 grid place-items-center bg-court-deep/55 p-4 text-center backdrop-blur-[1px]">
                  <span className="rounded-full bg-court-deep/90 px-4 py-2 text-xs font-semibold text-line">
                    Reading the receipt…
                  </span>
                </div>
              )}
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-line/10 p-2.5">
              <span
                className={cn(
                  "flex min-w-0 items-center gap-1.5 text-xs font-semibold",
                  unreadable ? "text-signal-amber" : "text-success",
                )}
              >
                {unreadable ? (
                  <CircleAlert className="size-3.5 shrink-0" aria-hidden />
                ) : (
                  <Check className="size-3.5 shrink-0" aria-hidden />
                )}
                {unreadable ? "No text read" : "Receipt attached"}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex h-11 items-center rounded-full px-3 text-xs font-semibold text-line-dim hover:bg-court-raised hover:text-line"
                >
                  Replace
                </button>
                <button
                  type="button"
                  onClick={() => upload.reset()}
                  className="inline-flex size-11 items-center justify-center rounded-full text-line-dim hover:bg-court-raised hover:text-line"
                  aria-label="Remove receipt"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex w-full flex-col items-center justify-center gap-1 px-5 py-8 text-center"
          >
            <span className="grid size-12 place-items-center rounded-2xl border border-line/12 bg-court-raised/40 text-accent">
              <ImageUp className="size-5" aria-hidden />
            </span>
            <span className="mt-1 text-sm font-semibold">Upload payment screenshot</span>
            <span className="text-xs text-line-dim">Tap to choose, or drop an image here</span>
          </button>
        )}

        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={RECEIPT_TYPES.join(",")}
          className="sr-only"
          aria-label={label}
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? errorId : hintId}
          onChange={(event) => {
            upload.select(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>

      {message ? (
        <p id={errorId} className="text-sm text-signal-red">
          {message}
        </p>
      ) : unreadable ? (
        <p id={hintId} className="text-sm text-signal-amber">
          We couldn't read any text on this screenshot. Upload the full confirmation screen, not a crop or a
          photo of one.
        </p>
      ) : (
        <p id={hintId} className="text-xs text-line-dim">
          {hint}
        </p>
      )}
    </div>
  );
}

/** A one-line read-out of what the phone is doing with the screenshot. */
function Status({ upload }: { upload: ReceiptUpload }) {
  if (upload.status === "reading") {
    const percent = Math.round(upload.progress * 100);

    return (
      <span
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 text-[0.65rem] font-semibold text-line-dim"
      >
        <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
        Reading{percent > 0 ? ` ${percent}%` : "…"}
      </span>
    );
  }

  if (upload.detected && upload.reference === upload.detected) {
    return (
      <span className="inline-flex items-center gap-1 text-[0.65rem] font-semibold text-success">
        <CircleCheck className="size-3.5" aria-hidden />
        Reference filled in
      </span>
    );
  }

  if (upload.status === "unreadable") {
    return (
      <span className="inline-flex items-center gap-1 text-[0.65rem] font-semibold text-signal-amber">
        <CircleAlert className="size-3.5" aria-hidden />
        Check the screenshot
      </span>
    );
  }

  if (upload.image) {
    return (
      <span className="inline-flex items-center gap-1 text-[0.65rem] font-semibold text-success">
        <CircleCheck className="size-3.5" aria-hidden />
        Ready to send
      </span>
    );
  }

  return null;
}
