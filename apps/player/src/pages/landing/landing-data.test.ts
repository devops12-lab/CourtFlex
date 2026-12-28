import type { Me, OpenPlaySession, TournamentSummary } from "@courtflex/api";
import { describe, expect, it } from "vitest";
import { workspaceFor } from "../../app/portal";
import { liveNow, openForEntries, upcomingSessions } from "./landing-data";

const session = (id: string, status: string, starts_at: string) =>
  ({ id, status, starts_at, title: id, venue: { name: "Riverside" } }) as unknown as OpenPlaySession;
const tournament = (slug: string, status: string, starts_at: string) =>
  ({ slug, status, starts_at, name: slug, venue: { name: "Riverside" } }) as unknown as TournamentSummary;

const now = Date.parse("2026-12-23T12:00:00Z");
const sessions = [
  session("later", "published", "2026-12-25T10:00:00Z"),
  session("playing", "live", "2026-12-23T11:00:00Z"),
  session("sooner", "published", "2026-12-24T10:00:00Z"),
];
const tournaments = [
  tournament("far", "registration", "2027-02-01T00:00:00Z"),
  tournament("started-late", "registration", "2026-12-20T00:00:00Z"),
  tournament("near", "registration", "2027-01-01T00:00:00Z"),
  tournament("on-court", "in_progress", "2026-12-23T00:00:00Z"),
  tournament("over", "completed", "2026-12-01T00:00:00Z"),
];

describe("what the landing page shows", () => {
  it("lists only events being played as live", () => {
    expect(liveNow(sessions, tournaments).map((e) => e.to)).toEqual([
      "/sessions/playing",
      "/tournaments/on-court",
    ]);
    expect(liveNow(undefined, undefined)).toEqual([]);
  });

  it("puts the next session first and leaves out live ones", () => {
    expect(upcomingSessions(sessions).map((s) => s.id)).toEqual(["sooner", "later"]);
  });

  it("offers only tournaments someone can still enter, soonest first", () => {
    expect(openForEntries(tournaments, now).map((t) => t.slug)).toEqual(["near", "far"]);
  });
});

describe("the way back to work in the site header", () => {
  const account = (over: Partial<Me>) =>
    workspaceFor({ global_roles: [], memberships: [], is_organizer: false, ...over } as unknown as Me);
  const member = (role_key: string) => [{ role_key }] as unknown as Me["memberships"];

  it("sends each kind of account to its own area", () => {
    expect(account({ global_roles: ["admin"] as Me["global_roles"] })?.href).toBe("/admin/");
    expect(account({ memberships: member("owner") })?.href).toBe("/owner/");
    expect(account({ memberships: member("frontdesk") })?.href).toBe("/staff/");
  });

  it("leaves players and organizers in the player app", () => {
    expect(account({})).toBeNull();
    expect(account({ is_organizer: true, memberships: member("owner") })).toBeNull();
  });
});
