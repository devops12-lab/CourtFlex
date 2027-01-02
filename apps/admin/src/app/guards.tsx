import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { ApiError, useLogout, useMe } from "@courtflex/api";
import { Button, EmptyState, ErrorState, PageLoader, Wordmark } from "@courtflex/ui";

/** The shared sign-in page, outside this app. It sends the person back to `path` (inside /admin) afterwards. */
export const signInUrl = (path = "/") => `/login?next=${encodeURIComponent(`/admin${path}`)}`;

/** Leaves for the shared sign-in page. A full page load, since it's another app. */
export function SignInRedirect({ to }: { to?: string }) {
  const location = useLocation();
  const from = to ?? (location.state as { from?: string } | null)?.from ?? "/";
  useEffect(() => window.location.replace(signInUrl(from)), [from]);
  return <PageLoader />;
}

/**
 * Restores the session and lets only the Super Admin in. Everyone else is
 * told plainly, with a way back; the server refuses them too.
 */
/**
 * System pages (database backups, error logs) belong to the sysadmin
 * portal, but Super Admins may inspect them too. Everyone else gets the
 * same plain refusal as RequireAdmin.
 */
export function RequireSystemAccess() {
  const me = useMe();
  const location = useLocation();
  const logout = useLogout();

  if (me.isPending) return <PageLoader />;
  if (me.error) {
    if (me.error instanceof ApiError && me.error.isUnauthenticated) {
      return <SignInRedirect to={location.pathname + location.search} />;
    }
    return (
      <div className="mx-auto max-w-lg p-6 pt-24">
        <ErrorState message={me.error.message} onRetry={() => me.refetch()} />
      </div>
    );
  }
  const roles = me.data.global_roles;
  if (!roles.includes("admin") && !roles.includes("sysadmin")) {
    const homeHref =
      me.data.memberships.length > 0
        ? me.data.memberships.some((m) => m.role_key === "owner")
          ? "/owner/"
          : "/staff/"
        : me.data.is_organizer
          ? "/organizer"
          : "/home";
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 p-6">
        <Wordmark />
        <div className="app-card p-7">
          <p className="app-eyebrow">System</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.03em]">
            This area is for system operators
          </h1>
          <p className="mt-2 text-line-dim">
            You're signed in as {me.data.email}, which doesn't have system access.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href={homeHref}
              className="inline-flex h-11 items-center rounded-full bg-ball px-5 font-semibold text-ball-ink hover:bg-ball-bright"
            >
              Go back
            </a>
            <Button
              onClick={() =>
                logout.mutate(undefined, { onSettled: () => window.location.assign(signInUrl()) })
              }
            >
              Sign in with another account
            </Button>
          </div>
        </div>
      </main>
    );
  }
  return <Outlet />;
}

export function RequireAdmin() {
  const me = useMe();
  const location = useLocation();
  const logout = useLogout();

  if (me.isPending) return <PageLoader />;
  if (me.error) {
    if (me.error instanceof ApiError && me.error.isUnauthenticated) {
      return <SignInRedirect to={location.pathname + location.search} />;
    }
    return (
      <div className="mx-auto max-w-lg p-6 pt-24">
        <ErrorState message={me.error.message} onRetry={() => me.refetch()} />
      </div>
    );
  }
  if (!me.data.global_roles.includes("admin")) {
    const isSysadmin = me.data.global_roles.includes("sysadmin");
    const isOwner = me.data.memberships.some((m) => m.role_key === "owner");
    const homeHref = isSysadmin
      ? "/sysadmin/panel"
      : me.data.is_organizer
        ? "/organizer"
        : me.data.memberships.length > 0
          ? isOwner
            ? "/owner/"
            : "/staff/"
          : "/home";
    const homeLabel = isSysadmin
      ? "Go to SysAdmin panel"
      : me.data.is_organizer
        ? "Go to organizer dashboard"
        : me.data.memberships.length > 0
          ? isOwner
            ? "Go to owner portal"
            : "Go to staff portal"
          : "Go to your home";

    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-5 p-6">
        <Wordmark />
        <div className="app-card p-7">
          <p className="app-eyebrow">Admin</p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.03em]">This area is for Admins</h1>
          <p className="mt-2 text-line-dim">
            You're signed in as {me.data.email}, which doesn't have Admin access.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a
              href={homeHref}
              className="inline-flex h-11 items-center rounded-full bg-ball px-5 font-semibold text-ball-ink hover:bg-ball-bright"
            >
              {homeLabel}
            </a>
            <Button
              onClick={() =>
                logout.mutate(undefined, { onSettled: () => window.location.assign(signInUrl()) })
              }
            >
              Sign in with another account
            </Button>
          </div>
        </div>
      </main>
    );
  }
  return <Outlet />;
}

/**
 * Pages for Admins inside the shared layout. A System Admin without the Admin
 * role lands on the community feed instead of the dashboard.
 */
export function RequireAdminPage() {
  const me = useMe();
  const location = useLocation();
  if (me.data && !me.data.global_roles.includes("admin")) {
    if (location.pathname === "/") return <Navigate to="/community-feed" replace />;
    return (
      <div data-no-guide>
        <EmptyState
          title="This page is for Admins"
          body="Your account runs the community feed and the system pages. Ask an Admin if you need something from here."
        />
      </div>
    );
  }
  return <Outlet />;
}

/** Backups and error logs belong to the system administrator, not to every admin. */
export function RequireSystemAdmin() {
  const me = useMe();
  if (me.data && !me.data.global_roles.includes("sysadmin")) {
    return (
      <div data-no-guide>
        <EmptyState
          title="This page is for system administrators"
          body="Your admin account can't open backups or error logs. Ask a system administrator if you need something from here."
        />
      </div>
    );
  }
  return <Outlet />;
}
