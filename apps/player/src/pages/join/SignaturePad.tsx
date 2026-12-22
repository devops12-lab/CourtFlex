import { useEffect, useRef, useState } from "react";
import { Check, PenLine, RotateCcw } from "lucide-react";
import { cn } from "@courtflex/ui";

/**
 * Draw a signature with a finger, pen or mouse. Sends a PNG data URL after each
 * stroke, or null once cleared. People who can't draw use the typed option instead.
 */
export function SignaturePad({
  value,
  onChange,
  invalid,
  describedBy,
}: {
  value: string | null;
  onChange: (png: string | null) => void;
  invalid?: boolean;
  describedBy?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [inked, setInked] = useState(!!value);

  // Size the drawing surface to the element, sharp on high-density screens.
  useEffect(() => {
    const c = canvas.current!;
    const ratio = window.devicePixelRatio || 1;
    const { width, height } = c.getBoundingClientRect();
    c.width = Math.round(width * ratio);
    c.height = Math.round(height * ratio);
    const ctx = c.getContext("2d")!;
    ctx.scale(ratio, ratio);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = "#eef3f8";
    // Restore a signature drawn before the step was left and opened again.
    if (value) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, width, height);
      img.src = value;
    }
    // Only on mount: the value is the canvas's own output after that.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const point = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const start = (e: React.PointerEvent) => {
    canvas.current!.setPointerCapture(e.pointerId);
    drawing.current = true;
    last.current = point(e);
    const ctx = canvas.current!.getContext("2d")!;
    ctx.beginPath();
    ctx.arc(last.current.x, last.current.y, 1.2, 0, Math.PI * 2);
    ctx.fillStyle = "#eef3f8";
    ctx.fill();
  };

  const move = (e: React.PointerEvent) => {
    if (!drawing.current || !last.current) return;
    const p = point(e);
    const ctx = canvas.current!.getContext("2d")!;
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
  };

  const end = () => {
    if (!drawing.current) return;
    drawing.current = false;
    last.current = null;
    setInked(true);
    onChange(canvas.current!.toDataURL("image/png"));
  };

  const clear = () => {
    const c = canvas.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    setInked(false);
    onChange(null);
  };

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border bg-court-deep/50",
        invalid ? "border-signal-red/70" : "border-line/15",
      )}
    >
      <div className="flex items-center justify-between gap-3 border-b border-line/10 bg-court-surface/45 px-4 py-2.5">
        <span className="flex items-center gap-2 text-xs font-semibold text-line">
          <PenLine className="size-3.5 text-accent" aria-hidden />
          Signature pad
        </span>
        <div className="flex items-center gap-2">
          {inked && (
            <span className="inline-flex items-center gap-1 rounded-full border border-field/25 bg-field/[0.07] px-2 py-0.5 text-[0.62rem] font-semibold text-success">
              <Check className="size-3" aria-hidden />
              Signed
            </span>
          )}
          <button
            type="button"
            onClick={clear}
            disabled={!inked}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line/15 bg-court-raised/35 px-2.5 text-xs font-semibold text-line-dim transition hover:border-line/30 hover:text-line disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="size-3.5" aria-hidden />
            Clear signature
          </button>
        </div>
      </div>
      <div className="relative overflow-hidden bg-[radial-gradient(30rem_14rem_at_50%_120%,rgb(13_148_136/0.07),transparent_70%)]">
        <canvas
          ref={canvas}
          role="img"
          aria-label={inked ? "Your signature" : "Signature pad. Draw your signature with a finger or mouse."}
          aria-describedby={describedBy}
          className="block h-48 w-full cursor-crosshair touch-none sm:h-52"
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onPointerLeave={end}
        />
        {/* The signing line, like on paper. */}
        <span
          aria-hidden
          className="pointer-events-none absolute right-6 bottom-11 left-6 border-b border-dashed border-line-dim/50"
        />
        {!inked && (
          <span aria-hidden className="pointer-events-none absolute bottom-4 left-6 text-xs text-line-dim/80">
            Sign above the line
          </span>
        )}
      </div>
      <p className="border-t border-line/10 px-4 py-2.5 text-[0.65rem] leading-relaxed text-line-dim">
        Use your finger, a pen or your mouse. Your signature is sent with your application.
      </p>
    </div>
  );
}
