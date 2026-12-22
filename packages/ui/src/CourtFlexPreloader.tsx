import { useCallback, useEffect, useId, useRef, useState } from "react";
import { cn } from "./cn";
import { Wordmark } from "./Wordmark";

export interface CourtFlexPreloaderProps {
  /** Screen-reader status announcement. */
  label?: string;
  /** Compact inline mode vs full-viewport splash/page loader. */
  fullScreen?: boolean;
  /** Visual size preset. */
  size?: "sm" | "md" | "lg";
  /** Show the official CourtFlex wordmark beneath the court. */
  showWordmark?: boolean;
  /** Optional subtle caption below the wordmark. */
  caption?: string;
  className?: string;
}

const stageSizes = {
  sm: "w-44 h-24",
  md: "w-60 h-32 sm:w-64 sm:h-36",
  lg: "w-72 h-40 sm:w-80 sm:h-44",
} as const;

/**
 * CourtFlex official preloader: two pickleball paddles rallying a 3D-shaded
 * perforated pickleball over a minimalist court net, with impact ripples,
 * dynamic floor shadow, and the official CourtFlex wordmark.
 *
 * Interactive: tapping/clicking briefly boosts rally speed without
 * interrupting application loading. Respects `prefers-reduced-motion` and
 * Light/Dark themes automatically.
 */
export function CourtFlexPreloader({
  label = "Loading CourtFlex",
  fullScreen = false,
  size = "md",
  showWordmark = true,
  caption,
  className,
}: CourtFlexPreloaderProps) {
  const uid = useId().replace(/:/g, "");
  const [fastRally, setFastRally] = useState(false);
  const timerRef = useRef<number | null>(null);

  const triggerFastRally = useCallback(() => {
    setFastRally(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setFastRally(false), 1400);
  }, []);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <div
      role="status"
      aria-label={label}
      aria-busy="true"
      className={cn(
        "cf-rally-root flex flex-col items-center justify-center transition-opacity duration-200 select-none",
        fullScreen && "min-h-dvh px-6 py-10",
        className,
      )}
    >
      <button
        type="button"
        className={cn(
          "cf-rally-stage relative flex items-center justify-center",
          stageSizes[size],
          fastRally && "cf-rally-fast",
        )}
        onClick={triggerFastRally}
        title="Tap to speed up the rally"
        aria-label="Speed up loading animation"
      >
        <svg viewBox="0 0 280 150" className="h-full w-full overflow-visible" aria-hidden="true">
          <defs>
            {/* 3D Lime-Yellow Pickleball */}
            <radialGradient id={`rb-ball-${uid}`} cx="35%" cy="28%" r="70%" fx="30%" fy="24%">
              <stop offset="0%" stopColor="#ECFCCB" />
              <stop offset="30%" stopColor="#A3E635" />
              <stop offset="76%" stopColor="#65A30D" />
              <stop offset="100%" stopColor="#3F6212" />
            </radialGradient>
            <radialGradient id={`rb-sheen-${uid}`} cx="34%" cy="24%" r="36%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
            </radialGradient>
            {/* Left Paddle — Emerald */}
            <linearGradient id={`rb-pad-l-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#34D399" />
              <stop offset="55%" stopColor="#059669" />
              <stop offset="100%" stopColor="#047857" />
            </linearGradient>
            {/* Right Paddle — Teal */}
            <linearGradient id={`rb-pad-r-${uid}`} x1="100%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#2DD4BF" />
              <stop offset="55%" stopColor="#0D9488" />
              <stop offset="100%" stopColor="#0F766E" />
            </linearGradient>
            {/* Floor Shadow */}
            <radialGradient id={`rb-shadow-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#020617" stopOpacity="0.48" />
              <stop offset="65%" stopColor="#020617" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#020617" stopOpacity="0" />
            </radialGradient>
            <clipPath id={`rb-ball-clip-${uid}`}>
              <circle cx="0" cy="0" r="13" />
            </clipPath>
          </defs>

          {/* Minimalist Court Floor & Center Net */}
          <g className="cf-rally-court" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <polygon
              points="36,118 244,118 264,138 16,138"
              className="cf-rally-court-fill"
              strokeWidth="1.4"
            />
            {/* Net post & top tape */}
            <line x1="140" y1="84" x2="140" y2="128" strokeWidth="2.2" />
            <line x1="136" y1="84" x2="144" y2="84" strokeWidth="2.4" />
            <line x1="140" y1="92" x2="140" y2="126" strokeDasharray="3 3" strokeWidth="1.2" opacity="0.65" />
          </g>

          {/* Dynamic Ball Shadow Tracking Horizontal Position */}
          <g transform="translate(68, 128)">
            <g className="cf-rally-shadow-x">
              <ellipse
                cx="0"
                cy="0"
                rx="14"
                ry="4.2"
                fill={`url(#rb-shadow-${uid})`}
                className="cf-rally-shadow-scale"
              />
            </g>
          </g>

          {/* Left Impact Ripple (fires on left paddle strike at 0%) */}
          <circle
            cx="68"
            cy="74"
            r="16"
            fill="none"
            strokeWidth="2"
            className="cf-rally-hit cf-rally-hit-left"
          />

          {/* Right Impact Ripple (fires on right paddle strike at 50%) */}
          <circle
            cx="212"
            cy="74"
            r="16"
            fill="none"
            strokeWidth="2"
            className="cf-rally-hit cf-rally-hit-right"
          />

          {/* Left Pickleball Paddle (pivots from grip bottom) */}
          <g transform="translate(46, 108)">
            <g className="cf-rally-paddle-left">
              {/* Handle & grip */}
              <rect
                x="-4.5"
                y="-20"
                width="9"
                height="22"
                rx="4"
                fill="#0F172A"
                stroke="#334155"
                strokeWidth="1"
              />
              <line x1="-4" y1="-13" x2="4" y2="-11" stroke="#34D399" strokeWidth="1.3" opacity="0.85" />
              <line x1="-4" y1="-7" x2="4" y2="-5" stroke="#34D399" strokeWidth="1.3" opacity="0.85" />
              {/* Paddle face */}
              <rect
                x="-15"
                y="-64"
                width="30"
                height="46"
                rx="11"
                fill={`url(#rb-pad-l-${uid})`}
                stroke="#0F172A"
                strokeWidth="2.4"
              />
              {/* Inner subtle frame line */}
              <rect
                x="-10.5"
                y="-59"
                width="21"
                height="36"
                rx="7.5"
                fill="none"
                stroke="#ECFDF5"
                strokeOpacity="0.32"
                strokeWidth="1.2"
              />
            </g>
          </g>

          {/* Right Pickleball Paddle (mirrored, pivots from grip bottom) */}
          <g transform="translate(234, 108)">
            <g className="cf-rally-paddle-right">
              {/* Handle & grip */}
              <rect
                x="-4.5"
                y="-20"
                width="9"
                height="22"
                rx="4"
                fill="#0F172A"
                stroke="#334155"
                strokeWidth="1"
              />
              <line x1="-4" y1="-11" x2="4" y2="-13" stroke="#2DD4BF" strokeWidth="1.3" opacity="0.85" />
              <line x1="-4" y1="-5" x2="4" y2="-7" stroke="#2DD4BF" strokeWidth="1.3" opacity="0.85" />
              {/* Paddle face */}
              <rect
                x="-15"
                y="-64"
                width="30"
                height="46"
                rx="11"
                fill={`url(#rb-pad-r-${uid})`}
                stroke="#0F172A"
                strokeWidth="2.4"
              />
              {/* Inner subtle frame line */}
              <rect
                x="-10.5"
                y="-59"
                width="21"
                height="36"
                rx="7.5"
                fill="none"
                stroke="#F0FDFA"
                strokeOpacity="0.32"
                strokeWidth="1.2"
              />
            </g>
          </g>

          {/* Animated Perforated Pickleball rallying between paddles */}
          <g transform="translate(68, 74)">
            <g className="cf-rally-ball-x">
              <g className="cf-rally-ball-y">
                <circle cx="0" cy="0" r="13" fill={`url(#rb-ball-${uid})`} />
                <g clipPath={`url(#rb-ball-clip-${uid})`}>
                  <g className="cf-rally-ball-spin">
                    {[
                      { cx: -5.2, cy: -5.4, r: 1.7 },
                      { cx: 2.8, cy: -6.8, r: 1.6 },
                      { cx: 7.5, cy: -1.8, r: 1.5 },
                      { cx: -7.6, cy: 1.2, r: 1.5 },
                      { cx: -0.6, cy: -0.3, r: 1.9 },
                      { cx: 5.2, cy: 4.5, r: 1.6 },
                      { cx: -3.5, cy: 6.4, r: 1.6 },
                    ].map((h, idx) => (
                      <circle key={idx} cx={h.cx} cy={h.cy} r={h.r} fill="#0F172A" opacity="0.88" />
                    ))}
                  </g>
                </g>
                <circle cx="0" cy="0" r="13" fill={`url(#rb-sheen-${uid})`} />
                <circle
                  cx="0"
                  cy="0"
                  r="12.6"
                  fill="none"
                  stroke="#0F172A"
                  strokeOpacity="0.24"
                  strokeWidth="0.9"
                />
              </g>
            </g>
          </g>
        </svg>
      </button>

      {showWordmark && (
        <Wordmark size={size === "sm" ? "sm" : size === "lg" ? "lg" : "md"} className="cf-loader-logo mt-1" />
      )}

      {caption && <p className="mt-3 text-xs font-medium tracking-wide text-line-dim">{caption}</p>}
    </div>
  );
}
