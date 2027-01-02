import { useMemo, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import {
  Award,
  Ellipsis,
  House,
  LayoutDashboard,
  LogOut,
  MessageSquareHeart,
  MessagesSquare,
  Plus,
  Trophy,
  UserRound,
  UsersRound,
  Wallet,
} from "lucide-react";
import { offlineManager, useLogout, useMe, type LogoutSafetyCheck, pagePath } from "@courtflex/api";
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
  useScrolled,
  useSidebarCollapsed,
  Wordmark,
} from "@courtflex/ui";
import {
  InstallAppButton,
  LogoutSyncGuardDialog,
  MobileMoreSheet,
  NotificationBell,
  NotificationInboxProvider,
  OfflineSyncProvider,
  QuickJumpProvider,
  QuickJumpTrigger,
  loadOrganizerGuides,
  PageGuide,
  RouteBreadcrumbs,
  RouteMemory,
  SyncStatusIndicator,
  TabCountBadge,
  useFeedBadge,
  type BreadcrumbCrumb,
  type QuickJumpItem,
} from "@courtflex/features";

const navGroups = [
  {
    label: "Overview",
    items: [
      { to: "/organizer", label: "Dashboard", icon: LayoutDashboard, end: true, tourId: "org-dashboard" },
      {
        to: "/organizer/feed",
        label: "Community feed",
        icon: MessagesSquare,
        end: false,
        tourId: "org-feed",
      },
    ],
  },
  {
    label: "Run",
    items: [
      { to: "/organizer/clubs", label: "Clubs", icon: UsersRound, end: false, tourId: "org-clubs" },
      { to: "/organizer/sessions", label: "Open Play", icon: Trophy, end: false, tourId: "org-sessions" },
      {
        to: "/organizer/tournaments",
        label: "Tournaments",
        icon: Award,
        end: false,
        tourId: "org-tournaments",
      },
    ],
  },
  {
    label: "Account",
    items: [
      { to: "/organizer/payments", label: "Payments", icon: Wallet, end: false, tourId: "org-payments" },
      { to: "/organizer/profile", label: "Profile", icon: UserRound, end: false, tourId: "org-profile" },
      { to: "/organizer/feedback", label: "Feedback", icon: MessageSquareHeart, end: false },
    ],
  },
];
const nav = navGroups.flatMap((group) => group.items);

// Phones fit three primary tabs, the feed right after the dashboard, + a grouped "More" sheet for Open Play, Tournaments, Payments, Profile & utilities.
const phoneNav = nav
  .filter((n) => ["/organizer", "/organizer/feed", "/organizer/clubs"].includes(n.to))
  .map((n) => (n.to === "/organizer/feed" ? { ...n, label: "Feed" } : n));

const ORGANIZER_ROOTS = ["/organizer"] as const;

function organizerSectionTitle(pathname: string, search = ""): string {
  if (/^\/organizer\/open-play\/[^/]+\/matches\/[^/]+/.test(pathname)) return "Open Play";
  if (/^\/organizer\/matches\/[^/]+/.test(pathname) && new URLSearchParams(search).get("session")) {
    return "Open Play";
  }
  if (pathname.startsWith("/organizer/clubs")) return "Clubs";
  if (pathname.startsWith("/organizer/sessions")) return "Open Play";
  if (pathname.startsWith("/organizer/tournaments")) return "Tournaments";
  if (pathname.startsWith("/organizer/feedback")) return "Feedback";
  if (pathname.startsWith("/organizer/feed")) return "Community feed";
  if (pathname.startsWith("/organizer/payments")) return "Payments";
  if (pathname.startsWith("/organizer/profile")) return "Profile";
  return "Dashboard";
}

function organizerBreadcrumbs(pathname: string, search = ""): BreadcrumbCrumb[] {
  const openPlaySession = new URLSearchParams(search).get("session");
  const openPlayMatch = /^\/organizer\/open-play\/([^/]+)\/matches\/[^/]+/.exec(pathname);
  if (openPlayMatch) {
    return [
      { label: "Open Play", to: "/organizer/sessions" },
      { label: "Run console", to: `/organizer${pagePath("sessions", openPlayMatch[1]!)}/run` },
    ];
  }
  if (/^\/organizer\/matches\/[^/]+/.test(pathname) && openPlaySession) {
    return [
      { label: "Open Play", to: "/organizer/sessions" },
      { label: "Run console", to: `/organizer${pagePath("sessions", openPlaySession)}/run` },
    ];
  }
  if (pathname === "/organizer/sessions/new")
    return [{ label: "Open Play", to: "/organizer/sessions" }, { label: "Host session" }];
  if (/^\/organizer\/sessions\/[^/]+\/run/.test(pathname))
    return [{ label: "Open Play", to: "/organizer/sessions" }, { label: "Run console" }];
  if (/^\/organizer\/sessions\/[^/]+\/edit/.test(pathname))
    return [{ label: "Open Play", to: "/organizer/sessions" }, { label: "Edit session" }];
  if (pathname === "/organizer/tournaments/new")
    return [{ label: "Tournaments", to: "/organizer/tournaments" }, { label: "New tournament" }];
  if (/^\/organizer\/tournaments\/[^/]+/.test(pathname))
    return [{ label: "Tournaments", to: "/organizer/tournaments" }, { label: "Tournament" }];
  if (pathname === "/organizer/clubs/new")
    return [{ label: "Clubs", to: "/organizer/clubs" }, { label: "Start a club" }];
  if (/^\/organizer\/clubs\/[^/]+/.test(pathname))
    return [{ label: "Clubs", to: "/organizer/clubs" }, { label: "Manage club" }];
  return [];
}

const initials = (name: string | undefined) =>
  (name ?? "Organizer")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "O";

/**
 * Notifications store player-app links (`/open-play/friday-dinks-x7k9qp`, or a number in older ones). The organizer area serves
 * the same sessions and tournaments at its own addresses, so point them there.
 */
const organizerLink = (link: string) => {
  const bareSession = /^\/open-play\/([^/?#]+)$/.exec(link);
  if (bareSession) return `/organizer${pagePath("sessions", bareSession[1]!)}/run`;
  if (
    link.startsWith("/matches/") ||
    link.startsWith("/open-play/") ||
    link.startsWith("/tournaments/") ||
    link.startsWith("/feed")
  ) {
    return `/organizer${link}`;
  }
  return link;
};

/**
 * The organizer's own shell at /organizer. It has its own dashboard and menus, so none
 * of the player's pages (courts, bookings, matches, rankings) appear here.
 */
export function OrganizerLayout() {
  return (
    <OfflineSyncProvider>
      <NotificationInboxProvider config={{ scope: "venue", resolveLink: organizerLink }}>
        <OrganizerShell />
      </NotificationInboxProvider>
    </OfflineSyncProvider>
  );
}

function OrganizerShell() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const me = useMe();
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

  const quickItems = useMemo<QuickJumpItem[]>(
    () => [
      {
        id: "org-dash",
        label: "Dashboard",
        description: "Club, session, and payment overview",
        group: "Overview",
        icon: LayoutDashboard,
        to: "/organizer",
      },
      {
        id: "org-clubs",
        label: "Clubs",
        description: "Manage community clubs and members",
        group: "Run",
        icon: UsersRound,
        to: "/organizer/clubs",
      },
      {
        id: "org-new-club",
        label: "Start a club",
        description: "Create a new community club",
        group: "Quick actions",
        icon: Plus,
        to: "/organizer/clubs/new",
      },
      {
        id: "org-sessions",
        label: "Open Play",
        description: "Scheduled sessions and live run console",
        group: "Run",
        icon: Trophy,
        to: "/organizer/sessions",
      },
      {
        id: "org-new-session",
        label: "Host open play",
        description: "Schedule a new open play session",
        group: "Quick actions",
        icon: Plus,
        to: "/organizer/sessions/new",
      },
      {
        id: "org-tournaments",
        label: "Tournaments",
        description: "Divisions, draws, and live scoring",
        group: "Run",
        icon: Award,
        to: "/organizer/tournaments",
      },
      {
        id: "org-new-tourney",
        label: "New tournament",
        description: "Create a tournament",
        group: "Quick actions",
        icon: Plus,
        to: "/organizer/tournaments/new",
      },
      {
        id: "org-payments",
        label: "Payments",
        description: "QR channels and player receipt checks",
        group: "Account",
        icon: Wallet,
        to: "/organizer/payments",
      },
      {
        id: "org-profile",
        label: "Profile",
        description: "Organizer account details",
        group: "Account",
        icon: UserRound,
        to: "/organizer/profile",
      },
    ],
    [],
  );

  const feedBadge = useFeedBadge();
  const moreActive = [
    "/organizer/sessions",
    "/organizer/tournaments",
    "/organizer/payments",
    "/organizer/profile",
  ].some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  const crumbs = organizerBreadcrumbs(pathname, search);

  if (me.isPending) return <PageLoader />;
  if (me.error) {
    return (
      <div className="mx-auto max-w-lg p-6 pt-24">
        <ErrorState message={me.error.message} onRetry={() => me.refetch()} />
      </div>
    );
  }

  // Organizers only. Signed-in players are sent back to the player app.
  if (!me.data?.can_organize) {
    return (
      <div className="mx-auto max-w-2xl p-6 pt-16">
        <section className="app-panel p-5 sm:p-7">
          <p className="app-eyebrow">Organizer</p>
          <h1 className="mt-2 text-2xl leading-tight font-extrabold tracking-[-0.035em] sm:text-3xl">
            This area is for organizers
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-line-dim">
            Your account is a player account. Booking courts, joining clubs and playing sessions all stay in
            the player app.
          </p>
          <Link
            to="/home"
            className="mt-5 inline-flex h-11 items-center justify-center rounded-full bg-ball px-5 text-sm font-bold text-ball-ink transition hover:bg-ball-bright"
          >
            Back to the player app
          </Link>
        </section>
      </div>
    );
  }

  return (
    <QuickJumpProvider items={quickItems} onNavigate={(to) => navigate(to)}>
      <RouteMemory
        shell="organizer"
        userId={me.data.id}
        rootPaths={ORGANIZER_ROOTS}
        allowedPrefix="/organizer"
      />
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
                to="/organizer"
                aria-label="Organizer dashboard"
                className="inline-flex shrink-0 items-center"
                title="Organizer dashboard"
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
                  Organizer
                </span>
                <span className="truncate text-[0.72rem] text-line-dim">Clubs, games, tournaments.</span>
              </div>
            }
          >
            <QuickJumpTrigger
              compact={sidebarCollapsed}
              className={sidebarCollapsed ? "size-9" : undefined}
            />
          </SidebarHeader>

          <SidebarNav label="Organizer" collapsed={sidebarCollapsed}>
            {navGroups.map((group, idx) => (
              <SidebarNavGroup
                key={group.label}
                label={group.label}
                collapsed={sidebarCollapsed}
                showDivider={idx > 0}
              >
                {group.items.map(({ to, label, icon: Icon, end, tourId }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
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
                        badge={to === "/organizer/feed" ? feedBadge.text : undefined}
                        badgeLabel={to === "/organizer/feed" ? feedBadge.label : undefined}
                      />
                    )}
                  </NavLink>
                ))}
              </SidebarNavGroup>
            ))}

            {/* Organizer accounts have no player app; a player who runs a club can go back. */}
            {!me.data.is_organizer && (
              <div className="mt-auto pt-2">
                <Link
                  to="/home"
                  title={sidebarCollapsed ? "Player app" : undefined}
                  aria-label={sidebarCollapsed ? "Player app" : undefined}
                  className={sidebarNavItemClass({ active: false, collapsed: sidebarCollapsed })}
                >
                  <SidebarNavItemContent
                    icon={<House className="size-4" aria-hidden />}
                    label="Player app"
                    collapsed={sidebarCollapsed}
                  />
                </Link>
              </div>
            )}
          </SidebarNav>

          <SidebarFooter collapsed={sidebarCollapsed}>
            {sidebarCollapsed ? (
              <div className="flex flex-col items-center gap-2">
                <InstallAppButton compact className="size-9" />
                <ThemeToggle variant="icon" className="size-9" />
                <SyncStatusIndicator compact className="size-9" />
                <Link
                  to="/organizer/profile"
                  aria-label="Profile"
                  title={me.data.name}
                  className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full border border-line/20 bg-linear-to-br from-court-raised to-court-outer text-xs font-bold text-line transition-colors hover:border-ball/40"
                >
                  {me.data.avatar_url ? (
                    <img src={me.data.avatar_url} alt="" className="size-full object-cover" />
                  ) : (
                    initials(me.data.name)
                  )}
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
                  <div className="flex items-center gap-2">
                    <Link
                      to="/organizer/profile"
                      className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-0.5 py-0.5 transition-colors hover:bg-court-raised/45"
                      title="Profile"
                    >
                      <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full border border-line/20 bg-linear-to-br from-court-raised to-court-outer text-xs font-bold text-line">
                        {me.data.avatar_url ? (
                          <img src={me.data.avatar_url} alt="" className="size-full object-cover" />
                        ) : (
                          initials(me.data.name)
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{me.data.name}</span>
                        <span className="block truncate text-xs text-line-dim">{me.data.email}</span>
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
              <Link to="/organizer" className="flex min-h-11 min-w-0 items-center gap-2.5">
                <Wordmark compact className="size-8 shrink-0" />
                <span className="min-w-0">
                  <span className="block text-2xs font-bold tracking-[0.16em] text-accent uppercase">
                    Organizer
                  </span>
                  <span className="block truncate text-sm leading-tight font-semibold">
                    {organizerSectionTitle(pathname, search)}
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
            <PageGuide load={loadOrganizerGuides} role="organizer">
              <RouteBreadcrumbs crumbs={crumbs} />
            </PageGuide>
            {/* Keyed by page, so each new page settles in. */}
            <div key={pathname} className="page-enter">
              <Outlet />
            </div>
          </main>
        </div>

        <nav
          aria-label="Organizer"
          className="app-dock fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex rounded-2xl p-1.5 md:hidden"
        >
          {phoneNav.map(({ to, label, icon: Icon, end, tourId }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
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
                    {to === "/organizer/feed" && <TabCountBadge {...feedBadge} />}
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
              "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-2xs font-semibold transition-colors",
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
            <span className="truncate">More</span>
          </button>
        </nav>

        <MobileMoreSheet
          open={moreOpen}
          onClose={() => setMoreOpen(false)}
          title="Organizer menu"
          description="Every organizer screen, and app preferences."
          account={{
            name: me.data.name,
            email: me.data.email,
            role: "Organizer",
          }}
          onSignOut={signOut}
          groups={[
            {
              label: "Overview",
              items: [
                {
                  to: "/organizer",
                  label: "Dashboard",
                  description: "Today's sessions and numbers",
                  icon: LayoutDashboard,
                  end: true,
                },
                {
                  to: "/organizer/feed",
                  label: "Community feed",
                  description: "Announce games and read the news",
                  icon: MessagesSquare,
                  badge: feedBadge.text,
                  badgeLabel: feedBadge.label,
                },
              ],
            },
            {
              label: "Run & manage",
              items: [
                {
                  to: "/organizer/clubs",
                  label: "Clubs",
                  description: "Groups, members, and roles",
                  icon: UsersRound,
                },
                {
                  to: "/organizer/sessions",
                  label: "Open Play",
                  description: "Hosted sessions and queues",
                  icon: Trophy,
                },
                {
                  to: "/organizer/tournaments",
                  label: "Tournaments",
                  description: "Draws, divisions, and results",
                  icon: Award,
                },
                {
                  to: "/organizer/payments",
                  label: "Payments",
                  description: "QR channels and receipt queue",
                  icon: Wallet,
                },
                {
                  to: "/organizer/profile",
                  label: "Profile",
                  description: "Your organizer account",
                  icon: UserRound,
                },
              ],
            },
            ...(!me.data.is_organizer
              ? [
                  {
                    label: "Switch view",
                    items: [
                      {
                        to: "/home",
                        label: "Player app",
                        description: "Return to booking courts & games",
                        icon: House,
                      },
                    ],
                  },
                ]
              : []),
          ]}
        />
        <LogoutSyncGuardDialog
          open={logoutCheck !== null}
          check={logoutCheck}
          userId={me.data.id}
          onClose={() => setLogoutCheck(null)}
          onProceedLogout={({ discardPending }) => {
            setLogoutCheck(null);
            performSignOut(discardPending);
          }}
        />
      </div>
    </QuickJumpProvider>
  );
}
