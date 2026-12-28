import { z } from "zod";
import type { AdminUserDetail, AdminUserRow } from "./admin-users";
import { auditEntrySchema } from "./admin-schemas";
import { avatarShape } from "./schemas";
import { userActivitySchema } from "./admin-directory";

const iso = z.iso.datetime({ offset: true });
const person = z.object({ id: z.string(), name: z.string() });
const clubRole = z.enum(["owner", "organizer", "staff"]);

const rowShape = {
  id: z.string(),
  name: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  gender: z.enum(["male", "female"]).nullable().optional(),
  ...avatarShape,
  auth_provider: z.enum(["password", "google"]).optional(),
  roles: z.array(z.enum(["admin", "sysadmin", "owner", "staff", "club_admin", "organizer", "player"])),
  status: z.enum(["active", "suspended", "unverified"]),
  venue_roles: z.array(z.object({ club_id: z.string(), club_name: z.string(), role_key: clubRole })),
};

export const adminUserRowSchema: z.ZodType<AdminUserRow> = z.object(rowShape);

export const adminUserDetailSchema: z.ZodType<AdminUserDetail> = z.object({
  ...rowShape,
  home_city: z.string().nullable(),
  player: z.object({ skill: z.string(), location: z.string().nullable() }).nullable(),
  clubs: z.array(z.object({ id: z.string(), name: z.string(), role: z.string(), status: z.string() })),
  bookings: z.object({ upcoming: z.number().int().nonnegative(), total: z.number().int().nonnegative() }),
  suspension: z.object({ at: iso, by: person, reason: z.string() }).nullable(),
  history: z.array(auditEntrySchema),
  activity: userActivitySchema.optional(),
});
