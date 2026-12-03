import { describe, expect, it } from "vitest";
import type { ClubMembershipSummary } from "@courtflex/api";
import { OWNER_BASE, STAFF_BASE, portalBase, portalHomeFor } from "../app/portal-base";

const atPath = (path: string) => window.history.replaceState({}, "", path);
const member = (role_key: ClubMembershipSummary["role_key"]) => ({ role_key }) as ClubMembershipSummary;

describe("portal base", () => {
  it("reads the base from the address the page loaded on", () => {
    atPath("/staff/v/rally-club/bookings");
    expect(portalBase()).toBe(STAFF_BASE);
    atPath("/owner/v/rally-club/bookings");
    expect(portalBase()).toBe(OWNER_BASE);
    atPath("/");
    expect(portalBase()).toBe(OWNER_BASE);
  });

  it("sends owners and managers to the owner portal", () => {
    expect(portalHomeFor({ global_roles: [], memberships: [member("owner")] })).toBe(OWNER_BASE);
    expect(portalHomeFor({ global_roles: [], memberships: [member("manager")] })).toBe(OWNER_BASE);
    // Owner at one venue is enough, even while staffing another.
    expect(portalHomeFor({ global_roles: [], memberships: [member("front_desk"), member("owner")] })).toBe(
      OWNER_BASE,
    );
  });

  it("sends every other staff role to the staff portal", () => {
    expect(portalHomeFor({ global_roles: [], memberships: [member("front_desk")] })).toBe(STAFF_BASE);
    expect(portalHomeFor({ global_roles: [], memberships: [member("court_attendant")] })).toBe(STAFF_BASE);
    expect(portalHomeFor({ global_roles: [], memberships: [member("scorer")] })).toBe(STAFF_BASE);
  });

  it("treats the Super Admin as owner tier", () => {
    expect(portalHomeFor({ global_roles: ["super_admin"], memberships: [] })).toBe(OWNER_BASE);
  });
});
