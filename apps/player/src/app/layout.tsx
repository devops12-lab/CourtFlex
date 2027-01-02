import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import {
  Award,
  CalendarCheck,
  Ellipsis,
  House,
  LogOut,
  MapPinned,
  Medal,
  Megaphone,
  MessageSquareHeart,
  MessagesSquare,
  ShieldCheck,
  Sparkles,
  Swords,
  Trophy,
  UserRound,
  Users,
} from "lucide-react";
import {
  ApiError,
  isOfflineSyncEnabled,
  offlineManager,
  useLogout,
  useMe,
  useProfile,
  type LogoutSafetyCheck,
  type Me,
  pagePath,
} from "@courtflex/api";
import {
  AppSidebar,
  cn,
  ErrorState,
  OfflineBanner,
  PageLoader,
  SidebarFooter,
  SidebarHeader,
  SidebarNav,
  SidebarNavGroup,
  SidebarNavItemContent,
  sidebarContentOffsetClass,
  sidebarNavItemClass,
  ThemeToggle,
  useOnline,
  useScrolled,
  useSidebarCollapsed,
  Wordmark,
} from "@courtflex/ui";
import {
  InstallAppButton,
  LogoutSyncGuardDialog,
  MobileMoreSheet,
  OfflineSyncProvider,
  QuickJumpProvider,
  QuickJumpTrigger,
  loadPlayerGuides,
  PageGuide,
  RouteBreadcrumbs,
  RouteMemory,
  SyncStatusIndicator,
  TabCountBadge,
  useFeedBadge,
  type BreadcrumbCrumb,
  type QuickJumpItem,
} from "@courtflex/features";
import { SiteFooter, SiteHeader, SkipLink } from "../pages/landing/SiteChrome";
import { OfflinePage } from "../pages/OfflinePage";
import { NotificationBell, NotificationCenterProvider } from "../components/NotificationCenter";
import { PlayerAvatar } from "../components/PlayerAvatar";
import { portalEntry, workspaceFor } from "./portal";

/**
 * Venue staff and owners work in the venue portal, not the player app, so a player
 * address sends them across. It's a separate app at /owner or /staff: a full page load.
 */
function LeaveForPortal({ to }: { to: string }) {
  useEffect(() => window.location.replace(to), [to]);
  return <PageLoader />;
}

const venuePortal = (me: Me | undefined) => workspaceFor(me)?.href ?? null;

/** A Google venue-owner sign-up still has to submit its venue before the account is an owner. */
const PENDING_OWNER_PATH = "/join/owner?google=1";

/** Restores the cookie session; sends signed-out people to /login. */
export function RequireSession() {
  const me = useMe();
  const online = useOnline();
  const location = useLocation();
  // When offline sync is enabled, wait for useMe() to finish hydrating from IndexedDB
  // before falling back to OfflinePage on a cold offline launch.
  if (!online && !me.data && (!isOfflineSyncEnabled() || !me.isPending)) {
    return <OfflinePage onRetry={me.refetch} />;
  }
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
  if (me.data.pending_owner) return <Navigate to={PENDING_OWNER_PATH} replace />;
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
  // A Google venue-owner sign-up already has an account; the venue step finishes it.
  // It isn't a player, so it never enters onboarding.
  if (me.data?.pending_owner && pathname !== "/join/owner") {
    return <Navigate to={PENDING_OWNER_PATH} replace />;
  }
  // Venue accounts keep these pages public: they see the site as a visitor, without the player app.
  // Organizers play too, so they browse these pages inside the player app like any other player.
  const venueAccount = me.data ? !!venuePortal(me.data) || me.data.pending_owner : false;
  if (me.data && !venueAccount) {
    if (!me.data.email_verified) return <Navigate to="/verify" replace />;
    // The one-time gender choice comes before onboarding: the profile save needs it.
    if (me.data.needs_gender) {
      return <Navigate to={`/welcome/gender?next=${encodeURIComponent(pathname + search)}`} replace />;
    }
    if (me.data.needs_onboarding) {
      return <Navigate to={`/onboarding?next=${encodeURIComponent(pathname + search)}`} replace />;
    }
    return <PlayerLayout />;
  }
  return (
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <OfflineBanner />
      <SiteHeader />
      {/* At least a screen tall, so the footer isn't in view to jump when the page loads. */}
      <main id="main-content" className="min-h-dvh flex-1 px-4 pt-6 pb-16 sm:px-6">
        <div className="mx-auto w-full max-w-6xl">
          <PageGuide load={loadPlayerGuides} role="guest" />
        </div>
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
  if (me.data.pending_owner) return <Navigate to={PENDING_OWNER_PATH} replace />;
  const portal = venuePortal(me.data);
  if (portal) return <LeaveForPortal to={portal} />;
  if (!me.data.email_verified) return <Navigate to="/verify" replace />;
  // The one-time gender choice comes before onboarding: the profile save needs it.
  if (me.data.needs_gender) {
    return <Navigate to={`/welcome/gender?next=${encodeURIComponent(pathname + search)}`} replace />;
  }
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

// Blueprint §10.2.4: Home and the community feed first, then Courts, bookings, Open play, clubs and you.
const navGroups = [
  {
    label: "Play",
    items: [
      { to: "/home", label: "Home", icon: House, tourId: "player-home" },
      { to: "/feed", label: "Community feed", icon: MessagesSquare, tourId: "player-feed" },
      { to: "/courts", label: "Find courts", icon: MapPinned, tourId: "player-courts" },
      { to: "/bookings", label: "My bookings", icon: CalendarCheck, tourId: "player-bookings" },
      { to: "/sessions", label: "Open play", icon: Trophy, tourId: "player-sessions" },
    ],
  },
  {
    label: "Compete",
    items: [
      { to: "/matches", label: "Matches", icon: Swords, tourId: "player-matches" },
      { to: "/umpire", label: "Umpire", icon: ShieldCheck, tourId: "player-umpire" },
      { to: "/rankings", label: "Rankings", icon: Medal, tourId: "player-rankings" },
      { to: "/tournaments", label: "Tournaments", icon: Award, tourId: "player-tournaments" },
    ],
  },
  {
    label: "Community",
    items: [
      { to: "/clubs", label: "Clubs", icon: Users, tourId: "player-clubs" },
      { to: "/me", label: "Profile & games", icon: UserRound, tourId: "player-me" },
      { to: "/feedback", label: "Feedback", icon: MessageSquareHeart },
    ],
  },
];
const nav = navGroups.flatMap((group) => group.items);

// Phones fit four primary tabs, the feed right after Home, + a grouped "More" sheet for Open play, Compete, Clubs, Profile & app settings.
const phoneLabels: Record<string, string> = { "/feed": "Feed", "/bookings": "Bookings", "/courts": "Courts" };
const phoneNav = nav
  .filter((n) => ["/home", "/feed", "/courts", "/bookings"].includes(n.to))
  .map((n) => ({ ...n, label: phoneLabels[n.to] ?? n.label }));

const PLAYER_ROOTS = ["/home"] as const;

function playerSectionTitle(pathname: string, search = ""): string {
  if (/^\/open-play\/[^/]+\/matches\/[^/]+/.test(pathname)) return "Open Play";
  if (/^\/matches\/[^/]+/.test(pathname) && new URLSearchParams(search).get("session")) {
    return "Open Play";
  }
  if (pathname.startsWith("/courts") || pathname.startsWith("/venues")) return "Find courts";
  if (pathname.startsWith("/bookings")) return "My bookings";
  if (pathname.startsWith("/sessions")) return "Open play";
  if (pathname.startsWith("/matches")) return "Matches";
  if (pathname.startsWith("/umpire")) return "Umpire";
  if (pathname.startsWith("/rankings")) return "Rankings";
  if (pathname.startsWith("/tournaments")) return "Tournaments";
  if (pathname.startsWith("/feedback")) return "Feedback";
  if (pathname.startsWith("/feed")) return "Community feed";
  if (pathname.startsWith("/clubs")) return "Clubs";
  if (pathname.startsWith("/me/profile")) return "Edit profile";
  if (pathname.startsWith("/me") || pathname.startsWith("/players")) return "Profile & stats";
  return "CourtFlex";
}

function formatSlug(slug: string): string {
  return decodeURIComponent(slug)
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

interface ClubOriginState {
  fromClub?: { name: string; to: string };
}

function playerBreadcrumbs(pathname: string, state?: unknown, search = ""): BreadcrumbCrumb[] {
  const openPlaySession = new URLSearchParams(search).get("session");
  const openPlayMatch = /^\/open-play\/([^/]+)\/matches\/[^/]+/.exec(pathname);
  if (openPlayMatch) {
    return [{ label: "Open Play", to: pagePath("sessions", openPlayMatch[1]!) }, { label: "Live scorer" }];
  }
  if (/^\/matches\/[^/]+/.test(pathname) && openPlaySession) {
    return [{ label: "Open Play", to: pagePath("sessions", openPlaySession) }, { label: "Live scorer" }];
  }
  if (/^\/bookings\/[^/]+/.test(pathname))
    return [{ label: "My bookings", to: "/bookings" }, { label: "Booking details" }];
  if (/^\/courts\/[^/]+/.test(pathname))
    return [{ label: "Find courts", to: "/courts" }, { label: "Court details" }];
  const venueBook = /^\/venues\/([^/]+)\/book/.exec(pathname);
  if (venueBook) {
    return [
      { label: "Find courts", to: "/courts" },
      { label: formatSlug(venueBook[1]!), to: `/venues/${venueBook[1]}` },
      { label: "Book court" },
    ];
  }
  if (/^\/venues\/[^/]+/.test(pathname)) return [{ label: "Find courts", to: "/courts" }, { label: "Venue" }];
  if (/^\/sessions\/[^/]+/.test(pathname))
    return [{ label: "Open play", to: "/sessions" }, { label: "Session" }];
  if (pathname === "/matches/new") return [{ label: "Matches", to: "/matches" }, { label: "Log match" }];
  if (/^\/matches\/[^/]+/.test(pathname)) return [{ label: "Matches", to: "/matches" }, { label: "Match" }];
  if (/^\/tournaments\/[^/]+/.test(pathname))
    return [{ label: "Tournaments", to: "/tournaments" }, { label: "Tournament" }];
  const clubSub = /^\/clubs\/(community|venue)\/([^/]+)\/(join|membership)/.exec(pathname);
  if (clubSub) {
    return [
      { label: "Clubs", to: "/clubs" },
      { label: formatSlug(clubSub[2]!), to: `/clubs/${clubSub[1]}/${clubSub[2]}` },
      { label: clubSub[3] === "join" ? "Join club" : "Membership" },
    ];
  }
  if (/^\/clubs\/[^/]+/.test(pathname)) return [{ label: "Clubs", to: "/clubs" }, { label: "Club" }];
  if (pathname === "/me/payments")
    return [{ label: "My bookings", to: "/bookings" }, { label: "My payments" }];
  if (pathname === "/me/profile") return [{ label: "Profile & games", to: "/me" }, { label: "Edit profile" }];
  if (/^\/players\/[^/]+/.test(pathname)) {
    const fromClub = (state as ClubOriginState | null)?.fromClub;
    if (fromClub?.name && fromClub?.to) {
      return [
        { label: "Clubs", to: "/clubs" },
        { label: fromClub.name, to: fromClub.to },
        { label: "Player stats" },
      ];
    }
    if (pathname === "/players/me") {
      return [{ label: "Profile & games", to: "/me" }, { label: "My stats" }];
    }
    return [{ label: "Rankings", to: "/rankings" }, { label: "Player stats" }];
  }
  return [];
}

/**
 * Mobile first: a bottom tab bar below desktop, a sidebar from large
 * screens up so tablets keep a full-width working area.
 */
export function PlayerLayout() {
  const { pathname, state, search } = useLocation();
  const navigate = useNavigate();
  // Keep the booking action bar and mobile filter sheet fixed, and in the tab order.
  const keepFixed = pathname === "/courts" || /^\/venues\/[^/]+\/book\/?$/.test(pathname);
  const me = useMe();
  const profile = useProfile();
  const logout = useLogout();
  const [moreOpen, setMoreOpen] = useState(false);
  const [logoutCheck, setLogoutCheck] = useState<LogoutSafetyCheck | null>(null);
  // A scrolled page turns the top bar into a floating one, with the menu still in reach.
  const scrolled = useScrolled();
  const { collapsed: sidebarCollapsed, toggle: toggleSidebar } = useSidebarCollapsed();

  const performSignOut = (discardPending = false) => {
    void offlineManager.handleLogout({ userId: me.data?.id, discardPending });
    logout.mutate(undefined, { onSettled: () => window.location.assign("/login") });
  };
  const signOut = async () => {
    const check = await offlineManager.checkBeforeLogout(me.data?.id);
    if (check.hasUnsyncedWork) {
      setLogoutCheck(check);
      return;
    }
    performSignOut(false);
  };
  // The same avatar as the profile page: the uploaded photo, or the chosen illustration.
  const avatar = {
    name: profile.data?.display_name ?? me.data?.name ?? "Player",
    src: profile.data?.avatar_url ?? me.data?.avatar_url,
    style: profile.data?.avatar_style,
    frame: profile.data?.avatar_frame,
  };

  const feedBadge = useFeedBadge();
  const moreActive = [
    "/sessions",
    "/matches",
    "/umpire",
    "/rankings",
    "/tournaments",
    "/clubs",
    "/me",
    "/players",
  ].some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

  const quickItems = useMemo<QuickJumpItem[]>(
    () => [
      {
        id: "home",
        label: "Home",
        description: "Next game and nearby activity",
        group: "Play",
        icon: House,
        to: "/home",
        keywords: ["dashboard"],
      },
      {
        id: "courts",
        label: "Find courts",
        description: "Search venues and book time slots",
        group: "Play",
        icon: MapPinned,
        to: "/courts",
        keywords: ["book", "venues", "reserve"],
      },
      {
        id: "bookings",
        label: "My bookings",
        description: "Booking codes and payment receipts",
        group: "Play",
        icon: CalendarCheck,
        to: "/bookings",
        keywords: ["receipts", "gcash", "maya"],
      },
      {
        id: "sessions",
        label: "Open play",
        description: "Join pickup games and queues",
        group: "Play",
        icon: Trophy,
        to: "/sessions",
        keywords: ["pickup", "queue"],
      },
      {
        id: "matches",
        label: "Matches",
        description: "Live and recent match history",
        group: "Compete",
        icon: Swords,
        to: "/matches",
        keywords: ["scores", "games"],
      },
      {
        id: "new-match",
        label: "Record a match",
        description: "Log a new singles or doubles match",
        group: "Compete",
        icon: Swords,
        to: "/matches/new",
        keywords: ["log", "score"],
      },
      {
        id: "umpire",
        label: "Umpire",
        description: "Courts you were assigned to score",
        group: "Compete",
        icon: ShieldCheck,
        to: "/umpire",
        keywords: ["referee", "scorer", "scoreboard", "duty"],
      },
      {
        id: "rankings",
        label: "Rankings",
        description: "Doubles and singles leaderboards",
        group: "Compete",
        icon: Medal,
        to: "/rankings",
        keywords: ["leaderboard", "rating", "podium"],
      },
      {
        id: "tournaments",
        label: "Tournaments",
        description: "Browse and join tournaments",
        group: "Compete",
        icon: Award,
        to: "/tournaments",
        keywords: ["bracket", "events"],
      },
      {
        id: "feed",
        label: "Community feed",
        description: "News, games and offers",
        group: "Community",
        icon: MessagesSquare,
        to: "/feed",
        keywords: ["posts", "news", "announcements", "promo"],
      },
      {
        id: "clubs",
        label: "Clubs",
        description: "Community clubs and memberships",
        group: "Community",
        icon: Users,
        to: "/clubs",
        keywords: ["groups"],
      },
      {
        id: "me",
        label: "Profile & games",
        description: "Stats, shortcuts, and avatar frames",
        group: "Account",
        icon: UserRound,
        to: "/me",
        keywords: ["avatar", "frame"],
      },
      {
        id: "edit-profile",
        label: "Edit profile & avatar frame",
        description: "Photo, 5 avatar frames, skill level, and home area",
        group: "Account",
        icon: Sparkles,
        to: "/me/profile",
        keywords: ["avatar", "frame", "settings"],
      },
    ],
    [],
  );

  const crumbs = playerBreadcrumbs(pathname, state, search);

  return (
    <OfflineSyncProvider>
      <QuickJumpProvider items={quickItems} onNavigate={(to) => navigate(to)}>
        <RouteMemory shell="player" userId={me.data?.id} rootPaths={PLAYER_ROOTS} />
        <NotificationCenterProvider>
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
                    to="/home"
                    aria-label="CourtFlex home"
                    className="inline-flex shrink-0 items-center"
                    title="CourtFlex home"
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
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-ball/25 bg-ball/8 px-2.5 py-0.5 text-2xs font-bold tracking-[0.14em] text-accent uppercase">
                      <span className="size-1.5 rounded-full bg-ball" aria-hidden />
                      Player
                    </span>
                    <span className="truncate text-[0.72rem] text-line-dim">Play more. Book less.</span>
                  </div>
                }
              >
                <QuickJumpTrigger
                  compact={sidebarCollapsed}
                  className={sidebarCollapsed ? "size-9" : undefined}
                />
              </SidebarHeader>

              <SidebarNav label="Main" collapsed={sidebarCollapsed}>
                {navGroups.map((group, idx) => (
                  <SidebarNavGroup
                    key={group.label}
                    label={group.label}
                    collapsed={sidebarCollapsed}
                    showDivider={idx > 0}
                  >
                    {group.items.map(({ to, label, icon: Icon, tourId }) => (
                      <NavLink
                        key={to}
                        to={to}
                        data-tour={tourId}
                        title={sidebarCollapsed ? label : undefined}
                        aria-label={sidebarCollapsed ? label : undefined}
                        className={({ isActive }) =>
                          sidebarNavItemClass({ active: isActive, collapsed: sidebarCollapsed })
                        }
                      >
                        {({ isActive }) => (
                          <SidebarNavItemContent
                            icon={<Icon className="size-4" aria-hidden />}
                            label={label}
                            active={isActive}
                            collapsed={sidebarCollapsed}
                            badge={to === "/feed" ? feedBadge.text : undefined}
                            badgeLabel={to === "/feed" ? feedBadge.label : undefined}
                          />
                        )}
                      </NavLink>
                    ))}
                  </SidebarNavGroup>
                ))}
              </SidebarNav>

              <SidebarFooter collapsed={sidebarCollapsed}>
                {sidebarCollapsed ? (
                  <div className="flex flex-col items-center gap-2">
                    <InstallAppButton compact className="size-9" />
                    <ThemeToggle variant="icon" className="size-9" />
                    <SyncStatusIndicator compact className="size-9" />
                    <Link
                      to="/me"
                      aria-label={avatar.name}
                      title={avatar.name}
                      className="rounded-full transition-shadow hover:ring-2 hover:ring-ball/40"
                    >
                      <PlayerAvatar
                        name={avatar.name}
                        src={avatar.src}
                        style={avatar.style}
                        frame={avatar.frame}
                        size="sm"
                      />
                    </Link>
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
                    <div className="rounded-2xl border border-line/10 bg-court-deep/35 p-2.5">
                      <div className="flex items-center gap-2.5">
                        <Link
                          to="/me"
                          className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl transition-opacity hover:opacity-90"
                        >
                          <PlayerAvatar
                            name={avatar.name}
                            src={avatar.src}
                            style={avatar.style}
                            frame={avatar.frame}
                            size="sm"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{me.data?.name}</span>
                            <span className="block truncate text-xs text-line-dim">{me.data?.email}</span>
                          </span>
                        </Link>
                        <button
                          type="button"
                          onClick={signOut}
                          className="grid size-8.5 shrink-0 place-items-center rounded-full text-line-dim transition-colors hover:bg-court-raised hover:text-line"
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
                  </>
                )}
              </SidebarFooter>
            </AppSidebar>

            <div className={sidebarContentOffsetClass(sidebarCollapsed)}>
              <OfflineBanner />
              <header className="sticky top-0 z-30 px-2 pt-[env(safe-area-inset-top)] md:hidden">
                <div
                  className={cn(
                    "flex h-14 items-center justify-between gap-2 rounded-2xl border px-3 transition-[background-color,border-color,box-shadow] duration-300",
                    scrolled
                      ? "app-topbar border-line/15 shadow-[0_18px_45px_-28px_rgb(0_0_0/0.95)]"
                      : "border-transparent",
                  )}
                >
                  <Link
                    to="/home"
                    aria-label="CourtFlex home"
                    className="flex min-h-11 min-w-0 items-center gap-2.5"
                  >
                    <Wordmark compact className="size-8 shrink-0" />
                    <span className="min-w-0">
                      <span className="block text-2xs font-bold tracking-[0.16em] text-accent uppercase">
                        Player
                      </span>
                      <span className="block truncate text-sm leading-tight font-semibold">
                        {playerSectionTitle(pathname, search)}
                      </span>
                    </span>
                  </Link>
                  <div className="flex shrink-0 items-center gap-2">
                    <NotificationBell />
                    <ThemeToggle variant="icon" className="size-10" />
                  </div>
                </div>
              </header>
              <main
                id="main-content"
                className="flex-1 px-4 pt-6 pb-28 sm:px-6 md:px-8 md:pt-8 md:pb-10 lg:px-10 lg:pb-12"
              >
                <PageGuide load={loadPlayerGuides} role="player">
                  <RouteBreadcrumbs crumbs={crumbs} />
                </PageGuide>
                {/* Keyed by page, so each new page settles in. */}
                <div key={pathname} className={keepFixed ? undefined : "page-enter"}>
                  <Outlet />
                </div>
              </main>
            </div>

            <nav
              aria-label="Main"
              className="app-dock fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex rounded-2xl p-1.5 md:hidden"
            >
              {phoneNav.map(({ to, label, icon: Icon, tourId }) => (
                <NavLink
                  key={to}
                  to={to}
                  data-tour={tourId}
                  className={({ isActive }) =>
                    cn(
                      "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-2xs font-semibold transition-[color,transform] duration-150 active:scale-95 min-[360px]:text-2xs",
                      isActive ? "text-accent" : "text-line-dim",
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={cn(
                          "relative grid h-7 min-w-10 place-items-center rounded-full px-2 transition-colors",
                          isActive ? "bg-ball/18 ring-1 ring-ball/25" : "",
                        )}
                      >
                        <Icon className="size-[1.15rem]" aria-hidden />
                        {to === "/feed" && <TabCountBadge {...feedBadge} />}
                      </span>
                      <span className="max-w-full truncate">{label}</span>
                    </>
                  )}
                </NavLink>
              ))}
              <button
                type="button"
                data-tour="mobile-more"
                onClick={() => setMoreOpen(true)}
                className={cn(
                  "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-2xs font-semibold transition-colors min-[360px]:text-2xs",
                  moreActive ? "text-accent" : "text-line-dim",
                )}
              >
                <span
                  className={cn(
                    "grid h-7 min-w-9 place-items-center rounded-full px-2 transition-colors",
                    moreActive ? "bg-ball/14" : "",
                  )}
                >
                  <Ellipsis className="size-[1.15rem]" aria-hidden />
                </span>
                <span className="block w-full truncate text-center">More</span>
              </button>
            </nav>

            <MobileMoreSheet
              open={moreOpen}
              onClose={() => setMoreOpen(false)}
              title="Player menu"
              description="Every screen in the player app, and app preferences."
              account={{
                name: me.data?.name ?? "Player",
                email: me.data?.email ?? "",
                role: "Player",
              }}
              onSignOut={signOut}
              groups={[
                {
                  label: "Play",
                  items: [
                    { to: "/home", label: "Home", description: "Next game and nearby activity", icon: House },
                    {
                      to: "/feed",
                      label: "Community feed",
                      description: "News, events and offers from CourtFlex",
                      icon: MessagesSquare,
                      badge: feedBadge.text,
                      badgeLabel: feedBadge.label,
                    },
                    {
                      to: "/courts",
                      label: "Find courts",
                      description: "Search venues and book a slot",
                      icon: MapPinned,
                    },
                    {
                      to: "/bookings",
                      label: "My bookings",
                      description: "Booking codes and receipts",
                      icon: CalendarCheck,
                    },
                    {
                      to: "/sessions",
                      label: "Open play",
                      description: "Join pickup games and queues",
                      icon: Trophy,
                    },
                  ],
                },
                {
                  label: "Compete",
                  items: [
                    { to: "/matches", label: "Matches", description: "Live and recent scores", icon: Swords },
                    {
                      to: "/umpire",
                      label: "Umpire",
                      description: "Courts you were assigned to score",
                      icon: ShieldCheck,
                    },
                    {
                      to: "/rankings",
                      label: "Rankings",
                      description: "Doubles & singles leaderboards",
                      icon: Medal,
                    },
                    {
                      to: "/tournaments",
                      label: "Tournaments",
                      description: "Compete in club & venue draws",
                      icon: Award,
                    },
                  ],
                },
                {
                  label: "Community & profile",
                  items: [
                    {
                      to: "/clubs",
                      label: "Clubs",
                      description: "Join and manage community clubs",
                      icon: Users,
                    },
                    {
                      to: "/me",
                      label: "Profile & games",
                      description: "Avatar frames, stats & shortcuts",
                      icon: UserRound,
                    },
                    {
                      to: "/me/profile",
                      label: "Edit profile",
                      description: "Update photo, frame & skill level",
                      icon: Sparkles,
                    },
                    ...(me.data?.can_organize
                      ? [
                          {
                            to: "/organizer",
                            label: "Organizer dashboard",
                            description: "Run your clubs and sessions",
                            icon: Megaphone,
                          },
                        ]
                      : []),
                  ],
                },
              ]}
            />
            <LogoutSyncGuardDialog
              open={logoutCheck !== null}
              check={logoutCheck}
              userId={me.data?.id}
              onClose={() => setLogoutCheck(null)}
              onProceedLogout={({ discardPending }) => {
                setLogoutCheck(null);
                performSignOut(discardPending);
              }}
            />
          </div>
        </NotificationCenterProvider>
      </QuickJumpProvider>
    </OfflineSyncProvider>
  );
}
