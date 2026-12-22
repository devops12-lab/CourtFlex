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
  // Primary Emerald action (#059669 light / #34D399 dark) with crisp accessible foreground ink.
  primary:
    "bg-ball text-ball-ink shadow-[0_1px_2px_rgb(2_6_23/0.14),0_8px_20px_-10px_rgb(5_150_105/0.45)] hover:bg-ball-bright hover:shadow-[0_10px_24px_-10px_rgb(5_150_105/0.55)] disabled:bg-line-faint disabled:text-line-dim disabled:shadow-none",
  secondary:
    "border border-line-faint bg-court-surface text-line shadow-[0_1px_2px_rgb(2_6_23/0.06)] hover:border-line-dim/50 hover:bg-court-raised disabled:border-line-faint disabled:text-line-dim",
  ghost:
    "text-line-dim hover:bg-court-raised hover:text-line disabled:text-line-dim/55 disabled:hover:bg-transparent",
  danger:
    "border border-signal-red/45 bg-signal-red/10 text-signal-red hover:border-signal-red/75 hover:bg-signal-red/18 disabled:opacity-50",
};

const sizes: Record<Size, string> = {
  sm: "min-h-10 sm:h-9 px-3.5 text-sm",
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
        "inline-flex cursor-pointer items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-[background-color,border-color,color,box-shadow,filter,transform] duration-200 ease-out enabled:active:scale-[0.97] disabled:cursor-not-allowed",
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
