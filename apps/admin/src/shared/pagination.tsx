import { useSearchParams } from "react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@courtflex/ui";

/** How many rows one page of an admin list holds. */
export const PAGE_SIZE = 20;

/**
 * One page of a list already in memory. Pages are clamped, so a link to page 9 of a
 * list that has shrunk shows the last page rather than nothing.
 */
export function paginate<T>(items: T[], asked: number, size = PAGE_SIZE) {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const page = Math.min(Math.max(1, Math.trunc(asked) || 1), pages);
  const start = (page - 1) * size;
  return {
    page,
    pages,
    visible: items.slice(start, start + size),
    from: items.length === 0 ? 0 : start + 1,
    to: Math.min(start + size, items.length),
  };
}

/** The page number in the address (?page=), kept across filters and reloads. */
export function usePageParam() {
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Math.trunc(Number(params.get("page")) || 1));
  const setPage = (next: number) =>
    setParams(() => {
      // From the address as it is now, so quick changes in a row don't undo each other.
      const p = new URLSearchParams(window.location.search);
      if (next > 1) p.set("page", String(next));
      else p.delete("page");
      return p;
    });
  return { page, setPage };
}

/**
 * The foot of a paginated list: how much of it you're seeing, and the two ways on.
 * Hidden when everything fits on one page.
 */
export function Pager({
  page,
  pages,
  total,
  from,
  to,
  unit,
  onPage,
  label,
}: {
  page: number;
  pages: number;
  total: number;
  from: number;
  to: number;
  /** The plural noun after the total, e.g. "venues". */
  unit: string;
  onPage: (page: number) => void;
  /** Names what is being paged, for screen readers. */
  label: string;
}) {
  if (pages <= 1) return null;
  const go = (next: number) => {
    if (next === page) return;
    onPage(next);
    // A new page starts at the top, not where the old one ended.
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  return (
    <nav aria-label={label} className="flex items-center justify-between gap-2">
      <Button size="sm" disabled={page <= 1} onClick={() => go(page - 1)}>
        <ChevronLeft className="size-4" aria-hidden />
        <span className="hidden sm:inline">Previous</span>
        <span className="sr-only sm:hidden">Previous page</span>
      </Button>
      <p aria-live="polite" className="min-w-0 text-center text-xs text-line-dim">
        <span className="font-semibold text-line tabular-nums">
          {from}–{to}
        </span>{" "}
        of <span className="tabular-nums">{total}</span> {unit}
        <span className="hidden sm:block">
          Page {page} of {pages}
        </span>
      </p>
      <Button size="sm" disabled={page >= pages} onClick={() => go(page + 1)}>
        <span className="hidden sm:inline">Next</span>
        <span className="sr-only sm:hidden">Next page</span>
        <ChevronRight className="size-4" aria-hidden />
      </Button>
    </nav>
  );
}
