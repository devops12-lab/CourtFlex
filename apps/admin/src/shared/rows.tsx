import type { ReactNode } from "react";
import { Link } from "react-router";
import { ChevronRight } from "lucide-react";
import { cn, Skeleton } from "@courtflex/ui";
import { initials } from "./org";

/** The small right-hand column of a list row: a label over its value. */
export function RowAside({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <span className="block text-[0.62rem] font-semibold tracking-[0.1em] text-line-dim uppercase">
        {label}
      </span>
      <span className="mt-1 block truncate text-sm font-semibold capitalize">{children}</span>
    </>
  );
}

/**
 * One line of an admin list: a monogram tinted by what the row needs from you, its name and
 * badge, two lines of context, an optional right-hand column, and the way in.
 */
export function ListRow({
  to,
  onClick,
  actionLabel,
  name,
  tone,
  leading,
  badge,
  meta,
  sub,
  aside,
  rail = false,
}: {
  /** Where the row goes. Leave out when the row opens something in place. */
  to?: string;
  onClick?: () => void;
  /** Named for screen readers when the row is a button. */
  actionLabel?: string;
  name: string;
  /** Tailwind border/background/text classes for the monogram. */
  tone: string;
  /** Optional custom leading element (e.g. a user avatar) replacing the monogram. */
  leading?: ReactNode;
  badge?: ReactNode;
  meta: ReactNode;
  sub: ReactNode;
  aside?: ReactNode;
  /** An amber edge marking something that waits on a decision or a payment. */
  rail?: boolean;
}) {
  const className =
    "group flex w-full items-center gap-3.5 px-4 py-4 text-left transition-colors hover:bg-court-raised/25 sm:px-5";
  const body = (
    <>
      {leading ?? (
        <span
          aria-hidden
          className={cn("grid size-11 shrink-0 place-items-center rounded-2xl border text-sm font-bold", tone)}
        >
          {initials(name)}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="truncate font-semibold transition-colors group-hover:text-accent">{name}</span>
          {badge}
        </span>
        <span className="mt-1 block truncate text-xs text-line-dim">{meta}</span>
        <span className="mt-0.5 block truncate text-xs text-line-dim/80">{sub}</span>
      </span>
      {aside && <span className="hidden w-32 shrink-0 text-right md:block">{aside}</span>}
      <ChevronRight
        className="size-4 shrink-0 text-line-dim transition-[color,transform] group-hover:translate-x-0.5 group-hover:text-accent"
        aria-hidden
      />
    </>
  );
  return (
    <li className="relative">
      {rail && (
        <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] rounded-r-full bg-signal-amber" />
      )}
      {onClick ? (
        <button type="button" onClick={onClick} aria-label={actionLabel} className={className}>
          {body}
        </button>
      ) : (
        <Link to={to ?? "#"} className={className}>
          {body}
        </Link>
      )}
    </li>
  );
}

/** Placeholder rows shaped like ListRow, so a loading list doesn't jump when it arrives. */
export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="app-card divide-y divide-line/10 overflow-hidden" aria-busy="true">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3.5 px-4 py-4 sm:px-5">
          <Skeleton className="size-11 shrink-0 rounded-2xl" />
          <div className="min-w-0 flex-1">
            <Skeleton className="h-3.5 w-44 max-w-full rounded-full" />
            <Skeleton className="mt-2.5 h-2.5 w-56 max-w-full rounded-full" />
          </div>
          <Skeleton className="hidden h-8 w-24 rounded-full sm:block" />
        </div>
      ))}
    </div>
  );
}
