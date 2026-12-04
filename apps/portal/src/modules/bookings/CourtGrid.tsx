import { useEffect, useRef } from "react";
import type { CalendarDay } from "@courtflex/api";
import { formatTime } from "@courtflex/api";
import { Clock3 } from "lucide-react";
import { BlockTile, ClosedTile } from "./BlockTile";
import { dayScale, hourLabel } from "./day-scale";
import { useNow } from "./use-now";

const ROW_PX = 30; // height of 30 minutes
const GUTTER_W = 64; // the pinned time column

/**
 * The day's calendar: courts side by side as columns, time running down.
 * Empty court time can be tapped to start a walk-in at that slot.
 */
export function CourtGrid({
  day,
  timeZone,
  onOpenBooking,
  onPickSlot,
}: {
  day: CalendarDay;
  timeZone: string;
  onOpenBooking: (id: string) => void;
  /** Omit when the person can't create walk-ins. */
  onPickSlot?: (courtId: string, startsAt: string) => void;
}) {
  const now = useNow();
  const scale = dayScale(day, timeZone);
  const slots = scale.span / 30;
  const height = slots * ROW_PX;
  const nowPct = scale.nowPct(now);
  const openTime = new Date(day.opens_at).getTime();
  const scroller = useRef<HTMLDivElement>(null);
  const scrolled = useRef(false);

  // Open the day beside the current time, scrolling the board itself so the page keeps its header.
  useEffect(() => {
    const el = scroller.current;
    if (!el || scrolled.current || nowPct === null) return;
    scrolled.current = true;
    const track = el.scrollWidth - GUTTER_W;
    el.scrollLeft = Math.max((nowPct / 100) * track - (el.clientWidth - GUTTER_W) / 2, 0);
  }, [nowPct]);

  return (
    <div ref={scroller} className="overflow-x-auto rounded-xl border border-line/25">
      <div className="min-w-fit" style={{ minWidth: GUTTER_W + day.courts.length * 168 }}>
        {/* court headers */}
        <div className="sticky top-0 z-20 flex border-b border-line/40 bg-linear-to-b from-court-surface to-court-surface/85 shadow-[0_10px_20px_-18px_rgb(0_0_0/0.9)] backdrop-blur">
          <div className="sticky left-0 z-10 flex w-16 shrink-0 items-center justify-center border-r border-line/25 bg-court-surface">
            <span className="flex flex-col items-center gap-0.5 text-line-dim">
              <Clock3 className="size-3.5" aria-hidden />
              <span className="text-[0.55rem] font-bold tracking-[0.12em] uppercase">Time</span>
            </span>
          </div>
          {day.courts.map((c) => (
            <div key={c.id} className="flex-1 border-l border-line/25 px-3 py-2.5" style={{ minWidth: 168 }}>
              <div className="truncate text-[0.95rem] font-bold font-condensed tracking-[-0.01em]">
                {c.name}
              </div>
              <div className="mt-0.5 truncate text-[0.68rem] text-line-dim capitalize">
                {c.indoor_outdoor}
                <span aria-hidden>{" · "}</span>
                {c.surface_type.toLowerCase()}
              </div>
            </div>
          ))}
        </div>

        <div className="relative flex" style={{ height }}>
          {/* time gutter */}
          <div className="sticky left-0 z-10 w-16 shrink-0 border-r border-line/15 bg-court-deep">
            {scale.hours.map((m) => (
              <span
                key={m}
                className="absolute right-2 -translate-y-1/2 text-[0.7rem] font-condensed text-line-dim"
                style={{ top: ((m - scale.open) / 30) * ROW_PX }}
              >
                {m === scale.open ? "" : hourLabel(m)}
              </span>
            ))}
            {nowPct !== null && (
              <span
                aria-hidden
                className="absolute right-0 z-10 size-2 -translate-y-1/2 rounded-full bg-ball ring-2 ring-court-deep"
                style={{ top: `${nowPct}%` }}
              />
            )}
          </div>

          {day.courts.map((court) => (
            <div key={court.id} className="relative flex-1 border-l-2 border-line/25" style={{ minWidth: 168 }}>
              {/* half-hour rules and tappable empty slots */}
              {Array.from({ length: slots }, (_, i) => {
                const startsAt = new Date(openTime + i * 30 * 60_000).toISOString();
                const past = new Date(startsAt) < now;
                const closed = day.closures.some(
                  (c) => c.court_id === court.id && c.starts_at <= startsAt && c.ends_at > startsAt,
                );
                return (
                  <div
                    key={i}
                    className={
                      i % 2 === 0 ? "border-t court-line" : "border-t border-dashed border-line-faint/50"
                    }
                    style={{ height: ROW_PX }}
                  >
                    {onPickSlot && !past && !closed && (
                      <button
                        type="button"
                        tabIndex={-1}
                        className="group h-full w-full text-left text-xs text-transparent hover:bg-court-surface hover:text-line-dim"
                        onClick={() => onPickSlot(court.id, startsAt)}
                        aria-label={`New walk-in on ${court.name} at ${formatTime(startsAt, timeZone)}`}
                      >
                        <span className="px-2">+ {formatTime(startsAt, timeZone)}</span>
                      </button>
                    )}
                  </div>
                );
              })}

              {day.closures
                .filter((c) => c.court_id === court.id)
                .map((c) => {
                  const { start, size } = scale.place(c);
                  return (
                    <ClosedTile
                      key={`${c.starts_at}-${c.reason}`}
                      closure={c}
                      timeZone={timeZone}
                      style={{ top: `${start}%`, height: `${size}%`, left: 0, right: 0 }}
                    />
                  );
                })}

              {day.blocks
                .filter((b) => b.court_id === court.id)
                .map((block) => {
                  const { start, size } = scale.place(block);
                  return (
                    <BlockTile
                      key={block.reservation_id}
                      block={block}
                      timeZone={timeZone}
                      onOpen={onOpenBooking}
                      compact={(size / 100) * height < 44}
                      style={{
                        top: `calc(${start}% + 2px)`,
                        height: `calc(${size}% - 4px)`,
                        left: 4,
                        right: 4,
                      }}
                    />
                  );
                })}
            </div>
          ))}

          {nowPct !== null && (
            <div
              aria-hidden
              className="pointer-events-none absolute right-0 left-16 z-10 h-0.5 bg-ball"
              style={{ top: `${nowPct}%` }}
            >
              <span className="absolute -top-[5px] -left-1.5 size-3 rounded-full bg-ball" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
