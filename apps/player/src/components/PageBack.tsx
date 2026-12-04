import type { ReactNode } from "react";
import { Link } from "react-router";
import { ChevronLeft } from "lucide-react";
import { cn } from "@courtflex/ui";

/**
 * Detail pages share one back control: a thumb-sized round target, then the
 * name of where it returns to. It sits above the page header everywhere.
 */
export function PageBack({
  to,
  children,
  className,
}: {
  to: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Link
      to={to}
      className={cn(
        "group mb-4 tap inline-flex items-center gap-2 text-sm font-semibold text-line-dim transition-colors hover:text-line",
        className,
      )}
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-full border border-line/15 bg-court-raised/35 text-line-dim transition-[border-color,background-color,color] group-hover:border-ball/30 group-hover:bg-ball/10 group-hover:text-accent">
        <ChevronLeft className="size-4" aria-hidden />
      </span>
      {children}
    </Link>
  );
}
