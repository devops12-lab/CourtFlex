import { forwardRef, type ButtonHTMLAttributes } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "./cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

const variants: Record<Variant, string> = {
  // Ball gold is reserved for the one action that matters on a screen.
  primary:
    "bg-linear-to-b from-ball-bright to-ball text-ball-ink shadow-[0_1px_0_rgb(255_255_255/0.4)_inset,0_10px_28px_-14px_rgb(252_191_14/0.6)] hover:brightness-105 hover:shadow-[0_1px_0_rgb(255_255_255/0.45)_inset,0_16px_34px_-14px_rgb(252_191_14/0.7)] disabled:from-line-faint disabled:to-line-faint disabled:text-line-dim disabled:shadow-none",
  secondary:
    "border border-line/25 bg-court-raised/45 text-line shadow-[0_1px_0_rgb(255_255_255/0.05)_inset] hover:border-line/40 hover:bg-court-raised disabled:border-line-faint disabled:text-line-dim",
  ghost:
    "text-line-dim hover:bg-court-raised/70 hover:text-line disabled:text-line-dim/55 disabled:hover:bg-transparent",
  danger:
    "border border-signal-red/45 bg-signal-red/8 text-signal-red hover:border-signal-red/70 hover:bg-signal-red/15 disabled:opacity-50",
};

const sizes: Record<Size, string> = {
  sm: "h-9 px-3.5 text-sm",
  md: "h-11 px-5 text-sm",
  lg: "h-12 px-6 text-base",
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading, disabled, className, children, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-[background-color,border-color,color,box-shadow,filter,transform] duration-200 ease-out enabled:active:scale-[0.97] disabled:cursor-not-allowed",
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {loading && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});
