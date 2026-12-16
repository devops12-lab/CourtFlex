import { useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import {
  Building2,
  CircleUserRound,
  ClipboardCheck,
  CreditCard,
  Database,
  Images,
  Ellipsis,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Receipt,
  ScrollText,
  Settings,
  ShieldCheck,
  Smartphone,
  Swords,
  TriangleAlert,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { useLogout, useMe, useOrganizerQueue } from "@courtflex/api";
import { cn, OfflineBanner, ThemeToggle, Wordmark } from "@courtflex/ui";
import {
  InstallAppButton,
  MobileMoreSheet,
  NotificationBell,
  NotificationInboxProvider,
  QuickJumpProvider,
  QuickJumpTrigger,
  RouteBreadcrumbs,
  RouteMemory,
  type BreadcrumbCrumb,
  type MobileNavGroup,
  type QuickJumpItem,
} from "@courtflex/features";

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
  tourId?: string;
}

/** `/billing?tab=plans` is its own menu entry, so links carry the tab they open. */
const navPath = (to: string) => to.split("?")[0];
const navTab = (to: string) => new URLSearchParams(to.split("?")[1] ?? "").get("tab");

function isNavActive(item: NavItem, pathname: string, tab: string | null) {
  const path = navPath(item.to);
  const onPage = item.end ? pathname === path : pathname === path || pathname.startsWith(`${path}/`);
  if (!onPage) return false;
  const want = navTab(item.to);
  if (want) return tab === want;
  // Billing owns the page unless the Plans tab is open.
  return path === "/billing" ? tab !== "plans" : true;
}

/** Sections are added here as they're built, so the menu never links to an empty page.
 *  A group with `roles` only shows to accounts holding one of those global roles. */
const navGroups: Array<{ label: string; items: NavItem[]; roles?: Array<"admin" | "sysadmin"> }> = [
  {
    label: "Overview",
    items: [
      { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true, tourId: "admin-dashboard" },
      { to: "/venues", label: "Venues", icon: Building2, tourId: "admin-venues" },
      { to: "/clubs", label: "Clubs", icon: Users, tourId: "admin-clubs" },
      { to: "/users", label: "Users", icon: UserRound, tourId: "admin-users" },
      { to: "/organizer-requests", label: "Organizers", icon: ClipboardCheck, tourId: "admin-organizers" },
    ],
  },
  {
    label: "Finance",
    items: [
      { to: "/billing", label: "Billing", icon: Receipt, tourId: "admin-billing" },
      { to: "/subscription-payments", label: "Subscription payments", icon: Wallet },
      { to: "/payment-channels", label: "Payment channels", icon: Smartphone },
      { to: "/billing?tab=plans", label: "Plans", icon: CreditCard },
    ],
  },
  {
    label: "Platform",
    items: [
      { to: "/competition", label: "Competition", icon: Swords, tourId: "admin-competition" },
      { to: "/announcements", label: "Announcements", icon: Megaphone },
      { to: "/advertisements", label: "Advertisements", icon: Images },
      { to: "/audit-log", label: "Audit log", icon: ScrollText },
      { to: "/settings", label: "Settings", icon: Settings, tourId: "admin-settings" },
    ],
  },
  {
    // Infrastructure: database snapshots/restores and the unified error log.
    label: "System",
    roles: ["sysadmin"],
    items: [
      { to: "/database-backups", label: "Database backups", icon: Database, tourId: "admin-database-backups" },
      { to: "/error-logs", label: "Error logs", icon: TriangleAlert, tourId: "admin-error-logs" },
    ],
  },
  {
    // Everyone has a profile, whatever their role: it's where their own account lives.
    label: "You",
    items: [{ to: "/profile", label: "Profile", icon: CircleUserRound }],
  },
];
export const nav: NavItem[] = navGroups.flatMap((group) => group.items);

const initials = (name: string | undefined) =>
  (name ?? "Admin")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

/** Phones fit four tabs; anything more goes under "More". */
const PHONE_TABS = 4;
const ADMIN_ROOTS = ["/"] as const;

function adminSectionTitle(pathname: string, tab: string | null): string {
  const match = nav.find((item) => isNavActive(item, pathname, tab));
  return match?.label ?? "Admin";
}

function adminBreadcrumbs(pathname: string): BreadcrumbCrumb[] {
  if (/^\/venues\/[^/]+/.test(pathname)) return [{ label: "Venues", to: "/venues" }, { label: "Venue details" }];
  if (/^\/clubs\/[^/]+/.test(pathname)) return [{ label: "Clubs", to: "/clubs" }, { label: "Club details" }];
  if (/^\/users\/[^/]+/.test(pathname)) return [{ label: "Users", to: "/users" }, { label: "User details" }];
  return [];
}

export function AdminLayout() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const me = useMe();
  const tab = new URLSearchParams(search).get("tab");
  // A quiet badge on the menu: organizers waiting for a decision.
  const organizerQueue = useOrganizerQueue({ status: "pending" });
  const waiting = organizerQueue.data?.counts.pending ?? 0;

  // The System group is infrastructure: it only shows to sysadmin accounts.
  const isSysadmin = me.data?.global_roles.includes("sysadmin") ?? false;
  const visibleNavGroups = useMemo(
    () => navGroups.filter((group) => !group.roles || group.roles.some((role) => (role === "sysadmin" ? isSysadmin : true))),
    [isSysadmin],
  );

  const quickItems = useMemo<QuickJumpItem[]>(
    () => [
      ...visibleNavGroups.flatMap((group) =>
        group.items.map((item) => ({
          id: `admin-${item.to}`,
          label: item.label,
          group: group.label,
          icon: item.icon,
          to: item.to,
        })),
      ),
    ],
    [visibleNavGroups],
  );

  const crumbs = adminBreadcrumbs(pathname);

  return (
    <QuickJumpProvider items={quickItems} onNavigate={(to) => navigate(to)}>
      <RouteMemory shell="admin" userId={me.data?.id} rootPaths={ADMIN_ROOTS} />
      <NotificationInboxProvider config={{ scope: "platform" }}>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-ball focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-ball-ink"
      >
        Skip to main content
      </a>
      <div className="app-shell flex min-h-dvh flex-col lg:flex-row">
        <aside className="app-sidebar hidden w-[17rem] shrink-0 flex-col border-r lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:flex lg:w-72">
          <div className="shrink-0 border-b border-line/10 px-5 pt-5 pb-4">
            <div className="flex items-center justify-between gap-3">
              <Link to="/" aria-label="CourtFlex admin home" className="inline-flex">
                <Wordmark />
              </Link>
              <NotificationBell />
            </div>
            <div className="mt-4 flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-field/25 bg-field/8 px-2.5 py-1 text-[0.65rem] font-bold tracking-[0.14em] text-success uppercase">
                <ShieldCheck className="size-3" aria-hidden />
                Admin
              </span>
              <span className="truncate text-xs text-line-dim">Control room</span>
            </div>
            <QuickJumpTrigger className="mt-3" />
          </div>
          <nav aria-label="Admin" className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-3 py-5">
            {visibleNavGroups.map((group) => (
              <div key={group.label}>
                <p className="mb-1.5 px-3 text-[0.63rem] font-bold tracking-[0.16em] text-line-dim/70 uppercase">
                  {group.label}
                </p>
                <div className="flex flex-col gap-0.5">
                  {group.items.map((item) => {
                    const { to, label, icon: Icon, end, tourId } = item;
                    const active = isNavActive(item, pathname, tab);
                    return (
                      <NavLink
                        key={label}
                        to={to}
                        end={end}
                        data-tour={tourId}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "relative flex h-10.5 shrink-0 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-[background-color,color,box-shadow] duration-200",
                          active
                            ? "app-active-nav"
                            : "text-line-dim hover:bg-court-raised/45 hover:text-line",
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            "absolute top-1/2 left-0 h-5 w-0.5 -translate-y-1/2 rounded-full bg-ball transition-opacity",
                            active ? "opacity-100" : "opacity-0",
                          )}
                        />
                        <span
                          className={cn(
                            "grid size-7 shrink-0 place-items-center rounded-lg transition-colors",
                            active ? "bg-ball/12 text-accent" : "text-line-dim/80",
                          )}
                        >
                          <Icon className="size-4" aria-hidden />
                        </span>
                        <span className="truncate">{label}</span>
                        {item.to === "/organizer-requests" && waiting > 0 && (
                          <span
                            className="ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ball/15 px-1.5 text-[0.65rem] font-bold text-accent tabular-nums"
                            aria-label={`${waiting} waiting`}
                          >
                            {waiting}
                          </span>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
          <div className="shrink-0 border-t border-line/10 p-3">
            <InstallAppButton className="mb-2" />
            <ThemeToggle labels={false} className="mb-2 w-full justify-between" />
            <UserBlock />
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col lg:pl-72">
          <OfflineBanner />
          {/* Phones only: the sidebar already says who you are on larger screens. */}
          <header className="app-topbar sticky top-0 z-30 flex h-[calc(4rem+env(safe-area-inset-top))] items-center gap-3 border-b px-4 pt-[env(safe-area-inset-top)] sm:px-6 lg:hidden">
            <Link to="/" aria-label="CourtFlex admin home" className="flex min-w-0 items-center gap-2.5">
              <Wordmark compact className="size-8 shrink-0" />
              <span className="min-w-0">
                <span className="block text-[0.6rem] font-bold tracking-[0.14em] text-success uppercase">
                  Admin
                </span>
                <span className="block truncate text-sm leading-tight font-semibold">
                  {adminSectionTitle(pathname, tab)}
                </span>
              </span>
            </Link>
            {/* The sidebar carries the bell and the account on desktop; phones get them here. */}
            <div className="ml-auto flex shrink-0 items-center gap-2">
              <QuickJumpTrigger compact />
              <NotificationBell />
              <UserBlock compact />
            </div>
          </header>
          <main id="main-content" className="flex-1 px-4 pt-6 pb-32 sm:px-6 md:px-8 md:pt-8 lg:px-10 lg:pb-12">
            <RouteBreadcrumbs crumbs={crumbs} />
            <div key={pathname} className="page-enter mx-auto max-w-6xl">
              <Outlet />
            </div>
          </main>
        </div>

        {nav.length > 1 && <PhoneNav waiting={waiting} />}
      </div>
      </NotificationInboxProvider>
    </QuickJumpProvider>
  );
}

function UserBlock({ compact }: { compact?: boolean }) {
  const me = useMe();
  const logout = useLogout();
  const signOut = () => logout.mutate(undefined, { onSettled: () => window.location.assign("/login") });
  if (compact) {
    return (
      <Link
        to="/profile"
        className="grid size-10 place-items-center overflow-hidden rounded-full border border-field/20 bg-field/8 text-xs font-bold text-success transition-colors hover:bg-field/15"
        aria-label={`Your profile, ${me.data?.name ?? ""}`}
        title="Your profile"
      >
        {me.data?.avatar_url ? (
          <img src={me.data.avatar_url} alt="" className="size-full object-cover" />
        ) : (
          initials(me.data?.name)
        )}
      </Link>
    );
  }
  return (
    <div className="rounded-2xl border border-line/10 bg-court-deep/35 p-2.5">
      <div className="flex items-center gap-2.5">
        <Link
          to="/profile"
          className="group -m-1 flex min-w-0 flex-1 items-center gap-2.5 rounded-xl p-1 transition-colors hover:bg-court-raised/45"
          aria-label={`Your profile, ${me.data?.name ?? ""}`}
          title="Your profile"
        >
          <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full border border-field/20 bg-field/8 text-xs font-bold text-success">
            {me.data?.avatar_url ? (
              <img src={me.data.avatar_url} alt="" className="size-full object-cover" />
            ) : (
              initials(me.data?.name)
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{me.data?.name}</span>
            <span className="block truncate text-[0.68rem] text-line-dim">{me.data?.email}</span>
          </span>
        </Link>
        <button
          type="button"
          onClick={signOut}
          className="grid size-8 shrink-0 place-items-center rounded-full text-line-dim transition-colors hover:bg-court-raised hover:text-line"
          aria-label="Sign out"
          title="Sign out"
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </div>
  );
}

function PhoneNav({ waiting }: { waiting: number }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const { pathname, search } = useLocation();
  const tab = new URLSearchParams(search).get("tab");
  const me = useMe();
  const isSysadmin = me.data?.global_roles.includes("sysadmin") ?? false;
  const phoneNav = useMemo(
    () =>
      navGroups
        .filter((group) => !group.roles || group.roles.some((role) => (role === "sysadmin" ? isSysadmin : true)))
        .flatMap((group) => group.items),
    [isSysadmin],
  );
  const overflow = phoneNav.length > PHONE_TABS;
  const tabs = overflow ? phoneNav.slice(0, PHONE_TABS - 1) : phoneNav;
  const rest = overflow ? phoneNav.slice(PHONE_TABS - 1) : [];
  const restActive = rest.some((i) => isNavActive(i, pathname, tab));
  const tabClass = (active: boolean) =>
    cn(
      "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[0.6rem] font-semibold transition-colors min-[360px]:text-[0.63rem]",
      active ? "text-accent" : "text-line-dim",
    );

  const moreGroups: MobileNavGroup[] = navGroups
    .filter((group) => !group.roles || group.roles.some((role) => (role === "sysadmin" ? isSysadmin : true)))
    .map((group) => ({
      label: group.label,
      items: group.items
        .filter((item) => rest.includes(item))
        .map((item) => ({
          to: item.to,
          label: item.label,
          icon: item.icon,
          end: item.end,
          active: isNavActive(item, pathname, tab),
          badge: item.to === "/organizer-requests" ? waiting : undefined,
        })),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <>
      <nav
        aria-label="Admin"
        className="app-dock fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex rounded-2xl p-1.5 lg:hidden"
      >
        {tabs.map((item) => {
          const { to, label, icon: Icon, end, tourId } = item;
          const active = isNavActive(item, pathname, tab);
          return (
            <NavLink
              key={label}
              to={to}
              end={end}
              data-tour={tourId}
              aria-current={active ? "page" : undefined}
              className={tabClass(active)}
            >
              <span
                className={cn(
                  "grid h-7 min-w-9 place-items-center rounded-full px-2 transition-colors",
                  active ? "bg-ball/14" : "",
                )}
              >
                <Icon className="size-[1.15rem]" aria-hidden />
              </span>
              <span className="max-w-full truncate">{label}</span>
            </NavLink>
          );
        })}
        <button
          type="button"
          data-tour="mobile-more"
          className={tabClass(restActive)}
          onClick={() => setMoreOpen(true)}
        >
          <span
            className={cn(
              "grid h-7 min-w-9 place-items-center rounded-full px-2 transition-colors",
              restActive ? "bg-ball/14" : "",
            )}
          >
            <Ellipsis className="size-[1.15rem]" aria-hidden />
          </span>
          <span>More</span>
        </button>
      </nav>
      <MobileMoreSheet
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="Admin menu"
        description="Users, finance, platform modules, and app preferences."
        groups={moreGroups}
      />
    </>
  );
}
