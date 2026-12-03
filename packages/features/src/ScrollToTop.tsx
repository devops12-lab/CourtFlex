import { useLayoutEffect, useRef } from "react";
import { useLocation } from "react-router";

/**
 * Start every new page at the top, on phones and desktops alike.
 *
 * Keyed to the pathname on purpose: filters and tabs that only change the query
 * string keep the reader where they are, and hash links still reach their anchor.
 */
export function ScrollToTop() {
  const { pathname } = useLocation();
  const previousPathname = useRef(pathname);

  useLayoutEffect(() => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;
    // Bypass the global smooth-scroll preference: a new page must open at the top,
    // not animate there from the previous page's offset.
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);

  return null;
}
