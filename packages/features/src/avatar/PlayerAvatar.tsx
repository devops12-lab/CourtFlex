import { useState } from "react";
import type { AvatarFrame, AvatarStyle } from "@courtflex/api";
import { cn } from "@courtflex/ui";
import maleAvatar from "./assets/male.webp";
import femaleAvatar from "./assets/female.webp";

/** Official default illustrated avatars for male and female profiles. */
export const DEFAULT_AVATARS: Record<AvatarStyle, string> = {
  male: maleAvatar,
  female: femaleAvatar,
};

const sizes = {
  xs: "size-7 text-[0.58rem]",
  sm: "size-9 text-[0.65rem]",
  md: "size-12 text-sm sm:size-14 sm:text-base",
  lg: "size-16 text-lg sm:size-20 sm:text-xl",
  xl: "size-20 text-xl sm:size-24 sm:text-2xl",
} as const;

const ringPadding: Record<keyof typeof sizes, string> = {
  xs: "p-[1.5px]",
  sm: "p-[2px]",
  md: "p-[2.5px]",
  lg: "p-[3px]",
  xl: "p-[3.5px]",
};

export interface AvatarFrameOption {
  id: AvatarFrame;
  label: string;
  tagline: string;
  swatch: string;
}

/** The 5 unique decorative frames players can choose for their profile avatar. */
export const AVATAR_FRAMES: readonly AvatarFrameOption[] = [
  {
    id: "classic",
    label: "Court Classic",
    tagline: "Crisp double court-line bezel",
    swatch: "from-slate-300/70 via-slate-500/60 to-slate-300/70",
  },
  {
    id: "champion",
    label: "Champion Gold",
    tagline: "Metallic gold ring with crest star",
    swatch: "from-amber-200 via-yellow-400 to-amber-600",
  },
  {
    id: "emerald",
    label: "Emerald Ace",
    tagline: "Court-green glow with athletic chevrons",
    swatch: "from-emerald-300 via-teal-400 to-emerald-700",
  },
  {
    id: "cobalt",
    label: "Midnight Cobalt",
    tagline: "Electric sapphire speed ring",
    swatch: "from-sky-300 via-blue-500 to-indigo-600",
  },
  {
    id: "prism",
    label: "Holo Prism",
    tagline: "Iridescent full-spectrum halo",
    swatch: "from-amber-300 via-emerald-400 to-violet-500",
  },
];

const frameOuterStyles: Record<AvatarFrame, string> = {
  classic:
    "bg-linear-to-br from-line/40 via-line/15 to-line/40 shadow-[0_6px_18px_-10px_rgb(0_0_0/0.65)]",
  champion:
    "bg-[conic-gradient(from_180deg_at_50%_50%,#fef08a_0deg,#059669_90deg,#b45309_180deg,#059669_270deg,#fef08a_360deg)] shadow-[0_0_24px_-6px_rgb(5_150_105/0.65)]",
  emerald:
    "bg-[conic-gradient(from_140deg_at_50%_50%,#a7f3d0_0deg,#0d9488_110deg,#047857_220deg,#34d399_310deg,#a7f3d0_360deg)] shadow-[0_0_24px_-6px_rgb(13_148_136/0.6)]",
  cobalt:
    "bg-[conic-gradient(from_210deg_at_50%_50%,#7dd3fc_0deg,#2563eb_120deg,#4338ca_230deg,#38bdf8_320deg,#7dd3fc_360deg)] shadow-[0_0_24px_-6px_rgb(56_189_248/0.6)]",
  prism:
    "bg-[conic-gradient(from_0deg_at_50%_50%,#059669_0deg,#0d9488_75deg,#38bdf8_150deg,#818cf8_225deg,#f43f5e_300deg,#059669_360deg)] shadow-[0_0_26px_-6px_rgb(168_85_247/0.55)]",
};

/**
 * A player's photo when they have one, otherwise their chosen illustrated
 * avatar, otherwise their initials, wrapped in one of 5 selectable frames.
 */
export function PlayerAvatar({
  name,
  src,
  style,
  frame,
  size = "md",
  preview = true,
  className,
}: {
  name: string;
  src?: string | null;
  style?: AvatarStyle | null;
  frame?: AvatarFrame | null;
  size?: keyof typeof sizes;
  /** Tapping the photo opens it larger. Off where the whole row is a button. */
  preview?: boolean;
  className?: string;
}) {
  const activeFrame: AvatarFrame = frame ?? "classic";
  const showOrnaments = size !== "sm" && size !== "xs";
  // A photo link that fails (deleted file, offline host) falls back like a missing one.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showPhoto = !!src && failedSrc !== src;

  return (
    <span
      role="img"
      aria-label={`${name}'s avatar`}
      className={cn(
        "relative inline-grid shrink-0 place-items-center rounded-full font-expanded font-extrabold text-accent transition-shadow",
        sizes[size],
        ringPadding[size],
        frameOuterStyles[activeFrame],
        className,
      )}
    >
      <span className="relative grid size-full place-items-center overflow-hidden rounded-full bg-court-raised ring-[1.5px] ring-court-deep/90">
        {showPhoto ? (
          <img
            src={src!}
            alt={`${name}'s avatar`}
            data-preview={preview ? "true" : undefined}
            data-preview-shape="circle"
            data-preview-label="Player avatar"
            data-preview-title={name}
            loading="lazy"
            decoding="async"
            onError={() => setFailedSrc(src ?? null)}
            className={cn("size-full object-cover", preview && "cursor-zoom-in")}
          />
        ) : style ? (
          <AvatarArt style={style} />
        ) : (
          <span aria-hidden className="leading-none text-line">
            {initialsOf(name)}
          </span>
        )}
      </span>
      {showOrnaments && <FrameOrnament frame={activeFrame} />}
    </span>
  );
}

/** "Ana Reyes" and "Ana & Ben" both become two letters. */
export const initialsOf = (name: string) =>
  name
    .split(/\s*&\s*|\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "?";

/** Subtle SVG accents anchored to the outer bezel of each frame design. */
function FrameOrnament({ frame }: { frame: AvatarFrame }) {
  if (frame === "classic") {
    return (
      <svg
        viewBox="0 0 100 100"
        aria-hidden
        className="pointer-events-none absolute -inset-[2px] size-[calc(100%+4px)]"
      >
        <line x1="50" y1="1.5" x2="50" y2="6.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="text-line/45" />
        <line x1="50" y1="93.5" x2="50" y2="98.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="text-line/45" />
        <line x1="1.5" y1="50" x2="6.5" y2="50" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="text-line/45" />
        <line x1="93.5" y1="50" x2="98.5" y2="50" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" className="text-line/45" />
      </svg>
    );
  }

  if (frame === "champion") {
    return (
      <svg
        viewBox="0 0 100 100"
        aria-hidden
        className="pointer-events-none absolute -inset-[4px] size-[calc(100%+8px)] drop-shadow-[0_2px_6px_rgb(5_150_105/0.65)]"
      >
        <path
          d="M50 0.5 L53 7.5 L60 9.5 L53 11.5 L50 18.5 L47 11.5 L40 9.5 L47 7.5 Z"
          fill="#fef08a"
          stroke="#92400e"
          strokeWidth="1.2"
        />
        <circle cx="14" cy="76" r="2.2" fill="#fde68a" />
        <circle cx="86" cy="76" r="2.2" fill="#fde68a" />
      </svg>
    );
  }

  if (frame === "emerald") {
    return (
      <svg
        viewBox="0 0 100 100"
        aria-hidden
        className="pointer-events-none absolute -inset-[3px] size-[calc(100%+6px)] drop-shadow-[0_2px_6px_rgb(13_148_136/0.55)]"
      >
        <path d="M5 42 L1 50 L5 58" fill="none" stroke="#6ee7b7" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M95 42 L99 50 L95 58" fill="none" stroke="#6ee7b7" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="50" cy="97.5" r="2.6" fill="#0d9488" stroke="#022c22" strokeWidth="1" />
      </svg>
    );
  }

  if (frame === "cobalt") {
    return (
      <svg
        viewBox="0 0 100 100"
        aria-hidden
        className="pointer-events-none absolute -inset-[3px] size-[calc(100%+6px)] drop-shadow-[0_2px_6px_rgb(56_189_248/0.55)]"
      >
        <path d="M22 10 A46 46 0 0 1 42 4" fill="none" stroke="#bae6fd" strokeWidth="3" strokeLinecap="round" />
        <path d="M78 90 A46 46 0 0 1 58 96" fill="none" stroke="#7dd3fc" strokeWidth="3" strokeLinecap="round" />
        <polygon points="84,18 89,16 87,21" fill="#e0f2fe" />
      </svg>
    );
  }

  // prism
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden
      className="pointer-events-none absolute -inset-[4px] size-[calc(100%+8px)] drop-shadow-[0_2px_8px_rgb(168_85_247/0.55)]"
    >
      <polygon points="50,1 54,6 50,11 46,6" fill="#fef08a" stroke="#0f172a" strokeWidth="1" />
      <polygon points="94,50 99,50 94,54 89,50" fill="#6ee7b7" />
      <polygon points="6,50 11,50 6,54 1,50" fill="#7dd3fc" />
      <polygon points="50,89 54,94 50,99 46,94" fill="#e879f9" stroke="#0f172a" strokeWidth="1" />
    </svg>
  );
}

function AvatarArt({ style }: { style: AvatarStyle }) {
  return (
    <img
      src={DEFAULT_AVATARS[style]}
      alt=""
      loading="lazy"
      decoding="async"
      className="size-full object-cover"
    />
  );
}
