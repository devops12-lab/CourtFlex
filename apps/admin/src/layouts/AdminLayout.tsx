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
  MessageSquareHeart,
  MessagesSquare,
  Receipt,
  ScrollText,
  Settings,
  ShieldCheck,
  Smartphone,
  Swords,
  TriangleAlert,
  CloudCog,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { useLogout, useMe, useOrganizerQueue } from "@courtflex/api";
import {
  AppSidebar,
  cn,
  OfflineBanner,
  SidebarFooter,
  SidebarHeader,
  SidebarNav,
  SidebarNavGroup,
  SidebarNavItemContent,
  sidebarContentOffsetClass,
  sidebarNavItemClass,
  ThemeToggle,
  useScrolled,
  useSidebarCollapsed,
  Wordmark,
} from "@courtflex/ui";
import {
  InstallAppButton,
  MobileMoreSheet,
  NotificationBell,
  NotificationInboxProvider,
  OfflineSyncProvider,
  PageSuspense,
  QuickJumpProvider,
  QuickJumpTrigger,
  loadAdminGuides,
  PageGuide,
  RouteBreadcrumbs,
  RouteMemory,
  SyncStatusIndicator,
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
  /** Who sees it. Without this, the group's roles, or else Admins only. */
  roles?: Role[];
}

type Role = "admin" | "sysadmin";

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
const navGroups: Array<{ label: string; items: NavItem[]; roles?: Role[] }> = [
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
      { to: "/community-feed", label: "Community feed", icon: MessagesSquare, roles: ["admin", "sysadmin"] },
      { to: "/advertisements", label: "Advertisements", icon: Images, roles: ["admin", "sysadmin"] },
      { to: "/feedback", label: "Feedback", icon: MessageSquareHeart },
      { to: "/audit-log", label: "Audit log", icon: ScrollText },
      { to: "/sync-health", label: "Offline sync", icon: CloudCog, roles: ["admin", "sysadmin"] },
      { to: "/settings", label: "Settings", icon: Settings, tourId: "admin-settings" },
    ],
  },
  {
    // Infrastructure: database snapshots/restores and the unified error log.
    label: "System",
    roles: ["sysadmin"],
    items: [
      {
        to: "/database-backups",
        label: "Database backups",
        icon: Database,
        tourId: "admin-database-backups",
      },
      { to: "/error-logs", label: "Error logs", icon: TriangleAlert, tourId: "admin-error-logs" },
    ],
  },
  {
    // Everyone has a profile, whatever their role: it's where their own account lives.
    label: "You",
    items: [{ to: "/profile", label: "Profile", icon: CircleUserRound, roles: ["admin", "sysadmin"] }],
  },
];

/** The sections an account can open, by its global roles. Empty groups drop out. */
function navFor(roles: readonly string[]) {
  const has = (allowed: Role[]) => allowed.some((role) => roles.includes(role));
  return navGroups
    .filter((group) => !group.roles || has(group.roles))
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => has(item.roles ?? group.roles ?? ["admin"])),
    }))
    .filter((group) => group.items.length > 0);
}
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
  if (/^\/venues\/[^/]+/.test(pathname))
    return [{ label: "Venues", to: "/venues" }, { label: "Venue details" }];
  if (/^\/clubs\/[^/]+/.test(pathname)) return [{ label: "Clubs", to: "/clubs" }, { label: "Club details" }];
  if (/^\/users\/[^/]+/.test(pathname)) return [{ label: "Users", to: "/users" }, { label: "User details" }];
  return [];
}

export function AdminLayout() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const me = useMe();
  const tab = new URLSearchParams(search).get("tab");
  const roles = me.data?.global_roles;
  const isAdmin = roles?.includes("admin") ?? false;
  // A quiet badge on the menu: organizers waiting for a decision.
  const organizerQueue = useOrganizerQueue({ status: "pending" }, { enabled: isAdmin });
  const waiting = organizerQueue.data?.counts.pending ?? 0;

  // Admins see everything but the System group; System Admins see the feed and System.
  const visibleNavGroups = useMemo(() => navFor(roles ?? []), [roles]);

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

  // The hamburger lists every section this account can open, in one sheet.
  const menuGroups = useMemo<MobileNavGroup[]>(() => {
    const groups = visibleNavGroups.map((group) => ({
      label: group.label,
      items: group.items.map((item) => ({
        to: item.to,
        label: item.label,
        icon: item.icon,
        end: item.end,
        badge: item.to === "/organizer-requests" ? waiting : undefined,
      })),
    }));
    return groups.filter((group) => group.items.length > 0);
  }, [visibleNavGroups, waiting]);

  const [menuOpen, setMenuOpen] = useState(false);
  // A scrolled page turns the top bar into a floating one, with the menu still in reach.
  const scrolled = useScrolled();
  const { collapsed: sidebarCollapsed, toggle: toggleSidebar } = useSidebarCollapsed();
  const logout = useLogout();
  const signOut = () => logout.mutate(undefined, { onSettled: () => window.location.assign("/login") });

  const crumbs = adminBreadcrumbs(pathname);

  return (
    <OfflineSyncProvider>
      <QuickJumpProvider items={quickItems} onNavigate={(to) => navigate(to)}>
        <RouteMemory shell="admin" userId={me.data?.id} rootPaths={ADMIN_ROOTS} />
        <NotificationInboxProvider config={{ scope: "platform", personalInbox: !isAdmin }}>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-ball focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-ball-ink"
          >
            Skip to main content
          </a>
          <div className="app-shell flex min-h-dvh flex-col md:flex-row">
            <AppSidebar collapsed={sidebarCollapsed} onToggle={toggleSidebar}>
              <SidebarHeader
                collapsed={sidebarCollapsed}
                brand={
                  <Link
                    to="/"
                    aria-label="CourtFlex admin home"
                    title="CourtFlex admin home"
                    className="inline-flex shrink-0 items-center"
                  >
                    <Wordmark
                      size="sm"
                      compact={sidebarCollapsed}
                      className={sidebarCollapsed ? "size-8" : undefined}
                    />
                  </Link>
                }
                actions={<NotificationBell />}
                meta={
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-field/25 bg-field/8 px-2.5 py-0.5 text-2xs font-bold tracking-[0.14em] text-success uppercase">
                      <ShieldCheck className="size-3" aria-hidden />
                      Admin
                    </span>
                    <span className="truncate text-[0.72rem] text-line-dim">Control room</span>
                  </div>
                }
              >
                <QuickJumpTrigger
                  compact={sidebarCollapsed}
                  className={sidebarCollapsed ? "size-9" : undefined}
                />
              </SidebarHeader>

              <SidebarNav label="Admin" collapsed={sidebarCollapsed}>
                {visibleNavGroups.map((group, idx) => (
                  <SidebarNavGroup
                    key={group.label}
                    label={group.label}
                    collapsed={sidebarCollapsed}
                    showDivider={idx > 0}
                  >
                    {group.items.map((item) => {
                      const { to, label, icon: Icon, end, tourId } = item;
                      const active = isNavActive(item, pathname, tab);
                      const badge = item.to === "/organizer-requests" ? waiting : undefined;
                      return (
                        <NavLink
                          key={label}
                          to={to}
                          end={end}
                          data-tour={tourId}
                          title={sidebarCollapsed ? label : undefined}
                          aria-label={sidebarCollapsed ? label : undefined}
                          aria-current={active ? "page" : undefined}
                          className={sidebarNavItemClass({ active, collapsed: sidebarCollapsed })}
                        >
                          <SidebarNavItemContent
                            icon={<Icon className="size-4" aria-hidden />}
                            label={label}
                            active={active}
                            collapsed={sidebarCollapsed}
                            badge={badge}
                          />
                        </NavLink>
                      );
                    })}
                  </SidebarNavGroup>
                ))}
              </SidebarNav>

              <SidebarFooter collapsed={sidebarCollapsed}>
                {sidebarCollapsed ? (
                  <div className="flex flex-col items-center gap-2">
                    <InstallAppButton compact className="size-9" />
                    <ThemeToggle variant="icon" className="size-9" />
                    <SyncStatusIndicator compact className="size-9" />
                    <UserBlock compact />
                    <button
                      type="button"
                      onClick={signOut}
                      className="grid size-9 shrink-0 place-items-center rounded-full text-line-dim transition-colors hover:bg-court-raised hover:text-line"
                      aria-label="Sign out"
                      title="Sign out"
                    >
                      <LogOut className="size-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="mb-2.5 flex w-full items-center gap-2.5">
                      <InstallAppButton compact className="h-10 w-auto flex-1 rounded-2xl" />
                      <ThemeToggle variant="icon" className="h-10 w-auto flex-1 rounded-2xl" />
                      <SyncStatusIndicator compact className="h-10 w-auto flex-1 rounded-2xl" />
                    </div>
                    <UserBlock />
                  </>
                )}
              </SidebarFooter>
            </AppSidebar>

            <div className={sidebarContentOffsetClass(sidebarCollapsed)}>
              <OfflineBanner />
              {/* Phones only: the sidebar already says who you are on tablet and desktop. */}
              <header className="sticky top-0 z-30 px-2 pt-[env(safe-area-inset-top)] md:hidden">
                <div
                  className={cn(
                    "flex h-14 items-center gap-2 rounded-2xl border px-3 transition-[background-color,border-color,box-shadow] duration-300",
                    scrolled
                      ? "app-topbar border-line/15 shadow-[0_18px_45px_-28px_rgb(0_0_0/0.95)]"
                      : "border-transparent",
                  )}
                >
                  <Link
                    to="/"
                    aria-label="CourtFlex admin home"
                    className="flex min-w-0 items-center gap-2.5"
                  >
                    <Wordmark compact className="size-8 shrink-0" />
                    <span className="min-w-0">
                      <span className="block text-2xs font-bold tracking-[0.14em] text-success uppercase">
                        Admin
                      </span>
                      <span className="block truncate text-sm leading-tight font-semibold">
                        {adminSectionTitle(pathname, tab)}
                      </span>
                    </span>
                  </Link>
                  <div className="ml-auto flex shrink-0 items-center gap-2">
                    <NotificationBell />
                    <ThemeToggle variant="icon" className="size-10" />
                  </div>
                </div>
              </header>
              <MobileMoreSheet
                open={menuOpen}
                onClose={() => setMenuOpen(false)}
                title="Admin menu"
                description="Every section your account can open, plus app preferences."
                account={{
                  name: me.data?.name ?? "Admin",
                  email: me.data?.email ?? "",
                  role: isAdmin ? "Admin" : "System Admin",
                  detail: roles?.includes("sysadmin") ? "CourtFlex" : undefined,
                }}
                onSignOut={signOut}
                groups={menuGroups}
              />
              <main
                id="main-content"
                className="flex-1 px-4 pt-6 pb-28 sm:px-6 md:px-8 md:pt-8 md:pb-10 lg:px-10 lg:pb-12"
              >
                <PageGuide load={loadAdminGuides} role="admin">
                  <RouteBreadcrumbs crumbs={crumbs} />
                </PageGuide>
                <div key={pathname} className="page-enter mx-auto max-w-6xl">
                  <PageSuspense>
                    <Outlet />
                  </PageSuspense>
                </div>
              </main>
            </div>

            {nav.length > 1 && <PhoneNav onOpenMore={() => setMenuOpen(true)} />}
          </div>
        </NotificationInboxProvider>
      </QuickJumpProvider>
    </OfflineSyncProvider>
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
            <span className="block truncate text-2xs text-line-dim">{me.data?.email}</span>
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

function PhoneNav({ onOpenMore }: { onOpenMore: () => void }) {
  const { pathname, search } = useLocation();
  const tab = new URLSearchParams(search).get("tab");
  const me = useMe();
  const roles = me.data?.global_roles;
  const phoneNav = useMemo(() => navFor(roles ?? []).flatMap((group) => group.items), [roles]);
  const overflow = phoneNav.length > PHONE_TABS;
  const tabs = overflow ? phoneNav.slice(0, PHONE_TABS - 1) : phoneNav;
  const rest = overflow ? phoneNav.slice(PHONE_TABS - 1) : [];
  const restActive = rest.some((i) => isNavActive(i, pathname, tab));
  const tabClass = (active: boolean) =>
    cn(
      "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-2xs font-semibold transition-[color,transform] duration-150 active:scale-95 min-[360px]:text-2xs",
      active ? "text-accent" : "text-line-dim",
    );

  return (
    <nav
      aria-label="Admin"
      className="app-dock fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex rounded-2xl p-1.5 md:hidden"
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
                "grid h-7 min-w-10 place-items-center rounded-full px-2 transition-colors",
                active ? "bg-ball/18 ring-1 ring-ball/25" : "",
              )}
            >
              <Icon className="size-[1.15rem]" aria-hidden />
            </span>
            <span className="max-w-full truncate">{label}</span>
          </NavLink>
        );
      })}
      <button type="button" data-tour="mobile-more" className={tabClass(restActive)} onClick={onOpenMore}>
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
  );
}
