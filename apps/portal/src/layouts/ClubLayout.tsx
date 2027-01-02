import { useEffect, useMemo, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate, useParams } from "react-router";
import {
  Award,
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Ellipsis,
  LayoutGrid,
  LogOut,
  MessageSquareHeart,
  MessagesSquare,
  Receipt,
  Settings,
  Sun,
  Swords,
  UserRound,
  Users,
  Trophy,
  Wallet,
  ShieldCheck,
} from "lucide-react";
import type { Permission } from "@courtflex/api";
import {
  allPermissions,
  ApiError,
  formatDateShort,
  useClub,
  offlineManager,
  useLogout,
  useMe,
  type LogoutSafetyCheck,
  useSubscription,
  usePlatformSettings,
  formatPlace,
} from "@courtflex/api";
import {
  AppSidebar,
  cn,
  ErrorState,
  OfflineBanner,
  SidebarFooter,
  SidebarHeader,
  SidebarNav,
  SidebarNavGroup,
  SidebarNavItemContent,
  sidebarContentOffsetClass,
  sidebarNavItemClass,
  Skeleton,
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
  PageSuspense,
  QuickJumpProvider,
  QuickJumpTrigger,
  loadVenueGuides,
  PageGuide,
  RouteBreadcrumbs,
  RouteMemory,
  SyncStatusIndicator,
  TabCountBadge,
  useFeedBadge,
  type BreadcrumbCrumb,
  type MobileNavGroup,
  type QuickJumpItem,
} from "@courtflex/features";
import { ClubContext, membershipRoleLabel, useClubContext, type ClubContextValue } from "../app/club-context";
import { FullPageLoading } from "../app/guards";
import { isStaffPortal } from "../app/portal-base";
import { NotFoundPage } from "../modules/clubs/NotFoundPage";

interface NavItem {
  to: string;
  label: string;
  icon: typeof Sun;
  /** Shown when the person has any of these. */
  anyOf: Permission[];
  end?: boolean;
  tourId?: string;
}

const navGroups: Array<{ label: string; items: NavItem[] }> = [
  {
    label: "Front desk",
    items: [
      { to: "", label: "Today", icon: Sun, anyOf: ["viewBookings"], end: true, tourId: "portal-today" },
      {
        to: "feed",
        label: "Community feed",
        icon: MessagesSquare,
        anyOf: allPermissions,
        tourId: "portal-feed",
      },
      {
        to: "bookings",
        label: "Bookings",
        icon: CalendarDays,
        anyOf: ["viewBookings"],
        tourId: "portal-bookings",
      },
      {
        to: "open-play",
        label: "Open play",
        icon: Trophy,
        anyOf: ["manageOpenPlay", "checkInOpenPlay", "approvePlayerOpenPlay"],
        tourId: "portal-open-play",
      },
    ],
  },
  {
    label: "Competition",
    items: [
      { to: "matches", label: "Matches", icon: Swords, anyOf: ["viewBookings"], tourId: "portal-matches" },
      { to: "umpire", label: "Umpire", icon: ShieldCheck, anyOf: allPermissions, tourId: "portal-umpire" },
      {
        to: "tournaments",
        label: "Tournaments",
        icon: Award,
        anyOf: ["viewBookings"],
        tourId: "portal-tournaments",
      },
    ],
  },
  {
    label: "Business",
    items: [
      {
        to: "payments",
        label: "Payments",
        icon: Wallet,
        anyOf: ["viewClubReports"],
        tourId: "portal-payments",
      },
      {
        to: "courts",
        label: "Courts",
        icon: LayoutGrid,
        anyOf: ["manageCourts", "manageCourtSchedules"],
        tourId: "portal-courts",
      },
      { to: "staff", label: "Staff", icon: Users, anyOf: ["manageClubStaff"], tourId: "portal-staff" },
    ],
  },
  {
    label: "Venue",
    items: [
      { to: "settings", label: "Settings", icon: Settings, anyOf: ["updateClub"], tourId: "portal-settings" },
      {
        to: "subscription",
        label: "Plan & billing",
        icon: Receipt,
        anyOf: ["manageClubSubscription"],
        tourId: "portal-subscription",
      },
    ],
  },
  {
    // Everyone has a profile, whatever their role: it's where their own account lives.
    label: "You",
    items: [
      { to: "profile", label: "Profile", icon: UserRound, anyOf: allPermissions, tourId: "portal-profile" },
      { to: "feedback", label: "Feedback", icon: MessageSquareHeart, anyOf: allPermissions },
      { to: "notifications", label: "Notifications", icon: Bell, anyOf: allPermissions },
    ],
  },
];
const nav: NavItem[] = navGroups.flatMap((group) => group.items);

const initials = (name: string | undefined) =>
  (name ?? "Owner")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

/** Phones fit four tabs; anything more goes under "More". */
const PHONE_TABS = 4;

export function ClubLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { clubSlug } = useParams();
  const me = useMe();
  const membership = me.data?.memberships.find((m) => m.club_slug === clubSlug);
  const club = useClub(membership?.club_id);
  const [menuOpen, setMenuOpen] = useState(false);
  const [logoutCheck, setLogoutCheck] = useState<LogoutSafetyCheck | null>(null);
  // A scrolled page turns the top bar into a floating one, with the menu still in reach.
  const scrolled = useScrolled();
  const { collapsed: sidebarCollapsed, toggle: toggleSidebar } = useSidebarCollapsed();
  const logout = useLogout();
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

  const value = useMemo<ClubContextValue | null>(() => {
    if (!membership || !club.data) return null;
    return {
      club: club.data,
      membership,
      can: (p) => membership.permissions.includes(p),
    };
  }, [membership, club.data]);

  // Everything below the hooks is derived here, not after the loading returns:
  // a venue page that starts without data would otherwise render one hook more
  // on the next pass and React would unmount the shell.
  const items = useMemo(() => (value ? nav.filter((n) => n.anyOf.some((p) => value.can(p))) : []), [value]);
  const slug = clubSlug ?? value?.club.slug ?? "";
  const venueBase = `/v/${slug}`;
  const memoryShell = isStaffPortal() ? "staff" : "owner";
  const rootPaths = useMemo(() => [venueBase, `${venueBase}/`], [venueBase]);

  const quickItems = useMemo<QuickJumpItem[]>(() => {
    const navEntries: QuickJumpItem[] = navGroups.flatMap((group) =>
      group.items
        .filter((n) => items.includes(n))
        .map((n) => ({
          id: `portal-${n.to || "today"}`,
          label: n.label,
          group: group.label,
          icon: n.icon,
          to: n.to ? `${venueBase}/${n.to}` : venueBase,
        })),
    );
    return navEntries;
  }, [items, venueBase]);

  const feedBadge = useFeedBadge();

  // The hamburger lists every section this person can open, in one sheet.
  const menuGroups = useMemo<MobileNavGroup[]>(() => {
    const groups = navGroups.map((group) => ({
      label: group.label,
      items: group.items
        .filter((n) => items.includes(n))
        .map((n) => ({
          to: n.to ? `${venueBase}/${n.to}` : venueBase,
          label: n.label,
          icon: n.icon,
          end: n.end,
          ...(n.to === "feed" ? { badge: feedBadge.text, badgeLabel: feedBadge.label } : {}),
        })),
    }));
    return groups.filter((group) => group.items.length > 0);
  }, [items, venueBase, feedBadge]);

  const crumbs = useMemo<BreadcrumbCrumb[]>(() => {
    const rel = pathname.startsWith(venueBase) ? pathname.slice(venueBase.length).replace(/^\/+/, "") : "";
    if (!rel) return [];
    const parts = rel.split("/");
    if (parts.length < 2) return [];
    const first = parts[0]!;
    const parent = items.find((item) => item.to === first);
    if (!parent) return [];
    const childLabel =
      parts[1] === "new"
        ? `New ${parent.label.toLowerCase().replace(/(?<=ch)es$|s$/, "")}`
        : parts[2] === "edit"
          ? "Edit"
          : "Details";
    return [{ label: parent.label, to: `${venueBase}/${parent.to}` }, { label: childLabel }];
  }, [pathname, venueBase, items]);

  if (!membership)
    return <NotFoundPage message="You aren't on the staff of this venue, or it doesn't exist." />;
  if (club.isPending) return <FullPageLoading />;
  if (club.error || !value) {
    return (
      <div className="mx-auto max-w-lg p-6 pt-24">
        <ErrorState
          message={
            club.error instanceof ApiError && club.error.kind === "network"
              ? // The venue is kept on the device after it opens once online; this device never had it.
                "This venue hasn't been opened on this device while online yet, so it isn't saved for offline use. Connect once to open it, then it works without internet."
              : (club.error?.message ?? "Couldn't load this venue.")
          }
          onRetry={() => club.refetch()}
        />
      </div>
    );
  }

  return (
    <ClubContext.Provider value={value}>
      <OfflineSyncProvider>
        <QuickJumpProvider items={quickItems} onNavigate={(to) => navigate(to)}>
          <RouteMemory
            shell={memoryShell}
            userId={me.data?.id}
            rootPaths={rootPaths}
            allowedPrefix={venueBase}
          />
          <NotificationInboxProvider config={{ scope: "venue", pathPrefix: venueBase, audience: "owners" }}>
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-ball focus:px-4 focus:py-2 focus:text-xs focus:font-bold focus:text-ball-ink"
            >
              Skip to main content
            </a>
            <div className="app-shell flex min-h-dvh flex-col md:flex-row">
              {/* Sidebar, tablet icon rail and desktop collapsible */}
              <AppSidebar collapsed={sidebarCollapsed} onToggle={toggleSidebar}>
                <SidebarHeader
                  collapsed={sidebarCollapsed}
                  brand={
                    <Link
                      to="/"
                      aria-label="CourtFlex home"
                      title="CourtFlex home"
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
                        <span className="size-1.5 rounded-full bg-field" aria-hidden />
                        {isStaffPortal() ? "Venue staff" : "Venue owner"}
                      </span>
                      <span className="truncate text-[0.7rem] text-line-dim">Operations</span>
                    </div>
                  }
                >
                  {!sidebarCollapsed && (
                    <div className="mb-2.5 rounded-2xl border border-line/10 bg-court-deep/30 p-2">
                      <ClubSwitcher />
                    </div>
                  )}
                  <QuickJumpTrigger
                    compact={sidebarCollapsed}
                    className={sidebarCollapsed ? "size-9" : undefined}
                  />
                </SidebarHeader>

                <SidebarNav label="Venue" collapsed={sidebarCollapsed}>
                  {navGroups.map((group, idx) => {
                    const groupItems = group.items.filter((n) => items.includes(n));
                    if (groupItems.length === 0) return null;
                    return (
                      <SidebarNavGroup
                        key={group.label}
                        label={group.label}
                        collapsed={sidebarCollapsed}
                        showDivider={idx > 0}
                      >
                        {groupItems.map(({ to, label, icon: Icon, end, tourId }) => (
                          <NavLink
                            key={label}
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
                                badge={to === "feed" ? feedBadge.text : undefined}
                                badgeLabel={to === "feed" ? feedBadge.label : undefined}
                              />
                            )}
                          </NavLink>
                        ))}
                      </SidebarNavGroup>
                    );
                  })}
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
                <header className="sticky top-0 z-30 px-2 pt-[env(safe-area-inset-top)] md:hidden">
                  <div
                    className={cn(
                      "flex h-14 items-center gap-2 rounded-2xl border px-3 transition-[background-color,border-color,box-shadow] duration-300",
                      scrolled
                        ? "app-topbar border-line/15 shadow-[0_18px_45px_-28px_rgb(0_0_0/0.95)]"
                        : "border-transparent",
                    )}
                  >
                    {/* On the narrowest phones the venue name is worth more than the logo. */}
                    <Link
                      to="/"
                      className="hidden size-10 shrink-0 place-items-center min-[360px]:grid"
                      aria-label="CourtFlex home"
                    >
                      <Wordmark compact className="size-8" />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <ClubSwitcher />
                    </div>
                    <div className="ml-auto flex shrink-0 items-center gap-2">
                      <NotificationBell />
                      <ThemeToggle variant="icon" className="size-10" />
                    </div>
                  </div>
                </header>
                <MobileMoreSheet
                  open={menuOpen}
                  onClose={() => setMenuOpen(false)}
                  title="Venue menu"
                  description="Every tool your role can open, plus app preferences."
                  account={{
                    name: me.data?.name ?? "Venue member",
                    email: me.data?.email ?? "",
                    role: isStaffPortal() ? "Venue staff" : "Venue owner",
                    detail: value?.club.name,
                  }}
                  onSignOut={signOut}
                  groups={menuGroups}
                />
                <TrialBanner />
                <main
                  id="main-content"
                  className="flex-1 px-4 pt-6 pb-28 sm:px-6 md:px-8 md:pt-8 md:pb-10 lg:px-10 lg:pb-12"
                >
                  <PageGuide load={loadVenueGuides} role={isStaffPortal() ? "staff" : "owner"}>
                    <RouteBreadcrumbs crumbs={crumbs} />
                  </PageGuide>
                  <div key={pathname} className="page-enter">
                    <PageSuspense>
                      <Outlet />
                    </PageSuspense>
                  </div>
                </main>
              </div>

              {/* Bottom bar, phones */}
              <PhoneNav items={items} feedBadge={feedBadge} onOpenMore={() => setMenuOpen(true)} />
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
          </NotificationInboxProvider>
        </QuickJumpProvider>
      </OfflineSyncProvider>
    </ClubContext.Provider>
  );
}

function ClubSwitcher() {
  const me = useMe();
  const { club, membership } = useClubContext();
  const memberships = me.data?.memberships ?? [];
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const label = (
    <span className="flex min-w-0 items-center gap-2.5 text-left">
      {/* On phones the venue name needs this room more than the initials do. */}
      <span className="hidden size-9 shrink-0 place-items-center rounded-xl border border-line/15 bg-linear-to-br from-court-raised to-court-outer text-2xs font-extrabold tracking-wide text-line lg:grid">
        {initials(club.name)}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm leading-tight font-bold tracking-[-0.01em]">{club.name}</span>
        <span className="mt-0.5 flex gap-2 truncate text-2xs text-line-dim">
          <span className="truncate">{formatPlace(club.city, club.province)}</span>
          <span className="hidden shrink-0 border-l court-line pl-2 sm:inline">
            {membershipRoleLabel(membership)}
          </span>
        </span>
      </span>
    </span>
  );

  if (memberships.length < 2) return <div className="min-w-0">{label}</div>;

  return (
    <div ref={ref} className="relative min-w-0">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="-ml-1 flex max-w-full min-w-0 items-center gap-2 rounded-xl px-1 py-1 transition-colors hover:bg-court-raised/50 sm:px-2"
      >
        {label}
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-line-dim transition-transform duration-200",
            open && "rotate-180",
          )}
          aria-hidden
        />
      </button>
      {open && (
        <ul
          role="listbox"
          aria-label="Switch venue"
          className="absolute top-full left-0 z-40 mt-2 w-[max(100%,16rem)] max-w-[calc(100vw-5rem)] overflow-hidden rounded-2xl border border-line/20 bg-court-raised p-1.5 shadow-[0_24px_60px_-20px_rgb(0_0_0/0.9)]"
        >
          {memberships.map((m) => (
            <li key={m.club_id} role="option" aria-selected={m.club_id === club.id}>
              <button
                type="button"
                className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-court-surface"
                onClick={() => {
                  setOpen(false);
                  navigate(`/v/${m.club_slug}`);
                }}
              >
                <span>
                  <span className="block font-semibold">{m.club_name}</span>
                  <span className="block text-xs text-line-dim">{membershipRoleLabel(m)}</span>
                </span>
                {m.club_id === club.id && <Check className="size-4 text-accent" aria-label="Current venue" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function UserBlock({ compact }: { compact?: boolean }) {
  const me = useMe();
  const logout = useLogout();
  const signOut = () => logout.mutate(undefined, { onSettled: () => window.location.assign("/login") });

  if (compact) {
    // The avatar opens your profile; signing out lives there now, so a thumb can't end a shift by accident.
    return (
      <Link
        to="profile"
        className="grid size-10 place-items-center overflow-hidden rounded-full border border-line/15 bg-court-raised/50 text-xs font-bold text-line-dim transition-colors hover:border-ball/40 hover:text-line"
        aria-label="Your profile"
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
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1.5 rounded-2xl border border-line/10 bg-court-deep/35 p-2.5 transition-colors focus-within:border-line/25 hover:border-line/20">
        <Link to="profile" className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl">
          <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full border border-line/20 bg-linear-to-br from-court-raised to-court-outer text-xs font-bold text-line">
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
          <ChevronRight className="size-4 shrink-0 text-line-dim" aria-hidden />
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

/** Per-club subscription notice. Only people who manage the plan see trial details. */
function TrialBanner() {
  const { club, can } = useClubContext();
  const { settings } = usePlatformSettings();
  const canManage = can("manageClubSubscription");
  // Only a free trial shows details here; asking otherwise only gets "no subscription yet".
  const sub = useSubscription(club.id, canManage && club.subscription_status === "trialing");

  if (club.status === "suspended" || club.status === "rejected") {
    return (
      <div role="alert" className="border-b border-signal-red/60 bg-signal-red/10 px-4 py-3 text-sm sm:px-6">
        <strong className="font-semibold">
          {club.status === "suspended" ? "CourtFlex suspended this venue." : "CourtFlex declined this venue."}
        </strong>{" "}
        Players can't find or book it, and changes are turned off. Your bookings and payments are kept.
        {club.status_reason && <span className="mt-1 block">Reason: {club.status_reason}</span>}
        <span className="mt-1 block">
          Questions? Contact CourtFlex support at {settings.support_email} or {settings.support_phone}
          {settings.support_facebook_url && (
            <>
              , or visit our{" "}
              <a
                href={settings.support_facebook_url}
                target="_blank"
                rel="noreferrer"
                className="font-semibold underline underline-offset-4"
              >
                Facebook page
              </a>
            </>
          )}
          .
        </span>
      </div>
    );
  }

  // A venue that just signed up: set it up while CourtFlex checks it.
  if (club.status === "pending_review") {
    return (
      <div
        role="status"
        className="border-b border-signal-amber/50 bg-signal-amber/10 px-4 py-3 text-sm sm:px-6"
      >
        <strong className="font-semibold">Waiting for CourtFlex approval.</strong> Players can't find or book{" "}
        {club.name} yet. Meanwhile, set up your courts, hours and rates, payments and staff. Your{" "}
        {settings.trial_days}-day free trial starts when it's approved.
      </div>
    );
  }

  if (club.read_only) {
    return (
      <div
        role="status"
        className="border-b border-signal-red/50 bg-signal-red/10 px-4 py-2.5 text-sm sm:px-6"
      >
        <strong className="font-semibold">This venue is read-only.</strong> Bookings and records stay visible.
        New bookings and payments are paused until the subscription is renewed.
      </div>
    );
  }
  if (!canManage || club.subscription_status !== "trialing") return null;
  if (sub.isPending) return <Skeleton className="h-10 rounded-none" />;
  if (!sub.data || sub.data.trial_days_left === null || !sub.data.trial_ends_at) return null;

  const days = sub.data.trial_days_left;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b court-line bg-court-surface px-4 py-2.5 text-sm sm:px-6">
      <span>
        <strong className="font-semibold">
          {days} {days === 1 ? "day" : "days"} left
        </strong>{" "}
        in this venue's free trial of {sub.data.plan.name}. It ends{" "}
        {formatDateShort(sub.data.trial_ends_at, club.timezone)}.
      </span>
      <Link to="subscription" className="tap font-semibold text-accent underline underline-offset-4">
        View plan
      </Link>
    </div>
  );
}

function PhoneNav({
  items,
  feedBadge,
  onOpenMore,
}: {
  items: NavItem[];
  feedBadge: { text?: string; label?: string };
  onOpenMore: () => void;
}) {
  const { pathname } = useLocation();
  const overflow = items.length > PHONE_TABS;
  const tabs = overflow ? items.slice(0, PHONE_TABS - 1) : items;
  const rest = overflow ? items.slice(PHONE_TABS - 1) : [];
  const restActive = rest.some((i) => pathname.split("/").includes(i.to));
  const tabClass = (active: boolean) =>
    cn(
      "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-2xs font-semibold transition-[color,transform] duration-150 active:scale-95 min-[360px]:text-2xs",
      active ? "text-accent" : "text-line-dim",
    );

  return (
    <nav
      aria-label="Venue"
      className="app-dock fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex rounded-2xl p-1.5 md:hidden"
    >
      {tabs.map(({ to, label, icon: Icon, end, tourId }) => (
        <NavLink
          key={label}
          to={to}
          end={end}
          data-tour={tourId}
          className={({ isActive }) => tabClass(isActive)}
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
                {to === "feed" && <TabCountBadge {...feedBadge} />}
              </span>
              <span className="max-w-full truncate">{to === "feed" ? "Feed" : label}</span>
            </>
          )}
        </NavLink>
      ))}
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
