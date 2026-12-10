import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { ApiError, useMe, type Permission } from "@courtflex/api";
import { ErrorState, PageLoader } from "@courtflex/ui";
import { useClubContext } from "./club-context";
import { portalBase, portalHomeFor } from "./portal-base";
import { NotFoundPage } from "../modules/clubs/NotFoundPage";

export function FullPageLoading() {
  return <PageLoader />;
}

/** The shared sign-in page, outside this app. It sends the person back to `path` afterwards. */
export const signInUrl = (path = "/") => `/login?next=${encodeURIComponent(`${portalBase()}${path}`)}`;

/** Leaving for the other base is a full page load: each base is its own mount of this app. */
function CrossBaseRedirect({ to }: { to: string }) {
  useEffect(() => window.location.replace(to), [to]);
  return <FullPageLoading />;
}

/** Leaves the portal for the shared sign-in page. A full page load, since it's another app. */
export function SignInRedirect({ to }: { to?: string }) {
  const location = useLocation();
  const from = to ?? (location.state as { from?: string } | null)?.from ?? "/";
  useEffect(() => window.location.replace(signInUrl(from)), [from]);
  return <FullPageLoading />;
}

/** Restores the cookie session; sends signed-out people to the shared sign-in page. */
export function RequireSession() {
  const me = useMe();
  const location = useLocation();

  if (me.isPending) return <FullPageLoading />;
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
  if (!me.data) return <FullPageLoading />;

  // Accounts without venue memberships do not belong in /owner or /staff.
  if (me.data.memberships.length === 0) {
    // A Google venue-owner sign-up still owes us its venue.
    if (me.data.pending_owner) return <CrossBaseRedirect to="/join/owner?google=1" />;
    if (me.data.global_roles.includes("sysadmin")) return <CrossBaseRedirect to="/sysadmin/panel" />;
    if (me.data.global_roles.includes("admin")) return <CrossBaseRedirect to="/admin/" />;
    if (me.data.is_organizer) return <CrossBaseRedirect to="/organizer" />;
    return <CrossBaseRedirect to="/home" />;
  }

  // Owners belong at /owner, staff at /staff. Anyone who opens the other base is
  // sent to their own, which is also what stops staff from reaching the owner portal.
  const home = portalHomeFor(me.data);
  if (home !== portalBase())
    return <CrossBaseRedirect to={`${home}${location.pathname}${location.search}`} />;

  return <Outlet />;
}

/**
 * Route-level permission guard inside `/owner/v/:clubSlug/*` and `/staff/v/:clubSlug/*`.
 * Blocks unauthorized roles before the target page mounts or fires its queries.
 */
export function RequirePermission({
  anyOf,
  message = "Your role doesn't have access to this page.",
}: {
  anyOf: readonly Permission[];
  message?: string;
}) {
  const { can } = useClubContext();
  if (!anyOf.some((permission) => can(permission))) {
    return <NotFoundPage message={message} />;
  }
  return <Outlet />;
}

/** Sends people to their venue, or the picker when they have several. */
export function HomeRedirect() {
  const me = useMe();
  const memberships = me.data?.memberships ?? [];
  if (memberships.length === 1) return <Navigate to={`/v/${memberships[0]!.club_slug}`} replace />;
  return <Navigate to="/venues" replace />;
}
