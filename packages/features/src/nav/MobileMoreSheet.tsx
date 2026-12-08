import type { ComponentType, ReactNode } from "react";
import { NavLink } from "react-router";
import { ChevronRight } from "lucide-react";
import { cn, Sheet, ThemeToggle } from "@courtflex/ui";
import { InstallAppButton } from "../pwa/InstallAppButton";
import { WhatsNewButton } from "../changelog/WhatsNewModal";

export interface MobileNavItem {
  to: string;
  label: string;
  description?: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  end?: boolean;
  badge?: number;
  active?: boolean;
}

export interface MobileNavGroup {
  label: string;
  items: MobileNavItem[];
}

/**
 * Polished grouped mobile "More" navigation sheet shared across all 4 shells.
 * Gives every role 1-tap access to overflow screens plus app utilities (Install, Tour,
 * What's New, Theme) without crowding the mobile topbar.
 */
export function MobileMoreSheet({
  open,
  onClose,
  title = "More",
  description = "Jump to any section or app setting.",
  groups,
  extraFooter,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  groups: readonly MobileNavGroup[];
  extraFooter?: ReactNode;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title} description={description}>
      <div className="flex flex-col gap-4">
        {groups
          .filter((group) => group.items.length > 0)
          .map((group) => (
            <section key={group.label}>
              <p className="mb-2 text-[0.62rem] font-bold tracking-[0.14em] text-line-dim/80 uppercase">
                {group.label}
              </p>
              <ul className="grid gap-1.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li key={`${item.to}-${item.label}`}>
                      <NavLink
                        to={item.to}
                        end={item.end}
                        onClick={onClose}
                        className={({ isActive }) => {
                          const on = item.active ?? isActive;
                          return cn(
                            "flex min-h-[3.25rem] items-center gap-3 rounded-2xl border px-3 py-2 transition-colors active:scale-[0.99]",
                            on
                              ? "border-ball/45 bg-ball/10 text-line"
                              : "border-line/10 bg-court-deep/30 text-line-dim hover:border-line/25 hover:bg-court-raised/50 hover:text-line",
                          );
                        }}
                      >
                        {({ isActive }) => {
                          const on = item.active ?? isActive;
                          return (
                            <>
                              <span
                                className={cn(
                                  "grid size-9 shrink-0 place-items-center rounded-xl border",
                                  on
                                    ? "border-ball/35 bg-ball/15 text-accent"
                                    : "border-line/10 bg-court-raised/45 text-line-dim",
                                )}
                              >
                                <Icon className="size-4" aria-hidden />
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold text-line">
                                  {item.label}
                                </span>
                                {item.description && (
                                  <span className="block truncate text-xs text-line-dim">
                                    {item.description}
                                  </span>
                                )}
                              </span>
                              {item.badge !== undefined && item.badge > 0 && (
                                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ball/15 px-1.5 text-[0.65rem] font-bold text-accent tabular-nums">
                                  {item.badge}
                                </span>
                              )}
                              <ChevronRight className="size-4 shrink-0 text-line-dim/70" aria-hidden />
                            </>
                          );
                        }}
                      </NavLink>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}

        <section className="border-t border-line/10 pt-4">
          <p className="mb-2.5 text-[0.65rem] font-bold tracking-[0.14em] text-line-dim/80 uppercase">
            App &amp; preferences
          </p>
          <div className="flex flex-col gap-2">
            <InstallAppButton />
            <WhatsNewButton />
            <ThemeToggle labels={false} className="w-full justify-between" />
            {extraFooter}
          </div>
        </section>
      </div>
    </Sheet>
  );
}
