import type { AvatarStyle } from "@courtflex/api";
import { cn } from "@courtflex/ui";

const sizes = {
  sm: "size-9 text-[0.65rem]",
  md: "size-12 text-sm sm:size-14 sm:text-base",
  lg: "size-16 text-lg sm:size-20 sm:text-xl",
  xl: "size-20 text-xl sm:size-24 sm:text-2xl",
} as const;

/**
 * A player's photo when they have one, otherwise their chosen illustrated
 * avatar. Accounts without a saved choice get the male default. The wrapper
 * stays round and clips the artwork.
 */
export function PlayerAvatar({
  name,
  src,
  style,
  size = "md",
  className,
}: {
  name: string;
  src?: string | null;
  style?: AvatarStyle | null;
  size?: keyof typeof sizes;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label={`${name}'s avatar`}
      className={cn(
        "inline-grid shrink-0 place-items-center overflow-hidden rounded-full border border-line/20 bg-court-raised font-expanded font-extrabold text-accent",
        sizes[size],
        className,
      )}
    >
      {src ? (
        <img src={src} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
      ) : (
        <AvatarArt style={style ?? "male"} />
      )}
    </span>
  );
}

function AvatarArt({ style }: { style: AvatarStyle }) {
  if (style === "female") {
    return (
      <svg viewBox="0 0 80 80" aria-hidden className="size-full" preserveAspectRatio="xMidYMid slice">
        <rect width="80" height="80" fill="#2A1A22" />
        <path
          d="M22 33c0-13 8-22 18-22s18 9 18 22v21c0 6-4.5 10-10.5 10h-15C27 64 22 60 22 54V33Z"
          fill="#3B2620"
        />
        <path d="M31 45h18v13H31z" fill="#E5B18F" />
        <path d="M17 80c1.5-15.5 10-24 23-24s21.5 8.5 23 24H17Z" fill="#B65B58" />
        <circle cx="40" cy="32" r="14.5" fill="#F3C9A7" />
        <path
          d="M25.8 31c.8-10.3 6.5-16 14.2-16s13.4 5.7 14.2 16c-4.5-3.5-9.2-5.2-14.2-5.2S30.3 27.5 25.8 31Z"
          fill="#3B2620"
        />
        <circle cx="34.5" cy="32.5" r="1.5" fill="#2C1E19" />
        <circle cx="45.5" cy="32.5" r="1.5" fill="#2C1E19" />
        <path
          d="M36.5 38.2c2.3 1.8 4.7 1.8 7 0"
          stroke="#B8735C"
          strokeWidth="1.5"
          strokeLinecap="round"
          fill="none"
        />
        <circle cx="25.5" cy="38" r="1.6" fill="#F6C85F" />
        <circle cx="54.5" cy="38" r="1.6" fill="#F6C85F" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 80 80" aria-hidden className="size-full" preserveAspectRatio="xMidYMid slice">
      <rect width="80" height="80" fill="#0B2A31" />
      <path d="M32 43h16v14H32z" fill="#E3AE8C" />
      <path d="M17 80c1.5-16 10.5-24 23-24s21.5 8 23 24H17Z" fill="#0F766E" />
      <circle cx="40" cy="30" r="14.5" fill="#F0C4A3" />
      <path
        d="M25.5 29C25.5 18 32 11.5 40 11.5S54.5 18 54.5 29c-3.8-4.4-8.7-6.7-14.5-6.7S29.3 24.6 25.5 29Z"
        fill="#2C1E19"
      />
      <circle cx="34.5" cy="30.5" r="1.5" fill="#2C1E19" />
      <circle cx="45.5" cy="30.5" r="1.5" fill="#2C1E19" />
      <path
        d="M36.5 36.2c2.3 1.8 4.7 1.8 7 0"
        stroke="#B8735C"
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M31 80c.8-9 4.2-14 9-14s8.2 5 9 14H31Z" fill="#0B5E59" />
    </svg>
  );
}
