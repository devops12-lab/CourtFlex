import { useMemo, useState, type ComponentType, type ReactNode } from "react";
import { NavLink } from "react-router";
import { ChevronRight, LogOut, Search } from "lucide-react";
import { cn, Sheet, ThemeToggle } from "@courtflex/ui";
import { SyncStatusIndicator } from "../offline/SyncStatusIndicator";
import { InstallAppButton } from "../pwa/InstallAppButton";

export interface MobileNavItem {
  to: string;
  label: string;
  description?: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  end?: boolean;
  /** A count, or text such as "99+". Zero or empty shows nothing. */
  badge?: number | string;
  /** What screen readers hear for the badge. */
  badgeLabel?: string;
  active?: boolean;
}

export interface MobileNavGroup {
  label: string;
  items: MobileNavItem[];
}

/** Who is signed in, shown at the top of the sheet. */
export interface MobileNavAccount {
  name: string;
  email: string;
  /** Player, Organizer, Venue owner, Venue staff, Admin. */
  role: string;
  /** A second line, such as the venue the role acts on. */
  detail?: string;
}

/**
 * Polished grouped mobile "More" navigation sheet shared across all 4 shells.
 * Gives every role 1-tap access to overflow screens plus app utilities (Install,
 * Theme) without crowding the mobile topbar.
 */
export function MobileMoreSheet({
  open,
  onClose,
  title = "More",
  description = "Jump to any section or app setting.",
  groups,
  account,
  onSignOut,
  extraFooter,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  groups: readonly MobileNavGroup[];
  account?: MobileNavAccount;
  /** Adds a Sign out row at the bottom of the sheet. */
  onSignOut?: () => void;
  extraFooter?: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();
  // Every section, narrowed to the links that match the typed words.
  const shownGroups = useMemo(
    () =>
      groups
        .map((group) => ({
          ...group,
          items: needle
            ? group.items.filter((item) =>
                `${item.label} ${item.description ?? ""}`.toLowerCase().includes(needle),
              )
            : group.items,
        }))
        .filter((group) => group.items.length > 0),
    [groups, needle],
  );
  const totalLinks = groups.reduce((sum, group) => sum + group.items.length, 0);
  const shownLinks = shownGroups.reduce((sum, group) => sum + group.items.length, 0);

  return (
    <Sheet open={open} onClose={onClose} title={title} description={description}>
      <div className="flex flex-col gap-4">
        {account && (
          <div className="flex flex-col gap-3 rounded-2xl border border-line/10 bg-court-deep/35 p-3">
            <div className="flex items-center gap-3">
              <span
                aria-hidden
                className="grid size-10 shrink-0 place-items-center rounded-full border border-ball/30 bg-ball/12 text-sm font-bold text-accent"
              >
                {account.name
                  .split(" ")
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((part) => part[0]?.toUpperCase())
                  .join("")}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-line">{account.name}</p>
                <p className="truncate text-xs text-line-dim">{account.email}</p>
                <p className="mt-0.5 truncate text-2xs font-bold tracking-[0.08em] text-accent uppercase">
                  {account.role}
                  {account.detail ? ` · ${account.detail}` : ""}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <InstallAppButton compact className="size-9" />
                <ThemeToggle variant="icon" className="size-9" />
                <SyncStatusIndicator compact className="size-9" />
              </div>
            </div>
          </div>
        )}

        <label className="relative block">
          <span className="sr-only">Find a section</span>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-line-dim"
            aria-hidden
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a section"
            className="h-11 w-full rounded-full border border-line/15 bg-court-deep/35 pr-3 pl-9 text-sm text-line placeholder:text-line-dim focus:border-ball/45 focus:outline-none"
          />
        </label>
        <p className="-mt-2 text-xs text-line-dim" role="status">
          {needle
            ? `${shownLinks} of ${totalLinks} sections match “${query.trim()}”.`
            : `${totalLinks} sections in ${shownGroups.length} groups.`}
        </p>

        {shownGroups.length === 0 && (
          <p className="rounded-2xl border border-line/10 bg-court-deep/30 p-4 text-sm text-line-dim">
            No section has that name. Clear the box to see every link.
          </p>
        )}

        {shownGroups.map((group) => (
          <section key={group.label}>
            <p className="mb-2 flex items-center gap-2 text-2xs font-bold tracking-[0.14em] text-line-dim uppercase">
              {group.label}
              <span className="rounded-full border border-line/15 px-1.5 py-px text-2xs tracking-normal tabular-nums">
                {group.items.length}
              </span>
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
                            {(typeof item.badge === "number" ? item.badge > 0 : !!item.badge) && (
                              <span
                                className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ball/15 px-1.5 text-2xs font-bold text-accent tabular-nums"
                                aria-label={item.badgeLabel}
                              >
                                {item.badge}
                              </span>
                            )}
                            <ChevronRight className="size-4 shrink-0 text-line-dim" aria-hidden />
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

        {(onSignOut || extraFooter || !account) && (
          <section className="border-t border-line/10 pt-4 pb-2">
            <div className="flex flex-col gap-2.5">
              {!account && (
                <div className="flex items-center gap-2">
                  <InstallAppButton compact />
                  <ThemeToggle variant="icon" className="size-10" />
                  <SyncStatusIndicator compact />
                </div>
              )}
              {onSignOut && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSignOut();
                  }}
                  className="flex h-11 w-full cursor-pointer items-center justify-between rounded-xl border border-line/10 px-3.5 text-sm font-semibold text-line-dim transition-colors hover:border-signal-red/40 hover:text-signal-red"
                >
                  Sign out
                  <LogOut className="size-4" aria-hidden />
                </button>
              )}
              {extraFooter}
            </div>
          </section>
        )}
      </div>
    </Sheet>
  );
}
