// Super Admin: every user account (A3). Search, look at an account across the
// system, suspend or reactivate it with a reason, and send a password reset.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { api } from "./client";
import { adminUserDetailSchema, adminUserRowSchema } from "./admin-user-schemas";
import { adminKeys } from "./admin-hooks";
import type { AuditEntry } from "./admin-types";
import type { UserActivity } from "./admin-directory";
import type { AuthProvider, AvatarFields, ClubRole, ISODateTime, PersonRef, UserGender, UUID } from "./types";

/** What someone is on CourtFlex. One account can be several. */
export type UserRole = "admin" | "sysadmin" | "owner" | "staff" | "club_admin" | "organizer" | "player";

/** A role an Admin can grant when creating an account. */
export type CreatableRole = "player" | "owner" | "staff" | "organizer" | "admin";

export interface CreateAdminUserInput {
  name: string;
  email: string;
  phone?: string;
  gender?: UserGender | null;
  password: string;
  role: CreatableRole;
  /** Required for owner, staff and organizer accounts. */
  venue_id?: string;
}

export type UserStatus = "active" | "suspended" | "unverified";

export interface AdminUserRow extends AvatarFields {
  id: UUID;
  name: string;
  email: string;
  phone: string | null;
  gender?: UserGender | null;
  auth_provider?: AuthProvider;
  roles: UserRole[];
  status: UserStatus;
  /** Venues they own or work at, e.g. "Owner at Mauban Pickleball Courts". */
  venue_roles: Array<{ club_id: UUID; club_name: string; role_key: ClubRole }>;
}

export interface AdminUserDetail extends AdminUserRow {
  home_city: string | null;
  player: { skill: string; location: string | null } | null;
  clubs: Array<{ id: UUID; name: string; role: string; status: string }>;
  bookings: { upcoming: number; total: number };
  suspension: { at: ISODateTime; by: PersonRef; reason: string } | null;
  history: AuditEntry[];
  /** What they played, booked, run and pay for. Missing from older servers. */
  activity?: UserActivity;
}

export interface UserSearch {
  q?: string;
  role?: UserRole | "";
  status?: UserStatus | "";
}

/**
 * Platform admins run the platform rather than use it, so they are left out of the
 * customer account list shown to admins.
 */
const isPlatformAdmin = (row: AdminUserRow) => row.roles.includes("admin") || row.roles.includes("sysadmin");

export function useAdminUsers(search: UserSearch) {
  return useQuery({
    queryKey: [...adminKeys.all, "users", search],
    queryFn: async () => {
      const rows = await api<AdminUserRow[]>("/admin/users", {
        query: {
          q: search.q || undefined,
          role: search.role || undefined,
          status: search.status || undefined,
        },
        schema: z.array(adminUserRowSchema),
      });
      return rows.filter((row) => !isPlatformAdmin(row));
    },
    placeholderData: keepPreviousData,
  });
}

export function useAdminUser(id: string | undefined) {
  return useQuery({
    queryKey: [...adminKeys.all, "user", id],
    queryFn: () => api<AdminUserDetail>(`/admin/users/${id}`, { schema: adminUserDetailSchema }),
    enabled: !!id,
  });
}

/** Creates an account in any role, with the venue granted for venue-scoped roles. */
export function useCreateAdminUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateAdminUserInput) =>
      api<AdminUserRow>("/admin/users", { method: "POST", body: input, schema: adminUserRowSchema }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

/** Suspend (reason required, the person sees it when they try to sign in) or reactivate. */
export function useUserStatus(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { status: "suspended" | "active"; reason?: string }) =>
      api(`/admin/users/${id}/status`, { method: "PATCH", body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

export interface UpdateAdminUserInput {
  name: string;
  email: string;
  phone?: string | null;
  gender?: UserGender | null;
  role?: CreatableRole;
  /** Required when changing role to owner, staff, or organizer. */
  venue_id?: string;
}

/** Updates profile details and optionally changes the account's role. */
export function useUpdateAdminUser(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: UpdateAdminUserInput) =>
      api<AdminUserRow>(`/admin/users/${id}`, { method: "PATCH", body: input, schema: adminUserRowSchema }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

/** Closes the account and anonymises it; bookings and payments stay on record. */
export function useDeleteAdminUser(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { reason?: string }) =>
      api<{ deleted: true }>(`/admin/users/${id}`, { method: "DELETE", body: input }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}

/** Emails the person a link to choose a new password. */
export function useSendPasswordReset(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<{ sent: true }>(`/admin/users/${id}/password-reset`, { method: "POST" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: adminKeys.all }),
  });
}
