import { useEffect, useState } from "react";

/**
 * True once the page is scrolled past `threshold` pixels.
 *
 * Shells use this to turn a flat top bar into a floating one, so the hamburger
 * and the navigation stay on screen while the page moves.
 */
export function useScrolled(threshold = 4): boolean {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold]);

  return scrolled;
}
