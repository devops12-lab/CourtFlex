import { createContext, useContext } from "react";
import type { Club, ClubMembershipSummary, Permission, StaffRole } from "@courtflex/api";

export interface ClubContextValue {
  club: Club;
  membership: ClubMembershipSummary;
  /** UI courtesy only. The API enforces every permission again. */
  can: (permission: Permission) => boolean;
}

export const ClubContext = createContext<ClubContextValue | null>(null);

export function useClubContext(): ClubContextValue {
  const value = useContext(ClubContext);
  if (!value) throw new Error("useClubContext must be used inside ClubLayout");
  return value;
}

export const roleLabels: Record<ClubMembershipSummary["role_key"], string> = {
  owner: "Owner",
  organizer: "Organizer",
  staff: "Staff",
};

export const staffRoleLabels: Record<StaffRole, string> = {
  manager: "Manager",
  frontdesk: "Front desk",
  scorer: "Umpire / Scorer",
};

export function membershipRoleLabel(m: Pick<ClubMembershipSummary, "role_key" | "staff_role">): string {
  if (m.role_key === "staff" && m.staff_role) {
    return staffRoleLabels[m.staff_role];
  }
  return roleLabels[m.role_key];
}
