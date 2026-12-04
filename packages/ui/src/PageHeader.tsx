import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "./cn";

/**
 * The top of every portal page: an optional eyebrow, a balanced title, a
 * short lede and the page's primary actions. On phones actions stack below
 * the copy and stretch to the thumb-friendly width.
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  children,
  className,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {eyebrow && <p className="app-eyebrow mb-2">{eyebrow}</p>}
        <h1 className="app-page-title">{title}</h1>
        {description && <div className="app-page-lede">{description}</div>}
        {children}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 max-sm:[&>*]:flex-1 max-sm:[&>*]:justify-center">
          {actions}
        </div>
      )}
    </header>
  );
}

/** A section title with an optional sentence and a "see all" style action. */
export function SectionHeader({
  id,
  title,
  description,
  action,
  className,
}: {
  id?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex flex-wrap items-end justify-between gap-x-5 gap-y-2", className)}>
      <div className="min-w-0">
        <h2 id={id} className="text-lg font-bold tracking-[-0.02em] sm:text-xl">
          {title}
        </h2>
        {description && <div className="mt-1 text-sm text-line-dim">{description}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

const tones = {
  default: { icon: "border-line-faint bg-court-raised/60 text-line", value: "text-line" },
  gold: { icon: "border-ball/30 bg-ball/10 text-accent", value: "text-accent" },
  field: { icon: "border-field/30 bg-field/10 text-success", value: "text-success" },
  amber: { icon: "border-signal-amber/30 bg-signal-amber/10 text-signal-amber", value: "text-signal-amber" },
  red: { icon: "border-signal-red/30 bg-signal-red/10 text-signal-red", value: "text-signal-red" },
} as const;

/** A compact metric tile for dashboards and page summaries. */
export function StatCard({
  label,
  value,
  detail,
  icon: Icon,
  tone = "default",
  className,
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  icon?: LucideIcon;
  tone?: keyof typeof tones;
  className?: string;
}) {
  const t = tones[tone];
  return (
    <div className={cn("app-stat", className)}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold tracking-[0.1em] text-line-dim uppercase">{label}</p>
        {Icon && (
          <span className={cn("grid size-8 shrink-0 place-items-center rounded-full border", t.icon)}>
            <Icon className="size-4" aria-hidden />
          </span>
        )}
      </div>
      <p className={cn("mt-3 text-2xl leading-none font-extrabold font-condensed tabular-nums", t.value)}>
        {value}
      </p>
      {detail && <div className="mt-2 text-xs leading-relaxed text-line-dim">{detail}</div>}
    </div>
  );
}
