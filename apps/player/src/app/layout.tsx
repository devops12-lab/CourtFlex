import { useEffect } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import {
  Award,
  CalendarCheck,
  House,
  LogOut,
  MapPinned,
  Medal,
  Megaphone,
  Swords,
  Trophy,
  UserRound,
  Users,
} from "lucide-react";
import { ApiError, useLogout, useMe, useProfile, type Me } from "@courtflex/api";
import { cn, ErrorState, OfflineBanner, PageLoader, ThemeToggle, useOnline, Wordmark } from "@courtflex/ui";
import { InstallAppButton, RoleTourProvider, TourTriggerButton } from "@courtflex/features";
import { SiteFooter, SiteHeader } from "../pages/landing/LandingPage";
import { OfflinePage } from "../pages/OfflinePage";
import { NotificationBell, NotificationCenterProvider } from "../components/NotificationCenter";
import { PlayerAvatar } from "../components/PlayerAvatar";
import { portalEntry } from "./portal";

/**
 * Venue staff and owners work in the venue portal, not the player app, so a player
 * address sends them across. It's a separate app at /owner or /staff: a full page load.
 */
function LeaveForPortal({ to }: { to: string }) {
  useEffect(() => window.location.replace(to), [to]);
  return <PageLoader />;
}

const venuePortal = (me: Me | undefined) => {
  if (!me) return null;
  if (me.global_roles.includes("sysadmin")) return "/sysadmin/panel";
  if (me.global_roles.includes("admin")) return "/admin/";
  if (!me.is_organizer && me.memberships.length > 0) return portalEntry(me.memberships).href;
  return null;
};

/** Organizer accounts work at /organizer, not in the player app. */
const organizerPath = (pathname: string) => /^\/organizer(\/|$)/.test(pathname);

/** Restores the cookie session; sends signed-out people to /login. */
export function RequireSession() {
  const me = useMe();
  const online = useOnline();
  const location = useLocation();
  // A fresh offline launch has no session data yet. Keep the working app (with its
  // banner) if the session is already loaded; only take over on a cold offline open.
  if (!online && !me.data) return <OfflinePage onRetry={me.refetch} />;
  if (me.isPending) return <PageLoader />;
  if (me.error) {
    if (me.error instanceof ApiError && me.error.isUnauthenticated) {
      return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
    }
    return (
      <div className="mx-auto max-w-lg p-6 pt-24">
        <ErrorState message={me.error.message} onRetry={() => me.refetch()} />
      </div>
    );
  }
  const portal = venuePortal(me.data);
  if (portal) return <LeaveForPortal to={portal} />;
  return <Outlet />;
}

/**
 * Pages anyone can open (court search, courts, venues). Signed-in players see
 * them inside the app; visitors get the public site header and footer.
 */
export function PublicOrPlayer() {
  const me = useMe();
  const { pathname, search } = useLocation();
  // These pages have viewport-fixed controls. A transformed wrapper would pin them to the page bottom.
  const keepFixed = pathname === "/courts" || /^\/venues\/[^/]+\/book\/?$/.test(pathname);
  // A visitor's "not signed in" answer is a 401, so this query has no data. Asking again puts it
  // back into "loading", and showing the boot loader then would unmount the page and throw away
  // whatever the visitor is filling in (a guest booking, a booking lookup). Only the first
  // answer, which arrives before anything is on screen, may show the loader.
  if (me.isPending && !me.isFetched) return <PageLoader />;
  // Venue accounts keep these pages public: they see the site as a visitor, without the player app.
  // These pages are public, so organizer and venue accounts keep them too — as visitors would, not
  // inside the player app the organizer doesn't have.
  const venueAccount = me.data ? !!venuePortal(me.data) : false;
  const organizerAccount = !!me.data?.is_organizer;
  if (me.data && !venueAccount && !organizerAccount) {
    if (!me.data.email_verified) return <Navigate to="/verify" replace />;
    if (me.data.needs_onboarding) {
      return <Navigate to={`/onboarding?next=${encodeURIComponent(pathname + search)}`} replace />;
    }
    return <PlayerLayout />;
  }
  return (
    <div className="flex min-h-dvh flex-col">
      <OfflineBanner />
      <SiteHeader />
      <main className="flex-1 px-4 pt-6 pb-16 sm:px-6">
        <div key={pathname} className={keepFixed ? undefined : "page-enter"}>
          <Outlet />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

/** New accounts verify their email and set up a profile before anything else. */
export function RequirePlayerReady() {
  const me = useMe();
  const { pathname, search } = useLocation();
  if (!me.data) return null;
  const portal = venuePortal(me.data);
  if (portal) return <LeaveForPortal to={portal} />;
  // An organizer's home is the organizer dashboard: player pages send them there.
  if (me.data.is_organizer && !organizerPath(pathname)) return <Navigate to="/organizer" replace />;
  if (!me.data.email_verified) return <Navigate to="/verify" replace />;
  if (me.data.needs_onboarding) {
    return <Navigate to={`/onboarding?next=${encodeURIComponent(pathname + search)}`} replace />;
  }
  return <Outlet />;
}

/**
 * Restricts `/organizer/*` strictly to accounts with organizer privileges.
 * Plain players are sent back to `/home` before the organizer shell mounts.
 */
export function RequireOrganizer() {
  const me = useMe();
  if (!me.data) return null;
  if (!me.data.is_organizer && !me.data.can_organize) {
    return <Navigate to="/home" replace />;
  }
  return <Outlet />;
}

// Blueprint §10.2.4: Home, Courts, bookings, Open play, then clubs and you.
const navGroups = [
  {
    label: "Play",
    items: [
      { to: "/home", label: "Home", icon: House, tourId: "player-home" },
      { to: "/courts", label: "Find courts", icon: MapPinned, tourId: "player-courts" },
      { to: "/bookings", label: "My bookings", icon: CalendarCheck, tourId: "player-bookings" },
      { to: "/sessions", label: "Open play", icon: Trophy, tourId: "player-sessions" },
    ],
  },
  {
    label: "Compete",
    items: [
      { to: "/matches", label: "Matches", icon: Swords, tourId: "player-matches" },
      { to: "/rankings", label: "Rankings", icon: Medal, tourId: "player-rankings" },
      { to: "/tournaments", label: "Tournaments", icon: Award, tourId: "player-tournaments" },
    ],
  },
  {
    label: "Community",
    items: [
      { to: "/clubs", label: "Clubs", icon: Users, tourId: "player-clubs" },
      { to: "/me", label: "Profile & games", icon: UserRound, tourId: "player-me" },
    ],
  },
];
const nav = navGroups.flatMap((group) => group.items);

// Phones get five tabs; "Me" moves to the top bar.
// Phones fit five tabs: Matches, Rankings and Tournaments are linked from Me there.
const phoneNav = nav
  .filter((n) => !["/me", "/matches", "/rankings", "/tournaments"].includes(n.to))
  // Five tabs leave little room on small phones; "Bookings" keeps the labels apart.
  .map((n) => ({ ...n, label: n.to === "/bookings" ? "Bookings" : n.label }));

/**
 * Mobile first: a bottom tab bar below desktop, a sidebar from large
 * screens up so tablets keep a full-width working area.
 */
export function PlayerLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  // Keep the booking action bar and mobile filter sheet fixed, and in the tab order.
  const keepFixed = pathname === "/courts" || /^\/venues\/[^/]+\/book\/?$/.test(pathname);
  const me = useMe();
  const profile = useProfile();
  const logout = useLogout();

  const signOut = () => logout.mutate(undefined, { onSettled: () => window.location.assign("/login") });
  // The same avatar as the profile page: the uploaded photo, or the chosen illustration.
  const avatar = {
    name: profile.data?.display_name ?? me.data?.name ?? "Player",
    src: profile.data?.avatar_url ?? me.data?.avatar_url,
    style: profile.data?.avatar_style,
    frame: profile.data?.avatar_frame,
  };

  return (
    <RoleTourProvider role="player" userId={me.data?.id} onNavigate={(route) => navigate(route)}>
      <NotificationCenterProvider>
        <div className="app-shell flex min-h-dvh flex-col lg:flex-row">
        <aside className="app-sidebar hidden w-[17rem] shrink-0 flex-col border-r lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:flex lg:w-72">
          <div className="shrink-0 border-b border-line/10 px-5 pt-5 pb-4">
            <div className="flex items-center justify-between gap-3">
              <Link to="/home" aria-label="CourtFlex home" className="inline-flex">
                <Wordmark />
              </Link>
              <NotificationBell />
            </div>
            <div className="mt-4 flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-ball/25 bg-ball/8 px-2.5 py-1 text-[0.65rem] font-bold tracking-[0.14em] text-accent uppercase">
                <span className="size-1.5 rounded-full bg-ball" aria-hidden />
                Player
              </span>
              <span className="text-xs text-line-dim">Play more. Book less.</span>
            </div>
          </div>

          <nav aria-label="Main" className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-3 py-5">
            {navGroups.map((group) => (
              <div key={group.label}>
                <p className="mb-1.5 px-3 text-[0.63rem] font-bold tracking-[0.16em] text-line-dim/70 uppercase">
                  {group.label}
                </p>
                <div className="flex flex-col gap-0.5">
                  {group.items.map(({ to, label, icon: Icon, tourId }) => (
                    <NavLink
                      key={to}
                      to={to}
                      data-tour={tourId}
                      className={({ isActive }) =>
                        cn(
                          "relative flex h-10.5 shrink-0 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-[background-color,color,box-shadow] duration-200",
                          isActive
                            ? "app-active-nav"
                            : "text-line-dim hover:bg-court-raised/45 hover:text-line",
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <span
                            aria-hidden
                            className={cn(
                              "absolute top-1/2 left-0 h-5 w-0.5 -translate-y-1/2 rounded-full bg-ball transition-opacity",
                              isActive ? "opacity-100" : "opacity-0",
                            )}
                          />
                          <span
                            className={cn(
                              "grid size-7 shrink-0 place-items-center rounded-lg transition-colors",
                              isActive ? "bg-ball/12 text-accent" : "text-line-dim/80",
                            )}
                          >
                            <Icon className="size-4" aria-hidden />
                          </span>
                          {label}
                        </>
                      )}
                    </NavLink>
                  ))}
                </div>
              </div>
            ))}
          </nav>

          <div className="shrink-0 border-t border-line/10 p-3">
            <InstallAppButton className="mb-2" />
            <TourTriggerButton className="mb-2" />
            <ThemeToggle labels={false} className="mb-2 w-full justify-between" />
            <div className="rounded-2xl border border-line/10 bg-court-deep/35 p-2.5">
              <div className="flex items-center gap-2.5">
                <PlayerAvatar name={avatar.name} src={avatar.src} style={avatar.style} frame={avatar.frame} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{me.data?.name}</span>
                  <span className="block truncate text-xs text-line-dim">{me.data?.email}</span>
                </span>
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
              {me.data?.can_organize && (
                <Link
                  to="/organizer"
                  className="mt-2 flex h-8 items-center justify-center gap-1.5 rounded-full border border-ball/25 bg-ball/8 text-xs font-semibold text-accent transition-colors hover:bg-ball/15"
                >
                  <Megaphone className="size-3.5" aria-hidden />
                  Organizer dashboard
                </Link>
              )}
              {!!me.data?.memberships.length && (
                <a
                  href={portalEntry(me.data.memberships).href}
                  className="mt-2 flex h-8 items-center justify-center gap-1.5 rounded-full border border-line/12 text-xs font-semibold text-line-dim transition-colors hover:border-line/25 hover:text-line"
                >
                  Switch to {portalEntry(me.data.memberships).name}
                </a>
              )}
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col lg:pl-72">
          <OfflineBanner />
          <header className="app-topbar sticky top-0 z-30 flex h-[calc(4rem+env(safe-area-inset-top))] items-center justify-between border-b px-4 pt-[env(safe-area-inset-top)] lg:hidden">
            <Link to="/home" aria-label="CourtFlex home" className="flex min-h-11 items-center gap-2.5">
              <Wordmark compact className="size-8" />
              <span>
                <span className="block text-[0.6rem] font-bold tracking-[0.16em] text-accent uppercase">
                  Player
                </span>
                <span className="block text-sm leading-tight font-semibold">CourtFlex</span>
              </span>
            </Link>
            <div className="flex items-center gap-2">
              <InstallAppButton compact />
              <TourTriggerButton compact />
              <ThemeToggle variant="icon" />
              <NotificationBell />
              <NavLink
                to="/me"
                aria-label="Me"
                className={({ isActive }) =>
                  cn(
                    "rounded-full transition-shadow",
                    isActive ? "ring-2 ring-ball/60" : "hover:ring-2 hover:ring-line/20",
                  )
                }
              >
                <PlayerAvatar
                  name={avatar.name}
                  src={avatar.src}
                  style={avatar.style}
                  frame={avatar.frame}
                  size="sm"
                  className="size-11"
                />
              </NavLink>
            </div>
          </header>
          <main className="flex-1 px-4 pt-6 pb-32 sm:px-6 md:px-8 md:pt-8 lg:px-10 lg:pb-12">
            {/* Keyed by page, so each new page settles in. */}
            <div key={pathname} className={keepFixed ? undefined : "page-enter"}>
              <Outlet />
            </div>
          </main>
        </div>

        <nav
          aria-label="Main"
          className="app-dock fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex rounded-2xl p-1.5 lg:hidden"
        >
          {phoneNav.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[0.56rem] font-semibold transition-colors min-[360px]:text-[0.6rem]",
                  isActive ? "text-accent" : "text-line-dim",
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      "grid h-7 min-w-9 place-items-center rounded-full px-2 transition-colors",
                      isActive ? "bg-ball/14" : "",
                    )}
                  >
                    <Icon className="size-[1.15rem]" aria-hidden />
                  </span>
                  <span className="block w-full truncate text-center">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
      </div>
      </NotificationCenterProvider>
    </RoleTourProvider>
  );
}
