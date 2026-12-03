import { z } from "zod";
import type { AppNotification, NotificationPage, NotificationPreferences } from "./notification-types";

const iso = z.iso.datetime({ offset: true });
const category = z.enum(["matches", "tournaments", "bookings", "clubs", "friends", "platform"]);

export const appNotificationSchema: z.ZodType<AppNotification> = z.object({
  id: z.string(),
  category,
  type: z.string(),
  title: z.string(),
  body: z.string(),
  link: z.string().nullable(),
  read_at: iso.nullable(),
  created_at: iso,
});

export const notificationPageSchema: z.ZodType<NotificationPage> = z.object({
  items: z.array(appNotificationSchema),
  unread: z.number().int().nonnegative(),
});

const preference = z.object({ in_app: z.boolean(), email: z.boolean() });

export const notificationPreferencesSchema: z.ZodType<NotificationPreferences> = z.object({
  matches: preference,
  tournaments: preference,
  bookings: preference,
  clubs: preference,
  friends: preference,
  platform: preference,
});
