import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import type { AdvertisementBanner } from "@courtflex/api";
import { useAdvertisements } from "@courtflex/api";
import { cn, Skeleton } from "@courtflex/ui";

const SLIDE_MS = 7000;

/** The banner's exact box, shared by the slide and its loading placeholder. */
const FRAME = "h-[12.75rem] sm:h-[14.5rem] xl:h-[15.5rem]";

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * The paid banner rail on the player home. The Super Admin sets the photo, the
 * copy and the link (Advertisements in the admin portal); this only shows what
 * is live right now. Swipes on a phone, arrows and ticks on a desktop, paused on
 * hover, focus or with the pause button, and never on its own for people who
 * ask for reduced motion.
 */
export function AdCarousel() {
  const q = useAdvertisements();
  const ads = q.data ?? [];
  const railRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [reduced, setReduced] = useState(prefersReducedMotion);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const on = () => setReduced(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  // A shorter list (or a reload) must not leave the rail past its last slide.
  const active = Math.min(index, Math.max(ads.length - 1, 0));

  const go = useCallback((next: number) => {
    const rail = railRef.current;
    if (!rail) return;
    const count = rail.children.length;
    if (count === 0) return;
    const target = ((next % count) + count) % count;
    rail.scrollTo({ left: target * rail.clientWidth, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, []);

  const playing = ads.length > 1 && !stopped && !hovered && !reduced;

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => go(active + 1), SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [playing, active, go]);

  // Keep the ticks honest when the rail is swiped, not just when a control is used.
  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (rail.clientWidth === 0) return;
        const next = Math.round(rail.scrollLeft / rail.clientWidth);
        setIndex((current) => (current === next ? current : next));
      });
    };
    rail.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      rail.removeEventListener("scroll", onScroll);
    };
  }, [ads.length]);

  // Hold the banner's own space while the ads load: the home must not jump down
  // a moment after the rest of the page has painted.
  if (q.isPending) {
    return (
      <section aria-label="Sponsored" aria-busy="true" className="group/ad">
        <Skeleton className={cn("rounded-[26px] border border-line/10", FRAME)} />
        <div aria-hidden className="mt-2.5 flex h-6 items-center justify-between gap-3 px-1">
          <div className="flex items-center gap-1.5">
            <Skeleton className="h-[3px] w-8 rounded-full" />
            <Skeleton className="h-[3px] w-3 rounded-full" />
            <Skeleton className="h-[3px] w-3 rounded-full" />
          </div>
          <Skeleton className="h-2.5 w-16 rounded-full" />
        </div>
      </section>
    );
  }

  if (ads.length === 0) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Sponsored"
      className="ad-in group/ad"
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocusCapture={() => setHovered(true)}
      onBlurCapture={() => setHovered(false)}
    >
      <div className="relative">
        <div
          ref={railRef}
          className="home-rail flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-[26px]"
        >
          {ads.map((ad, i) => (
            <div
              key={ad.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${ads.length}`}
              className="w-full shrink-0 snap-center snap-always"
            >
              <Slide ad={ad} first={i === 0} />
            </div>
          ))}
        </div>

        {ads.length > 1 && (
          <div className="pointer-events-none absolute inset-y-0 right-0 left-0 flex items-center justify-between px-2 opacity-0 transition-opacity duration-200 group-hover/ad:opacity-100 focus-within:opacity-100 max-sm:hidden">
            <CarouselButton label="Previous advertisement" onClick={() => go(active - 1)}>
              <ChevronLeft className="size-4" aria-hidden />
            </CarouselButton>
            <CarouselButton label="Next advertisement" onClick={() => go(active + 1)}>
              <ChevronRight className="size-4" aria-hidden />
            </CarouselButton>
          </div>
        )}
      </div>

      {ads.length > 1 && (
        <>
          <div className="mt-2.5 flex items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-1.5">
              {ads.map((ad, i) => (
                <button
                  key={ad.id}
                  type="button"
                  onClick={() => go(i)}
                  aria-label={`Show advertisement ${i + 1}: ${ad.title}`}
                  aria-current={i === active ? "true" : undefined}
                  className="group/tick grid h-6 place-items-center px-0.5"
                >
                  <span
                    className={cn(
                      "relative block h-[3px] overflow-hidden rounded-full transition-all duration-300",
                      i === active ? "w-8 bg-line/25" : "w-3 bg-line/20 group-hover/tick:bg-line/35",
                    )}
                  >
                    {i === active && (
                      <span
                        key={`${ad.id}-${playing ? "run" : "stop"}`}
                        className={cn(
                          "absolute inset-y-0 left-0 block rounded-full bg-ball",
                          playing ? "ad-progress w-full" : "w-full",
                        )}
                        style={playing ? { animationDuration: `${SLIDE_MS}ms` } : undefined}
                      />
                    )}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[0.6rem] font-bold tracking-[0.16em] text-line-dim/80 uppercase">
                Sponsored
              </span>
              <button
                type="button"
                onClick={() => setStopped((s) => !s)}
                aria-label={playing ? "Pause the advertisement carousel" : "Play the advertisement carousel"}
                className="grid size-6 place-items-center rounded-full text-line-dim transition hover:bg-court-raised/60 hover:text-line"
              >
                {playing ? <Pause className="size-3" aria-hidden /> : <Play className="size-3" aria-hidden />}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

function CarouselButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="pointer-events-auto grid size-9 place-items-center rounded-full border border-line/20 bg-court-deep/70 text-line shadow-[0_10px_30px_-18px_rgb(0_0_0/0.9)] backdrop-blur transition hover:border-line/40 hover:bg-court-deep/90"
    >
      {children}
    </button>
  );
}

function Slide({ ad, first }: { ad: AdvertisementBanner; first: boolean }) {
  const external = ad.link_url !== null && /^https?:\/\//i.test(ad.link_url);
  const internal = ad.link_url !== null && /^\/(?!\/)/.test(ad.link_url);
  // The photo fades over the frame's own glow instead of snapping in once decoded.
  const [loaded, setLoaded] = useState(false);

  const body = (
    <>
      <div
        aria-hidden
        className="absolute inset-0 bg-[radial-gradient(24rem_16rem_at_80%_0%,rgb(252_191_14/0.18),transparent_60%)]"
      />
      {ad.image_url && (
        <img
          src={ad.image_url}
          alt=""
          loading={first ? "eager" : "lazy"}
          decoding="async"
          ref={(node) => {
            if (node?.complete) setLoaded(true);
          }}
          onLoad={() => setLoaded(true)}
          className={cn(
            "absolute inset-0 size-full object-cover transition-[opacity,transform] duration-700 ease-out group-hover/ad-slide:scale-[1.03]",
            loaded ? "opacity-100" : "opacity-0",
          )}
        />
      )}
      <div
        aria-hidden
        className="absolute inset-0 bg-linear-to-t from-court-deep via-court-deep/70 to-court-deep/10 sm:bg-linear-to-r sm:from-court-deep sm:via-court-deep/80 sm:to-transparent"
      />
      <div className="relative z-10 flex h-full flex-col justify-end gap-1.5 p-4 sm:justify-center sm:gap-2.5 sm:p-7 xl:p-8">
        <p className="inline-flex items-center gap-1.5 text-[0.58rem] font-bold tracking-[0.18em] text-accent uppercase">
          <span className="size-1.5 rounded-full bg-ball" aria-hidden />
          {ad.advertiser ?? "Advertisement"}
        </p>
        <h2 className="max-w-[22ch] text-[1.55rem] leading-[1.05] font-extrabold tracking-[-0.04em] text-balance text-line sm:max-w-[24ch] sm:text-[1.9rem] xl:text-[2.15rem]">
          {ad.title}
        </h2>
        {ad.tagline && (
          <p className="line-clamp-2 max-w-[38ch] text-[0.8rem] leading-snug text-line/80 sm:text-sm">
            {ad.tagline}
          </p>
        )}
        {ad.link_url && (
          <span className="mt-1.5 inline-flex h-9 w-fit items-center gap-1.5 rounded-full bg-line px-3.5 text-[0.78rem] font-semibold text-court-deep transition group-hover/ad-slide:bg-ball group-hover/ad-slide:text-ball-ink sm:mt-2 sm:h-10 sm:px-4 sm:text-sm">
            {ad.cta_label}
            {external ? (
              <ArrowUpRight className="size-3.5" aria-hidden />
            ) : (
              <ArrowRight
                className="size-3.5 transition-transform group-hover/ad-slide:translate-x-0.5"
                aria-hidden
              />
            )}
          </span>
        )}
      </div>
    </>
  );

  const frame = cn(
    "group/ad-slide relative flex w-full overflow-hidden rounded-[26px] border border-line/12 bg-court-deep shadow-[0_28px_70px_-46px_rgb(0_0_0/0.95)]",
    FRAME,
  );

  if (!ad.link_url || (!external && !internal)) {
    return <div className={frame}>{body}</div>;
  }

  if (external) {
    return (
      <a
        href={ad.link_url}
        target="_blank"
        rel="sponsored noopener noreferrer"
        className={frame}
        aria-label={`${ad.title}${ad.advertiser ? `, ${ad.advertiser}` : ""} (opens in a new tab)`}
      >
        {body}
      </a>
    );
  }

  return (
    <Link
      to={ad.link_url}
      className={frame}
      aria-label={`${ad.title}${ad.advertiser ? `, ${ad.advertiser}` : ""}`}
    >
      {body}
    </Link>
  );
}
