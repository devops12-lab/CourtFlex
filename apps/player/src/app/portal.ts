import type { ClubMembershipSummary, Me } from "@courtflex/api";

/**
 * Owners run their venue from the owner portal at /owner; venue staff
 * (manager, frontdesk, scorer) get the staff portal at /staff. Both are the
 * same app, mounted twice, and the portal itself sends anyone who opens the wrong one back.
 */
export function portalEntry(memberships: readonly ClubMembershipSummary[]) {
  const runsVenue = memberships.some((m) => m.role_key === "owner");
  return runsVenue
    ? { href: "/owner/", name: "owner portal", label: "Owner portal" }
    : { href: "/staff/", name: "staff portal", label: "Staff portal" };
}

/** Where an account that isn't a player works, and what to call it. Null for players and organizers. */
export function workspaceFor(me: Me | undefined): { href: string; label: string } | null {
  if (!me) return null;
  if (me.global_roles.includes("sysadmin")) return { href: "/sysadmin/panel", label: "System panel" };
  if (me.global_roles.includes("admin")) return { href: "/admin/", label: "Admin" };
  if (!me.is_organizer && me.memberships.length > 0) {
    return { href: portalEntry(me.memberships).href, label: "My venue" };
  }
  return null;
}
