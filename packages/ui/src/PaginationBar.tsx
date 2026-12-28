import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "./cn";

/**
 * Client-side pagination helper that safely clamps the active page
 * whenever search/filter changes shrink the item list.
 */
export function usePagination<T>(items: readonly T[] | undefined, pageSize = 10) {
  const [page, setPage] = useState(1);
  const totalItems = items?.length ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(page, totalPages);

  // A shorter list moves the reader back to its last page, and keeps them there if it grows again.
  if (page > totalPages) setPage(totalPages);

  const pageItems = useMemo(() => {
    if (!items) return undefined;
    const start = (safePage - 1) * pageSize;
    return items.slice(start, start + pageSize);
  }, [items, safePage, pageSize]);

  return {
    page: safePage,
    setPage,
    totalItems,
    totalPages,
    pageSize,
    pageItems,
  };
}

function buildPageNumbers(current: number, total: number): Array<number | "ellipsis"> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages: Array<number | "ellipsis"> = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);

  if (left > 2) pages.push("ellipsis");
  for (let p = left; p <= right; p++) pages.push(p);
  if (right < total - 1) pages.push("ellipsis");
  pages.push(total);
  return pages;
}

export function PaginationBar({
  page,
  totalItems,
  pageSize,
  onPageChange,
  itemLabel = "items",
  className,
}: {
  page: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  itemLabel?: string;
  className?: string;
}) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalItems === 0 || totalPages <= 1) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);
  const pages = buildPageNumbers(page, totalPages);

  return (
    <nav
      aria-label="Pagination"
      className={cn(
        "mt-5 flex flex-col items-center justify-between gap-3 rounded-2xl border border-line/10 bg-court-surface/45 px-4 py-3 sm:flex-row",
        className,
      )}
    >
      <p className="text-xs text-line-dim tabular-nums">
        Showing <strong className="font-semibold text-line">{start}–{end}</strong> of{" "}
        <strong className="font-semibold text-line">{totalItems}</strong> {itemLabel}
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
          className="inline-flex h-9 items-center gap-1 rounded-full border border-line/15 bg-court-surface px-3 text-xs font-semibold text-line transition hover:border-line/30 hover:bg-court-raised disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="size-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Prev</span>
        </button>

        <div className="hidden items-center gap-1 sm:flex">
          {pages.map((p, idx) =>
            p === "ellipsis" ? (
              <span key={`e-${idx}`} className="px-1.5 text-xs text-line-dim">
                …
              </span>
            ) : (
              <button
                key={p}
                type="button"
                aria-current={p === page ? "page" : undefined}
                onClick={() => onPageChange(p)}
                className={cn(
                  "grid size-9 place-items-center rounded-full text-xs font-semibold tabular-nums transition",
                  p === page
                    ? "bg-ball text-court-deep shadow-xs"
                    : "border border-transparent text-line-dim hover:border-line/15 hover:bg-court-raised hover:text-line",
                )}
              >
                {p}
              </button>
            ),
          )}
        </div>

        <span className="px-2 text-xs font-semibold text-line-dim tabular-nums sm:hidden">
          {page} / {totalPages}
        </span>

        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
          className="inline-flex h-9 items-center gap-1 rounded-full border border-line/15 bg-court-surface px-3 text-xs font-semibold text-line transition hover:border-line/30 hover:bg-court-raised disabled:cursor-not-allowed disabled:opacity-40"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="size-3.5" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
