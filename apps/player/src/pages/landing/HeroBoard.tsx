import { CalendarDays, Check, MapPin } from "lucide-react";
import { cn } from "@courtflex/ui";

const slots = [
  { time: "5 PM", price: "₱350", state: "taken" },
  { time: "6 PM", price: "₱350", state: "open" },
  { time: "7 PM", price: "₱400", state: "yours" },
  { time: "8 PM", price: "₱400", state: "open" },
] as const;

/**
 * The hero's one bold element: a court seen from above with tonight's times
 * under it, and one slot booked. It's an illustration of the product, so
 * screen readers get a single sentence instead of the parts.
 */
export function HeroBoard() {
  return (
    <figure
      role="img"
      aria-label="Example booking: Court 2 at Mauban Pickleball Courts, 7:00 to 8:00 PM tonight, ₱400, paid at the front desk."
      className="relative mx-auto w-full max-w-[29rem] min-w-0"
    >
      <div
        aria-hidden
        className="absolute -inset-8 -z-10 rounded-full bg-[radial-gradient(closest-side,rgb(252_191_14/0.12),transparent)] blur-2xl"
      />

      <div className="app-card relative min-w-0 rounded-[30px] p-4 shadow-[0_40px_100px_-42px_rgb(0_0_0/0.95)] sm:p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-2xl border border-ball/25 bg-ball/10 text-accent">
              <MapPin className="size-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">Mauban Pickleball Courts</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-line-dim">
                <CalendarDays className="size-3" aria-hidden />
                Tonight · Court 2
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-field/30 bg-field/8 px-2.5 py-1 text-[0.62rem] font-semibold text-success">
            <span aria-hidden className="size-1.5 rounded-full bg-field" />
            Live
          </span>
        </div>

        <div className="relative mt-4 min-w-0 overflow-hidden rounded-[22px] border border-line/12 bg-court-outer/35">
          <svg viewBox="0 0 320 158" className="block w-full" aria-hidden>
            <defs>
              <linearGradient id="hero-court" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#1f5c55" />
                <stop offset="1" stopColor="#123c43" />
              </linearGradient>
              <radialGradient id="hero-light" cx="0.7" cy="0.2" r="0.8">
                <stop offset="0" stopColor="#fcbf0e" stopOpacity="0.16" />
                <stop offset="1" stopColor="#fcbf0e" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="320" height="158" fill="url(#hero-court)" />
            <rect width="320" height="158" fill="url(#hero-light)" />
            <g fill="none" stroke="#e9eef4" strokeOpacity="0.78" strokeWidth="1.6">
              <rect x="16" y="14" width="288" height="130" rx="3" />
              <rect x="30" y="14" width="260" height="130" />
              <path d="M108 14v130M212 14v130" />
              <path d="M30 52h78M212 52h78M30 106h78M212 106h78" />
            </g>
            <path d="M160 8v142" stroke="#e9eef4" strokeOpacity="0.92" strokeWidth="3" />
            <path d="M160 8v142" stroke="#fcbf0e" strokeOpacity="0.35" strokeWidth="9" />
            <circle cx="249" cy="40" r="5" fill="#fcbf0e" />
            <circle cx="249" cy="40" r="11" fill="none" stroke="#fcbf0e" strokeOpacity="0.18" />
            <rect x="230" y="52" width="58" height="23" rx="7" fill="#fcbf0e" fillOpacity="0.92" />
            <text
              x="259"
              y="67.5"
              textAnchor="middle"
              fill="#001321"
              fontSize="9"
              fontWeight="800"
              letterSpacing="0.08em"
            >
              YOURS
            </text>
          </svg>
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-3">
            <span className="rounded-full border border-line/15 bg-court-deep/70 px-2.5 py-1 text-[0.62rem] font-semibold backdrop-blur">
              7:00 – 8:00 PM
            </span>
            <span className="rounded-full border border-ball/25 bg-court-deep/70 px-2.5 py-1 text-[0.62rem] font-bold text-accent backdrop-blur">
              ₱400
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-xs font-semibold tracking-[0.08em] text-line-dim uppercase">Pick a start time</p>
          <p className="text-[0.65rem] text-line-dim">4 slots tonight</p>
        </div>
        <ul className="mt-2 grid grid-cols-2 gap-2">
          {slots.map((s) => (
            <li
              key={s.time}
              className={cn(
                "flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-sm",
                s.state === "yours" &&
                  "hero-yours border-ball bg-ball font-bold text-ball-ink shadow-[0_10px_24px_-12px_rgb(252_191_14/0.7)]",
                s.state === "open" && "border-line/14 bg-court-deep/25",
                s.state === "taken" && "border-transparent bg-court-deep/15 text-line-dim line-through",
              )}
            >
              <span className="font-semibold font-condensed">{s.time}</span>
              <span className={cn("font-condensed", s.state === "open" && "text-line-dim")}>
                {s.state === "yours" ? (
                  <span className="inline-flex items-center gap-1">
                    <Check className="size-3.5" aria-hidden />
                    Yours
                  </span>
                ) : (
                  s.price
                )}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-3 flex items-center justify-between gap-3 border-t border-line/8 pt-3">
          <span className="text-[0.65rem] text-line-dim">Pay at the front desk</span>
          <span className="inline-flex items-center gap-1 text-[0.65rem] font-semibold text-line">
            View booking
            <span aria-hidden>→</span>
          </span>
        </div>
      </div>

      {/* The booking code, pinned to the board like a ticket stub. */}
      <div className="hero-ticket relative z-10 -mt-3 ml-4 w-fit rounded-2xl border border-ball/35 bg-court-deep/95 px-4 py-3 shadow-[0_20px_50px_-24px_rgb(0_0_0/0.95)] backdrop-blur sm:-ml-7">
        <p className="text-[0.62rem] font-semibold tracking-[0.12em] text-line-dim uppercase">Booking code</p>
        <p className="mt-0.5 text-xl font-extrabold tracking-[0.12em] text-accent">CF-4127</p>
        <p className="mt-0.5 text-[0.65rem] text-line-dim">7:00 PM · ₱400 at the venue</p>
      </div>
    </figure>
  );
}
