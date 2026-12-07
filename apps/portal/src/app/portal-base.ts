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

/** Owners run the venue; venue staff accounts belong in the staff portal. */
export const runsVenue = (memberships: readonly ClubMembershipSummary[]) =>
  memberships.some((m) => m.role_key === "owner");

/** The base an account belongs at: owners at /owner, staff at /staff. */
export const portalHomeFor = (
  me: { global_roles: readonly string[]; memberships: readonly ClubMembershipSummary[] } | undefined,
) => (runsVenue(me?.memberships ?? []) ? OWNER_BASE : STAFF_BASE);
