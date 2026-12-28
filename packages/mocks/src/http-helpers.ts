import { delay, HttpResponse } from "msw";
import type { Me, Permission } from "@courtflex/api";
import {
  activeMembership,
  clubs,
  memberships,
  rolePermissions,
  staffRolePermissions,
  users,
  viaSuperAdmin,
} from "./db";
import { audit, supportLine, suspendedUsers } from "./admin-db";
import { needsOnboarding, pendingOwners, unverified } from "./player-db";
import { members } from "./open-play-db";
import { isApprovedOrganizer } from "./organizer-db";

export const API = "*/api/v1";
export const SESSION_KEY = "courtflex-mock-session";

export const ok = <T>(data: T, status = 200) => HttpResponse.json({ data }, { status });

/** `ok` with a pagination/summary envelope, mirroring the Laravel meta shape. */
export const okWithMeta = <T>(data: T, meta: Record<string, unknown>, status = 200) =>
  HttpResponse.json({ data, meta }, { status });

/** A list, or one page of it when the request asks for a page, as the API answers. */
export function okList<T>(request: Request, rows: T[], meta: Record<string, unknown> = {}) {
  const params = new URL(request.url).searchParams;
  if (!params.has("page")) return ok(rows);
  const page = Number(params.get("page"));
  const size = Number(params.get("per_page") ?? 12);
  return okWithMeta(rows.slice((page - 1) * size, page * size), {
    page,
    per_page: size,
    last_page: Math.max(1, Math.ceil(rows.length / size)),
    total: rows.length,
    ...meta,
  });
}

export const noContent = () => new HttpResponse(null, { status: 204 });

export const fail = (status: number, message: string, errors?: Record<string, string[]>) =>
  HttpResponse.json({ message, errors }, { status });

export const invalid = (errors: Record<string, string[]>) => fail(422, "The given data was invalid.", errors);

export const latency = () => delay(250 + Math.random() * 350);

export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_RE = /^([01]\d|2[0-3]):(00|30)$/;

export function sessionUser() {
  const id = sessionStorage.getItem(SESSION_KEY);
  // A suspended account's session ends: it acts as signed out.
  if (id && suspendedUsers[id]) return undefined;
  return users.find((u) => u.id === id);
}

/** Venue owners' and admins' accounts without a player profile don't go through player onboarding. */
function isStaffOnly(userId: string, hasPlayerProfile: boolean) {
  const user = users.find((u) => u.id === userId)!;
  return (
    !hasPlayerProfile &&
    !unverified.has(userId) &&
    (user.super_admin || memberships.some((m) => m.user_id === userId))
  );
}

export function meFor(userId: string): Me {
  const u = users.find((x) => x.id === userId)!;
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    gender: u.super_admin ? null : (u.gender ?? null),
    avatar_url: u.avatar ?? null,
    auth_provider: u.auth_provider,
    global_roles: u.super_admin ? ["admin"] : [],
    // Approved organizer sign-ups open the organizer app; a club owner still reaches the
    // organizer area through can_organize, as before.
    is_organizer: isApprovedOrganizer(u.email),
    can_start_club:
      isApprovedOrganizer(u.email) ||
      memberships.some((m) => m.user_id === u.id && m.status === "active" && m.role_key === "organizer"),
    can_organize:
      isApprovedOrganizer(u.email) ||
      memberships.some((m) => m.user_id === u.id && m.status === "active" && m.role_key === "organizer") ||
      members.some(
        (m) =>
          m.organizer_type === "community" &&
          m.player_id === u.id &&
          m.status === "active" &&
          (m.role === "owner" || m.role === "admin"),
      ),
    has_player_profile: u.has_player_profile,
    email_verified: !unverified.has(u.id),
    needs_onboarding:
      isApprovedOrganizer(u.email) || isStaffOnly(u.id, u.has_player_profile) ? false : needsOnboarding(u.id),
    // Platform admins never carry a gender; player-only accounts must choose one once.
    needs_gender: !u.super_admin && u.gender == null,
    pending_owner: pendingOwners.has(u.id),
    memberships: memberships
      .filter((m) => m.user_id === u.id && m.status === "active")
      .map((m) => {
        const club = clubs.find((c) => c.id === m.club_id)!;
        return {
          club_id: club.id,
          club_slug: club.slug,
          club_name: club.name,
          role_key: m.role_key,
          staff_role: m.role_key === "staff" ? (m.staff_role ?? "frontdesk") : null,
          permissions:
            m.role_key === "staff"
              ? staffRolePermissions[m.staff_role ?? "frontdesk"]
              : rolePermissions[m.role_key],
        };
      }),
  };
}

/**
 * Tenant guard: the club comes from the URL, but access comes from the
 * signed-in user's membership. Never trust the club id alone (§4.2).
 */
export function authorize(clubId: string, permission: Permission) {
  const user = sessionUser();
  if (!user) return { error: fail(401, "Your session has ended. Sign in again.") } as const;
  const club = clubs.find((c) => c.id === clubId);
  const membership = activeMembership(clubId, user.id);
  if (!club || !membership) return { error: fail(404, "Venue not found.") } as const;
  const perms =
    membership.role_key === "staff"
      ? staffRolePermissions[membership.staff_role ?? "frontdesk"]
      : rolePermissions[membership.role_key];
  if (!perms.includes(permission)) {
    return { error: fail(403, "Your role at this venue doesn't allow this action.") } as const;
  }
  return { user, club, membership, error: null } as const;
}

/** Plain words for the audit log when the Super Admin changes a venue. */
const changeWords: Partial<Record<Permission, string>> = {
  updateClub: "venue details or settings",
  manageCourts: "courts",
  manageCourtSchedules: "court hours, rates or closures",
  createWalkInBooking: "a walk-in booking",
  recordOnsitePayment: "a payment or receipt",
  adjustOnsitePayment: "a refund or correction",
  cancelBooking: "a booking",
  manageClubStaff: "venue staff",
};

/**
 * Like authorize, but also refuses changes while the club is read-only (§13.6),
 * suspended or declined. The Super Admin can still change it; that's audited.
 */
export function authorizeChange(clubId: string, permission: Permission) {
  const auth = authorize(clubId, permission);
  if (auth.error) return auth;
  if (viaSuperAdmin(clubId, auth.user.id)) {
    audit(
      auth.user.id,
      "venue.changed_by_super_admin",
      `Changed ${changeWords[permission] ?? "settings"} at ${auth.club.name}`,
      { type: "venue", id: auth.club.id, name: auth.club.name },
    );
    return auth;
  }
  if (auth.club.status === "suspended" || auth.club.status === "rejected") {
    return {
      error: fail(
        403,
        auth.club.status === "suspended"
          ? `This venue is suspended by CourtFlex, so it can't be changed. ${supportLine()}`
          : `CourtFlex declined this venue, so it can't be changed. ${supportLine()}`,
      ),
    } as const;
  }
  if (auth.club.read_only) {
    return {
      error: fail(
        403,
        "This venue is read-only because its subscription has ended. Renew the plan to make changes.",
      ),
    } as const;
  }
  return auth;
}
