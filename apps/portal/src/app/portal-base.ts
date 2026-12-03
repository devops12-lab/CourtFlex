import type { ClubMembershipSummary } from "@courtflex/api";

/**
 * The portal is one app served at two bases on the player's address: `/owner` for owners and
 * managers, `/staff` for front desk, court attendant and scorer accounts. The base is decided
 * once per page load, from the address the browser opened, and never changes after that.
 */
export const OWNER_BASE = "/owner";
export const STAFF_BASE = "/staff";

const atBase = (pathname: string, base: string) => pathname === base || pathname.startsWith(`${base}/`);

/** Which base this page load came in on. */
export const portalBase = (): string =>
  atBase(window.location.pathname, STAFF_BASE) ? STAFF_BASE : OWNER_BASE;

export const isStaffPortal = () => portalBase() === STAFF_BASE;

/** Owners and managers run the venue; every other membership is staff-only. */
export const runsVenue = (memberships: readonly ClubMembershipSummary[]) =>
  memberships.some((m) => m.role_key === "owner" || m.role_key === "manager");

/** The base an account belongs at. The Super Admin counts as owner tier: they manage any venue. */
export const portalHomeFor = (
  me: { global_roles: readonly string[]; memberships: readonly ClubMembershipSummary[] } | undefined,
) => (me?.global_roles.includes("super_admin") || runsVenue(me?.memberships ?? []) ? OWNER_BASE : STAFF_BASE);
