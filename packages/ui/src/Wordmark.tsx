// Other packages compile this file too; this makes them see the image types.
// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="./assets.d.ts" />
import { cn } from "./cn";
import logoPng from "./assets/courtflex-logo.png";
import logoWebp from "./assets/courtflex-logo.webp";
import logoLightPng from "./assets/courtflex-logo-light.png";
import logoLightWebp from "./assets/courtflex-logo-light.webp";
import ballPng from "./assets/courtflex-ball.png";

/** A court seen from above: outline, two kitchen lines, centre lines, one ball. Used as a small drawing, not the logo. */
export function CourtMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 22" aria-hidden className={cn("h-5 w-auto", className)}>
      <rect x="1" y="1" width="38" height="20" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M14 1v20M26 1v20M1 11h13M26 11h13" stroke="currentColor" strokeWidth="2" fill="none" />
      <circle cx="32.5" cy="6" r="2.4" fill="var(--color-ball)" />
    </svg>
  );
}

/** Official CourtFlex app icon: for tight spots like mobile headers. */
export function LogoBall({ className, label = "CourtFlex" }: { className?: string; label?: string }) {
  return (
    <img
      src={ballPng}
      alt={label}
      width={36}
      height={36}
      className={cn("size-9 rounded-lg object-contain select-none", className)}
      draggable={false}
    />
  );
}

const heights = { sm: "h-6 sm:h-7", md: "h-7 sm:h-8", lg: "h-10 sm:h-11", xl: "h-12 sm:h-14" } as const;

/**
 * The CourtFlex logo (transparent, with dedicated dark & light variants for crisp visibility).
 * `compact` shows only the app icon, with the name kept for screen readers.
 */
export function Wordmark({
  className,
  size = "md",
  compact,
}: {
  className?: string;
  size?: keyof typeof heights;
  compact?: boolean;
}) {
  if (compact) return <LogoBall className={className} />;
  return (
    <span className={cn("inline-flex max-w-full shrink-0 items-center", className)}>
      <picture className="cf-logo-night">
        <source srcSet={logoWebp} type="image/webp" />
        <img
          src={logoPng}
          alt="CourtFlex"
          loading="lazy"
          width={1200}
          height={215}
          draggable={false}
          className={cn("max-w-full w-auto object-contain select-none", heights[size])}
        />
      </picture>
      <picture className="cf-logo-day">
        <source srcSet={logoLightWebp} type="image/webp" />
        <img
          src={logoLightPng}
          alt=""
          loading="lazy"
          aria-hidden
          width={1200}
          height={215}
          draggable={false}
          className={cn("max-w-full w-auto object-contain select-none", heights[size])}
        />
      </picture>
    </span>
  );
}
