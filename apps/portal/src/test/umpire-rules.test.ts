import { describe, expect, it } from "vitest";
import { ApiError, umpireOverlapMessage, type UmpireAssignment } from "@courtflex/api";
import { isUmpireNotice, umpireAction } from "@courtflex/features";

const assignment = (over: Partial<UmpireAssignment>): UmpireAssignment => ({
  id: "1",
  event_type: "open_play",
  event_id: "7",
  event_name: "Friday Dinks",
  event_status: "in_progress",
  event_link: "/sessions/7",
  starts_at: null,
  ends_at: null,
  timezone: "Asia/Manila",
  venue_name: null,
  court_id: "3",
  court_name: "Court 1",
  status: "active",
  end_reason: null,
  assigned_at: null,
  ended_at: null,
  current: null,
  upcoming: [],
  completed: [],
  ...over,
});

const match = (over: Partial<NonNullable<UmpireAssignment["current"]>>) => ({
  id: "9",
  label: "Match 005",
  stage: null,
  teams: ["Ana", "Ben"] as [string, string],
  score: null,
  state: "ready" as const,
  scoring_url: null,
  ...over,
});

describe("what an umpire can do on a court", () => {
  it("offers nothing while the court has no match", () => {
    expect(umpireAction(assignment({}))).toBeNull();
  });

  it("opens the scoreboard of a live match", () => {
    const current = match({ state: "live", scoring_url: "/matches/12?session=7" });
    expect(umpireAction(assignment({ current }))).toEqual({
      label: "Open scoreboard",
      to: "/matches/12?session=7",
    });
  });

  it("waits on the court page until the host starts an open play match", () => {
    expect(umpireAction(assignment({ current: match({}) }))?.to).toBe("/open-play/7/courts/3/score");
  });

  it.each(["submitted", "under_review"] as const)("offers no scoring once the score is %s", (state) => {
    const current = match({ state, scoring_url: "/matches/12" });
    expect(umpireAction(assignment({ current }))).toBeNull();
  });
});

describe("umpire notices", () => {
  it.each([
    ["scorer_assigned", true],
    ["umpire_match_ready", true],
    ["result_official", false],
  ])("%s counts as an umpire notice: %s", (type, expected) => {
    expect(isUmpireNotice(type)).toBe(expected);
  });
});

describe("an umpire who is busy", () => {
  it("lets the host confirm only an overlap", () => {
    const overlap = new ApiError(409, { message: "Busy", errors: { allow_overlap: ["Uma is busy."] } });
    expect(umpireOverlapMessage(overlap)).toBe("Uma is busy.");
    expect(umpireOverlapMessage(new ApiError(409, { message: "This event has ended." }))).toBeNull();
    expect(umpireOverlapMessage(null)).toBeNull();
  });
});
