import type { ClubMembershipSummary } from "@courtflex/api";

/**
 * Owners and managers run their venue from the owner portal at /owner; front desk, court
 * attendant and scorer accounts get the staff portal at /staff. Both are the same app,
 * mounted twice, and the portal itself sends anyone who opens the wrong one back.
 */
export function portalEntry(memberships: readonly ClubMembershipSummary[]) {
  const runsVenue = memberships.some((m) => m.role_key === "owner" || m.role_key === "manager");
  return runsVenue
    ? { href: "/owner/", name: "owner portal", label: "Owner portal" }
    : { href: "/staff/", name: "staff portal", label: "Staff portal" };
}
