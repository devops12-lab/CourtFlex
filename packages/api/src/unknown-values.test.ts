import { expect, test } from "vitest";
import { announcementSchema } from "./admin-schemas";
import { avatarFrameSchema, personWithAvatarSchema } from "./schemas";

test("a person with an unknown frame still shows, without one", () => {
  const person = { id: "6", name: "Demo Player" };

  expect(personWithAvatarSchema.parse({ ...person, avatar_frame: "gold" }).avatar_frame).toBeNull();
  expect(personWithAvatarSchema.parse({ ...person, avatar_frame: "prism" }).avatar_frame).toBe("prism");
  expect(avatarFrameSchema.parse(undefined)).toBeUndefined();
});

test("an announcement with an unknown tone still shows, as information", () => {
  const announcement = {
    id: "1",
    title: "Payouts",
    message: "Every Tuesday.",
    audience: "owners",
    tone: "success",
    starts_at: "2026-12-24T00:00:00+00:00",
    ends_at: null,
    created_by: { id: "1", name: "CourtFlex" },
    created_at: "2026-12-24T00:00:00+00:00",
    status: "live",
  };

  expect(announcementSchema.parse(announcement).tone).toBe("info");
  expect(announcementSchema.parse({ ...announcement, tone: "warning" }).tone).toBe("warning");
});
