import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import {
  Building2,
  CircleUserRound,
  ClipboardCheck,
  CreditCard,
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
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import { useLogout, useMe, useOrganizerQueue } from "@courtflex/api";
import { cn, OfflineBanner, Sheet, ThemeToggle, Wordmark } from "@courtflex/ui";
import { InstallAppButton, NotificationBell, NotificationInboxProvider, RoleTourProvider, TourTriggerButton } from "@courtflex/features";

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

/** Sections are added here as they're built, so the menu never links to an empty page. */
const navGroups: Array<{ label: string; items: NavItem[] }> = [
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

export function AdminLayout() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const me = useMe();
  const tab = new URLSearchParams(search).get("tab");
  // A quiet badge on the menu: organizers waiting for a decision.
  const organizerQueue = useOrganizerQueue({ status: "pending" });
  const waiting = organizerQueue.data?.counts.pending ?? 0;
  return (
    <RoleTourProvider role="admin" userId={me.data?.id} onNavigate={(route) => navigate(route)}>
      <NotificationInboxProvider config={{ scope: "platform" }}>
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
                Super Admin
              </span>
              <span className="truncate text-xs text-line-dim">Control room</span>
            </div>
          </div>
          <nav aria-label="Admin" className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-3 py-5">
            {navGroups.map((group) => (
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
            <TourTriggerButton className="mb-2" />
            <ThemeToggle labels={false} className="mb-2 w-full justify-between" />
            <UserBlock />
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col lg:pl-72">
          <OfflineBanner />
          {/* Phones only: the sidebar already says who you are on larger screens. */}
          <header className="app-topbar sticky top-0 z-30 flex h-[calc(4rem+env(safe-area-inset-top))] items-center gap-3 border-b px-4 pt-[env(safe-area-inset-top)] sm:px-6 lg:hidden">
            <Link to="/" aria-label="CourtFlex admin home">
              <Wordmark compact />
            </Link>
            <p className="rounded-full border border-field/25 bg-field/8 px-2.5 py-1 text-[0.65rem] font-bold tracking-[0.12em] text-success uppercase">
              Admin
            </p>
            {/* The sidebar carries the bell and the account on desktop; phones get them here. */}
            <div className="ml-auto flex items-center gap-2">
              <InstallAppButton compact />
              <TourTriggerButton compact />
              <ThemeToggle variant="icon" />
              <NotificationBell />
              <UserBlock compact />
            </div>
          </header>
          <main className="flex-1 px-4 pt-6 pb-32 sm:px-6 md:px-8 md:pt-8 lg:px-10 lg:pb-12">
            <div key={pathname} className="page-enter mx-auto max-w-6xl">
              <Outlet />
            </div>
          </main>
        </div>

        {nav.length > 1 && <PhoneNav />}
      </div>
      </NotificationInboxProvider>
    </RoleTourProvider>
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

function PhoneNav() {
  const [moreOpen, setMoreOpen] = useState(false);
  const { pathname, search } = useLocation();
  const tab = new URLSearchParams(search).get("tab");
  const overflow = nav.length > PHONE_TABS;
  const tabs = overflow ? nav.slice(0, PHONE_TABS - 1) : nav;
  const rest = overflow ? nav.slice(PHONE_TABS - 1) : [];
  const restActive = rest.some((i) => isNavActive(i, pathname, tab));
  const tabClass = (active: boolean) =>
    cn(
      "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[0.63rem] font-semibold transition-colors",
      active ? "text-accent" : "text-line-dim",
    );
  return (
    <>
      <nav
        aria-label="Admin"
        className="app-dock fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex rounded-2xl p-1.5 lg:hidden"
      >
        {tabs.map((item) => {
          const { to, label, icon: Icon, end } = item;
          const active = isNavActive(item, pathname, tab);
          return (
            <NavLink
              key={label}
              to={to}
              end={end}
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
        {overflow && (
          <button type="button" className={tabClass(restActive)} onClick={() => setMoreOpen(true)}>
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
        )}
      </nav>
      <Sheet open={moreOpen} onClose={() => setMoreOpen(false)} title="More">
        <ul className="-mx-2 flex flex-col">
          {rest.map((item) => {
            const { to, label, icon: Icon } = item;
            const active = isNavActive(item, pathname, tab);
            return (
              <li key={label}>
                <NavLink
                  to={to}
                  onClick={() => setMoreOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-14 items-center gap-3 rounded-sm px-2 font-semibold",
                    active ? "text-line" : "text-line-dim hover:text-line",
                  )}
                >
                  <Icon className="size-5" aria-hidden />
                  {label}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </Sheet>
    </>
  );
}
