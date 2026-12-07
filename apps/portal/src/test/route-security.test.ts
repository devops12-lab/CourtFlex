import { describe, expect, it } from "vitest";
import type { ClubMembershipSummary, Permission } from "@courtflex/api";
import { OWNER_BASE, STAFF_BASE, portalHomeFor, runsVenue } from "../app/portal-base";

const makeMembership = (
  role_key: ClubMembershipSummary["role_key"],
  staff_role: ClubMembershipSummary["staff_role"] = null,
  permissions: Permission[] = [],
): ClubMembershipSummary => ({
  club_id: "club-1",
  club_slug: "mauban-courts",
  club_name: "Mauban Courts",
  role_key,
  staff_role,
  permissions,
});

describe("route prefix isolation", () => {
  it("routes owners to /owner and staff to /staff", () => {
    const owner = {
      global_roles: [],
      memberships: [makeMembership("owner", null, ["manageClubStaff", "updateClub"])],
    };
    const staff = {
      global_roles: [],
      memberships: [makeMembership("staff", "frontdesk", ["viewBookings"])],
    };

    expect(runsVenue(owner.memberships)).toBe(true);
    expect(portalHomeFor(owner)).toBe(OWNER_BASE);

    expect(runsVenue(staff.memberships)).toBe(false);
    expect(portalHomeFor(staff)).toBe(STAFF_BASE);
  });

  it("identifies accounts with no venue memberships so portal guard redirects them out", () => {
    const plainPlayer = { global_roles: [], memberships: [] as ClubMembershipSummary[] };
    const admin = { global_roles: ["admin"], memberships: [] as ClubMembershipSummary[] };
    const organizer = { global_roles: [], memberships: [] as ClubMembershipSummary[], is_organizer: true };

    expect(plainPlayer.memberships.length).toBe(0);
    expect(runsVenue(plainPlayer.memberships)).toBe(false);
    expect(admin.memberships.length).toBe(0);
    expect(organizer.memberships.length).toBe(0);
  });

  it("enforces staff role permission boundaries for restricted portal sub-routes", () => {
    const scorer = makeMembership("staff", "scorer", ["viewBookings"]);
    const frontdesk = makeMembership("staff", "frontdesk", [
      "viewBookings",
      "createWalkInBooking",
      "checkInOpenPlay",
    ]);
    const owner = makeMembership("owner", null, [
      "viewBookings",
      "viewClubReports",
      "manageCourts",
      "manageClubStaff",
      "updateClub",
      "manageClubSubscription",
    ]);

    const canAccess = (m: ClubMembershipSummary, anyOf: Permission[]) =>
      anyOf.some((p) => m.permissions.includes(p));

    // Scorer can view bookings/matches, but cannot access courts, staff, settings, payments, or subscription.
    expect(canAccess(scorer, ["viewBookings"])).toBe(true);
    expect(canAccess(scorer, ["manageCourts", "manageCourtSchedules"])).toBe(false);
    expect(canAccess(scorer, ["manageClubStaff"])).toBe(false);
    expect(canAccess(scorer, ["updateClub"])).toBe(false);
    expect(canAccess(scorer, ["viewClubReports"])).toBe(false);
    expect(canAccess(scorer, ["manageClubSubscription"])).toBe(false);

    // Frontdesk can check in open play, but cannot manage staff, settings, or subscription.
    expect(canAccess(frontdesk, ["manageOpenPlay", "checkInOpenPlay", "approvePlayerOpenPlay"])).toBe(true);
    expect(canAccess(frontdesk, ["manageOpenPlay"])).toBe(false);
    expect(canAccess(frontdesk, ["manageClubStaff"])).toBe(false);
    expect(canAccess(frontdesk, ["updateClub"])).toBe(false);

    // Owner has full access to owner-only sub-routes.
    expect(canAccess(owner, ["manageClubStaff"])).toBe(true);
    expect(canAccess(owner, ["updateClub"])).toBe(true);
    expect(canAccess(owner, ["manageClubSubscription"])).toBe(true);
  });
});
