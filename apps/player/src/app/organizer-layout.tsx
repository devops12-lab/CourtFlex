import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { Award, House, LayoutDashboard, LogOut, Trophy, UserRound, UsersRound, Wallet } from "lucide-react";
import { useLogout, useMe } from "@courtflex/api";
import { cn, ErrorState, OfflineBanner, PageLoader, ThemeToggle, Wordmark } from "@courtflex/ui";
import { InstallAppButton, NotificationBell, NotificationInboxProvider, RoleTourProvider, TourTriggerButton } from "@courtflex/features";

const navGroups = [
  {
    label: "Overview",
    items: [{ to: "/organizer", label: "Dashboard", icon: LayoutDashboard, end: true, tourId: "org-dashboard" }],
  },
  {
    label: "Run",
    items: [
      { to: "/organizer/clubs", label: "Clubs", icon: UsersRound, end: false, tourId: "org-clubs" },
      { to: "/organizer/sessions", label: "Open Play", icon: Trophy, end: false, tourId: "org-sessions" },
      { to: "/organizer/tournaments", label: "Tournaments", icon: Award, end: false, tourId: "org-tournaments" },
    ],
  },
  {
    label: "Account",
    items: [
      { to: "/organizer/payments", label: "Payments", icon: Wallet, end: false, tourId: "org-payments" },
      { to: "/organizer/profile", label: "Profile", icon: UserRound, end: false, tourId: "org-profile" },
    ],
  },
];
const nav = navGroups.flatMap((group) => group.items);

// Phones fit four tabs; Payments and Profile open from the dashboard/profile.
const phoneNav = nav.filter((n) => n.to !== "/organizer/profile" && n.to !== "/organizer/payments");

const initials = (name: string | undefined) =>
  (name ?? "Organizer")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "O";

/**
 * Notifications store player-app links (`/open-play/2`). The organizer area serves
 * the same sessions and tournaments at its own addresses, so point them there.
 */
const organizerLink = (link: string) => {
  const session = /^\/open-play\/(\d+)/.exec(link);
  if (session) return `/organizer/sessions/${session[1]}/run`;
  if (link.startsWith("/tournaments/")) return `/organizer${link}`;
  return link;
};

/**
 * The organizer's own shell at /organizer. It has its own dashboard and menus, so none
 * of the player's pages (courts, bookings, matches, rankings) appear here.
 */
export function OrganizerLayout() {
  return (
    <NotificationInboxProvider config={{ scope: "venue", resolveLink: organizerLink }}>
      <OrganizerShell />
    </NotificationInboxProvider>
  );
}

function OrganizerShell() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const me = useMe();
  const logout = useLogout();
  const signOut = () => logout.mutate(undefined, { onSettled: () => window.location.assign("/login") });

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
    <RoleTourProvider role="organizer" userId={me.data.id} onNavigate={(route) => navigate(route)}>
      <div className="app-shell flex min-h-dvh flex-col lg:flex-row">
      <aside className="app-sidebar hidden w-[17rem] shrink-0 flex-col border-r lg:fixed lg:inset-y-0 lg:left-0 lg:z-20 lg:flex lg:w-72">
        <div className="shrink-0 border-b border-line/10 px-5 pt-5 pb-4">
          <div className="flex items-center justify-between gap-3">
            <Link to="/organizer" aria-label="Organizer dashboard" className="inline-flex">
              <Wordmark />
            </Link>
            <NotificationBell />
          </div>
          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-ball/25 bg-ball/8 px-2.5 py-1 text-[0.65rem] font-bold tracking-[0.14em] text-accent uppercase">
              <span className="size-1.5 rounded-full bg-ball" aria-hidden />
              Organizer
            </span>
            <span className="truncate text-xs text-line-dim">Clubs, games, tournaments.</span>
          </div>
        </div>

        <nav aria-label="Organizer" className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-3 py-5">
          {navGroups.map((group) => (
            <div key={group.label}>
              <p className="mb-1.5 px-3 text-[0.63rem] font-bold tracking-[0.16em] text-line-dim/70 uppercase">
                {group.label}
              </p>
              <div className="flex flex-col gap-0.5">
                {group.items.map(({ to, label, icon: Icon, end, tourId }) => (
                  <NavLink
                    key={to}
                    to={to}
                    end={end}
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

          {/* Organizer accounts have no player app; a player who runs a club can go back. */}
          {!me.data.is_organizer && (
            <Link
              to="/home"
              className="mt-auto flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-line-dim transition-colors hover:bg-court-raised/45 hover:text-line"
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-lg text-line-dim/80">
                <House className="size-4" aria-hidden />
              </span>
              Player app
            </Link>
          )}
        </nav>

        <div className="shrink-0 border-t border-line/10 p-3">
          <InstallAppButton className="mb-2" />
          <TourTriggerButton className="mb-2" />
          <ThemeToggle labels={false} className="mb-2 w-full justify-between" />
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
                className="grid size-9 shrink-0 place-items-center rounded-full text-line-dim transition-colors hover:bg-court-raised hover:text-line"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-72">
        <OfflineBanner />
        <header className="app-topbar sticky top-0 z-30 flex h-[calc(4rem+env(safe-area-inset-top))] items-center justify-between border-b px-4 pt-[env(safe-area-inset-top)] lg:hidden">
          <Link to="/organizer" className="flex min-h-11 items-center gap-2.5">
            <Wordmark compact className="size-8" />
            <span>
              <span className="block text-[0.6rem] font-bold tracking-[0.16em] text-accent uppercase">
                Organizer
              </span>
              <span className="block text-sm leading-tight font-semibold">CourtFlex</span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <InstallAppButton compact />
            <TourTriggerButton compact />
            <ThemeToggle variant="icon" />
            <NotificationBell />
            {!me.data.is_organizer && (
              <Link
                to="/home"
                className="flex h-10 items-center gap-1.5 rounded-full border border-line/15 px-3 text-xs font-semibold text-line-dim"
              >
                <House className="size-4" aria-hidden />
                Player app
              </Link>
            )}
            <NavLink
              to="/organizer/profile"
              aria-label="Profile"
              className={({ isActive }) =>
                cn(
                  "grid size-11 place-items-center overflow-hidden rounded-full border text-xs font-bold transition-colors",
                  isActive
                    ? "border-ball/40 bg-ball/10 text-accent"
                    : "border-line/15 bg-court-raised/50 text-line-dim hover:text-line",
                )
              }
            >
              {me.data.avatar_url ? (
                <img src={me.data.avatar_url} alt="" className="size-full object-cover" />
              ) : (
                initials(me.data.name)
              )}
            </NavLink>
          </div>
        </header>

        <main className="flex-1 px-4 pt-6 pb-32 sm:px-6 md:px-8 md:pt-8 lg:px-10 lg:pb-12">
          {/* Keyed by page, so each new page settles in. */}
          <div key={pathname} className="page-enter">
            <Outlet />
          </div>
        </main>
      </div>

      <nav
        aria-label="Organizer"
        className="app-dock fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex rounded-2xl p-1.5 lg:hidden"
      >
        {phoneNav.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[0.63rem] font-semibold transition-colors",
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
                <span className="truncate">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
    </RoleTourProvider>
  );
}
