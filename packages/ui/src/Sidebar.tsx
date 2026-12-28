import type { ReactNode } from "react";
import { cn } from "./cn";
import { SidebarCollapseButton } from "./SidebarCollapseButton";

/**
 * Computes the main content left-padding classes that track the responsive sidebar:
 * - Phone (`< md`): no left padding (uses mobile topbar + bottom dock).
 * - Tablet (`md`–`lg`): always `4.75rem` (76px); expanding the sidebar overlays smoothly.
 * - Desktop (`lg+`): `4.75rem` when collapsed, `16.75rem` (268px) when expanded.
 */
export function sidebarContentOffsetClass(collapsed: boolean): string {
  return cn(
    "flex min-w-0 flex-1 flex-col transition-[padding] duration-250 ease-out",
    collapsed ? "md:pl-[4.75rem]" : "md:pl-[4.75rem] lg:pl-[16.75rem]",
  );
}

/**
 * Responsive application sidebar shell shared by Player, Organizer, Venue Portal, and Admin.
 * - Hidden on phones (`< md`).
 * - Icon rail on tablets (`md`–`lg`) with smooth overlay expansion and dismissible scrim.
 * - Collapsible docked sidebar on desktop (`lg+`) with a floating edge toggle handle.
 */
export function AppSidebar({
  collapsed,
  onToggle,
  children,
  className,
}: {
  collapsed: boolean;
  onToggle: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <>
      {/* Tablet overlay scrim when the user expands the sidebar on md..lg screens */}
      {!collapsed && (
        <button
          type="button"
          aria-label="Collapse sidebar"
          onClick={onToggle}
          className="fixed inset-0 z-20 hidden bg-scrim/50 backdrop-blur-[2px] transition-opacity md:block lg:hidden"
        />
      )}

      <aside
        data-collapsed={collapsed ? "true" : "false"}
        className={cn(
          "app-sidebar hidden shrink-0 flex-col border-r transition-[width,box-shadow] duration-250 ease-out md:fixed md:inset-y-0 md:left-0 md:z-30 md:flex",
          collapsed
            ? "md:w-[4.75rem]"
            : "md:w-[16.75rem] md:shadow-[24px_0_60px_-24px_rgb(0_0_0/0.85)] lg:shadow-none",
          className,
        )}
      >
        <SidebarCollapseButton
          collapsed={collapsed}
          onToggle={onToggle}
          variant="edge"
          className="absolute top-6 -right-3.5 z-40"
        />
        {children}
      </aside>
    </>
  );
}

/** Top brand + role identity + utility area of the sidebar. */
export function SidebarHeader({
  collapsed,
  brand,
  actions,
  meta,
  children,
}: {
  collapsed: boolean;
  brand: ReactNode;
  actions?: ReactNode;
  meta?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "shrink-0 border-b border-line/10 transition-[padding] duration-200",
        collapsed ? "px-2 pt-4 pb-3.5" : "px-4 pt-4 pb-3.5",
      )}
    >
      <div
        className={cn(
          "flex items-center",
          collapsed ? "flex-col gap-2.5" : "justify-between gap-2",
        )}
      >
        <div className={cn("min-w-0", !collapsed && "flex-1")}>{brand}</div>
        {actions && (
          <div className={cn("flex shrink-0 items-center gap-1", collapsed && "flex-col gap-2")}>
            {actions}
          </div>
        )}
      </div>

      {!collapsed && meta && <div className="mt-3">{meta}</div>}
      {children && <div className={cn(collapsed ? "mt-2.5 flex flex-col items-center gap-2" : "mt-3")}>{children}</div>}
    </div>
  );
}

/** Scrollable navigation container with subtle vertical rhythm. */
export function SidebarNav({
  label,
  collapsed,
  children,
}: {
  label: string;
  collapsed: boolean;
  children: ReactNode;
}) {
  return (
    <nav
      aria-label={label}
      className={cn(
        "flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden py-4",
        collapsed ? "gap-3 px-2" : "gap-4.5 px-3",
      )}
    >
      {children}
    </nav>
  );
}

/** Labeled section inside the sidebar nav; renders a sleek hairline divider when collapsed. */
export function SidebarNavGroup({
  label,
  collapsed,
  showDivider = true,
  children,
}: {
  label: string;
  collapsed: boolean;
  showDivider?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col">
      {collapsed ? (
        showDivider && <div className="mx-auto mb-2 h-px w-6 rounded-full bg-line/12" aria-hidden />
      ) : (
        <p className="mb-1.5 px-2.5 text-2xs font-bold tracking-[0.16em] text-line-dim/65 uppercase select-none">
          {label}
        </p>
      )}
      <div className="flex flex-col gap-0.5">{children}</div>
    </div>
  );
}

/** Visual inner layout for a sidebar nav link or action button (works with React Router NavLink). */
export function SidebarNavItemContent({
  icon,
  label,
  active,
  collapsed,
  badge,
  badgeLabel,
}: {
  icon: ReactNode;
  label: string;
  active?: boolean;
  collapsed: boolean;
  /** A count, or text such as "99+". Zero or empty shows nothing. */
  badge?: number | string;
  /** What screen readers hear for the badge; defaults to "N waiting". */
  badgeLabel?: string;
}) {
  const hasBadge = typeof badge === "number" ? badge > 0 : !!badge;
  return (
    <>
      <span
        aria-hidden
        className={cn(
          "absolute top-1/2 left-0 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-ball transition-[opacity,transform] duration-200",
          active ? "scale-y-100 opacity-100" : "scale-y-50 opacity-0",
        )}
      />
      <span
        className={cn(
          "relative grid size-7.5 shrink-0 place-items-center rounded-lg transition-colors duration-200",
          active ? "bg-ball/14 text-accent" : "text-line-dim group-hover/nav:text-line",
        )}
      >
        {icon}
        {collapsed && hasBadge && (
          <span
            aria-hidden
            className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-ball ring-2 ring-court-surface"
          />
        )}
      </span>
      {!collapsed && <span className="min-w-0 flex-1 truncate">{label}</span>}
      {!collapsed && hasBadge && (
        <span
          className="ml-auto inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-ball/15 px-1.5 text-2xs font-bold text-accent tabular-nums"
          aria-label={badgeLabel ?? `${badge} waiting`}
        >
          {badge}
        </span>
      )}
    </>
  );
}

/** Class helper for sidebar NavLink / Link elements. */
export function sidebarNavItemClass({
  active,
  collapsed,
}: {
  active?: boolean;
  collapsed: boolean;
}): string {
  return cn(
    "group/nav relative flex h-10 shrink-0 items-center rounded-xl text-[0.84rem] transition-[background-color,color,box-shadow] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ball",
    collapsed ? "mx-auto w-11 justify-center px-0" : "gap-2.5 px-2.5",
    active
      ? "app-active-nav font-semibold"
      : "font-medium text-line-dim hover:bg-court-raised/50 hover:text-line",
  );
}

/** Sticky footer area of the sidebar (theme, install button, account card). */
export function SidebarFooter({
  collapsed,
  children,
}: {
  collapsed: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "shrink-0 border-t border-line/10 transition-[padding] duration-200",
        collapsed ? "p-2.5" : "p-3",
      )}
    >
      {children}
    </div>
  );
}
