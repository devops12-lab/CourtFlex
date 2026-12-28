import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { ChevronRight } from "lucide-react";

export interface BreadcrumbCrumb {
  label: string;
  to?: string;
}

const GENERIC_LABELS = new Set([
  "Club",
  "Club details",
  "Manage club",
  "Venue",
  "Venue details",
  "Court details",
  "User details",
  "Booking details",
  "Session",
  "Tournament",
  "Match",
  "Player stats",
  "Details",
]);

function readPageHeading(): string | null {
  if (typeof document === "undefined") return null;
  const root = document.getElementById("main-content") ?? document;
  const h1 = root.querySelector("h1");
  const text = h1?.textContent?.replace(/\s+/g, " ").trim();
  if (!text || text.length < 2) return null;
  return text.length > 48 ? `${text.slice(0, 47).trimEnd()}…` : text;
}

/**
 * Contextual breadcrumb trail shown on nested pages. Automatically resolves the
 * final crumb to the actual entity name (e.g. `Clubs > Mauban Pickleball Club`,
 * `Users > Alex Santos`, `Venues > Quezon Sports Courts`) once the page heading renders.
 */
export function RouteBreadcrumbs({
  crumbs,
  autoResolveLast = true,
}: {
  crumbs: readonly BreadcrumbCrumb[];
  autoResolveLast?: boolean;
}) {
  const { pathname } = useLocation();
  const [resolved, setResolved] = useState<{ pathname: string; heading: string } | null>(null);

  const last = crumbs[crumbs.length - 1];
  const shouldResolve = autoResolveLast && !!last && GENERIC_LABELS.has(last.label);

  useEffect(() => {
    if (!shouldResolve) {
      return;
    }

    const sync = () => {
      const heading = readPageHeading();
      if (heading) setResolved({ pathname, heading });
    };

    const rafId = window.requestAnimationFrame(sync);
    const container = document.getElementById("main-content") ?? document.body;
    const observer = new MutationObserver(sync);
    observer.observe(container, { childList: true, subtree: true, characterData: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [pathname, shouldResolve]);

  const resolvedHeading = resolved?.pathname === pathname ? resolved.heading : null;

  if (crumbs.length < 2) return null;

  return (
    <nav aria-label="Breadcrumb" className="mb-2 flex flex-wrap items-center gap-1.5 text-xs lg:mb-4 text-line-dim">
      {crumbs.map((crumb, index) => {
        const isLast = index === crumbs.length - 1;
        const displayLabel = isLast && shouldResolve && resolvedHeading ? resolvedHeading : crumb.label;
        return (
          <span key={`${crumb.label}-${index}`} className="inline-flex min-w-0 items-center gap-1.5">
            {index > 0 && <ChevronRight className="size-3.5 shrink-0 text-line-dim/60" aria-hidden />}
            {isLast || !crumb.to ? (
              <span
                className="truncate font-semibold text-line"
                aria-current={isLast ? "page" : undefined}
              >
                {displayLabel}
              </span>
            ) : (
              <Link to={crumb.to} className="tap shrink-0 transition-colors hover:text-accent">
                {displayLabel}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
