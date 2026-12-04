import { useId, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@courtflex/ui";

/** Gold is reserved for the one primary action on a page. */
export const portalPrimaryLink =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-linear-to-b from-ball-bright to-ball px-5 text-sm font-semibold text-ball-ink shadow-[0_10px_28px_-14px_rgb(252_191_14/0.6)] transition hover:brightness-105 active:scale-[0.98]";

export const portalQuietLink =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full border border-line/20 bg-court-raised/40 px-5 text-sm font-semibold text-line transition hover:border-line/35 hover:bg-court-raised/70";

export const portalSectionLink =
  "inline-flex h-11 items-center gap-1.5 rounded-full border border-line/20 px-4 text-sm font-semibold text-line-dim transition hover:border-line/35 hover:text-line sm:h-9";

/**
 * The owner portal uses the same centred working area as the player app.
 * Detail and form pages keep a narrower readable column inside this frame
 * instead of centring the whole page at a different width.
 */
export function PortalPage({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-6xl", className)}>{children}</div>;
}

/** A grouped surface with a consistent heading rhythm and optional action. */
export function PortalSection({
  id,
  title,
  description,
  action,
  icon: Icon,
  children,
  className,
  bodyClassName,
}: {
  id?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  icon?: LucideIcon;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  const generatedId = useId();
  const headingId = id ?? generatedId;

  return (
    <section aria-labelledby={headingId} className={cn("app-panel overflow-hidden", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-b border-line/10 px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          {Icon && (
            <span className="grid size-9 shrink-0 place-items-center rounded-xl border border-field/20 bg-field/8 text-success">
              <Icon className="size-4" aria-hidden />
            </span>
          )}
          <div className="min-w-0">
            <h2 id={headingId} className="text-base font-bold tracking-[-0.02em] sm:text-lg">
              {title}
            </h2>
            {description && <div className="mt-0.5 text-sm leading-relaxed text-line-dim">{description}</div>}
          </div>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div className={cn("p-4 sm:p-5", bodyClassName)}>{children}</div>
    </section>
  );
}

/** Small identity chip used above page titles. */
export function PortalEyebrow({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon className="size-3.5 text-success" aria-hidden />
      {children}
    </span>
  );
}
