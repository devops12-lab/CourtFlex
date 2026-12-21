import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  applyBootstrapDatasets,
  computeOfflineCourtOptions,
  computeOfflineVenueHours,
  getOfflineDb,
  OfflineScheduleUnavailableError,
  queueOfflineMatchCreate,
  queueOfflineOpenPlaySessionCreate,
  queueOfflineScoreEvent,
  readOfflineMatchDetail,
  readOfflineSessions,
  readOfflineTournaments,
  searchOfflinePlayers,
  setOfflineSyncEnabled,
} from "./index";
import { defaultFormat } from "../scoring";

describe("Offline-First Workflows (Court Availability, Entity Readers, Offline Mutations)", () => {
  const tomorrow = "2026-12-22";
  const slotStart = `${tomorrow}T10:00:00.000Z`; // 18:00 Asia/Manila
  const slotEnd = `${tomorrow}T12:00:00.000Z`; // 20:00 Asia/Manila

  beforeEach(async () => {
    setOfflineSyncEnabled(true);
    const db = getOfflineDb();
    await db.delete();
    await db.open();

    await applyBootstrapDatasets(
      "user-1",
      10,
      1,
      {
        clubs: [
          {
            id: "venue-1",
            name: "Metro Pickleball Club",
            slug: "metro-pickleball",
            city: "Makati",
            province: "Metro Manila",
            timezone: "Asia/Manila",
            accepts_community_sessions: true,
            status: "active",
          },
        ],
        courts: [
          {
            id: "court-1",
            tenant_id: "venue-1",
            name: "Court 1",
            indoor_outdoor: "indoor",
            status: "active",
            is_active: true,
            hourly_rate: "500.00",
            operating_hours: [
              { day_of_week: 2, open_time: "06:00", close_time: "22:00", is_closed: false },
            ],
            blocked_schedules: [],
          },
          {
            id: "court-2",
            tenant_id: "venue-1",
            name: "Court 2",
            indoor_outdoor: "outdoor",
            status: "active",
            is_active: true,
            hourly_rate: "400.00",
            operating_hours: [
              { day_of_week: 2, open_time: "06:00", close_time: "22:00", is_closed: false },
            ],
            blocked_schedules: [
              {
                starts_at: `${tomorrow}T10:30:00.000Z`,
                ends_at: `${tomorrow}T11:30:00.000Z`,
                reason: "Net repair",
              },
            ],
          },
        ],
        bookings: [],
        open_play: [
          {
            id: "session-existing",
            tenant_id: "venue-1",
            venue_id: "venue-1",
            title: "Morning Dinks",
            starts_at: `${tomorrow}T01:00:00.000Z`,
            ends_at: `${tomorrow}T03:00:00.000Z`,
            court_ids: ["court-1"],
            capacity: 12,
            status: "published",
          },
        ],
        players: [
          { id: "p-1", name: "Alex Rivera", home_city: "Makati", phone_last4: "4421" },
          { id: "p-2", name: "Jamie Santos", home_city: "Taguig", phone_last4: "9812" },
        ],
        tournaments: [
          {
            id: "t-1",
            slug: "grand-singles",
            name: "Grand Singles Open",
            tenant_id: "venue-1",
            venue_id: "venue-1",
            format: "single_elimination",
            match_type: "singles",
            status: "registration",
            capacity: 100,
            entry_fee: "250.00",
            starts_at: `${tomorrow}T00:00:00.000Z`,
          },
        ],
      },
      { from: "2026-12-01T00:00:00.000Z", to: "2027-02-01T00:00:00.000Z" },
    );
  });

  it("computes venue hours and court availability offline including blocked schedules and local provisional holds", async () => {
    const hours = await computeOfflineVenueHours("venue-1", tomorrow);
    expect(hours?.opens_at).toBeTruthy();
    expect(hours?.closes_at).toBeTruthy();

    const options = await computeOfflineCourtOptions("venue-1", slotStart, slotEnd);
    expect(options).toHaveLength(2);
    expect(options.find((c) => c.id === "court-1")?.available).toBe(true);
    expect(options.find((c) => c.id === "court-1")?.price).toBe("1000.00");
    expect(options.find((c) => c.id === "court-2")?.available).toBe(false);
    expect(options.find((c) => c.id === "court-2")?.reason).toContain("Net repair");

    // Creating a provisional Open Play session offline immediately blocks Court 1 on this device
    await queueOfflineOpenPlaySessionCreate({
      userId: "user-1",
      organizerType: "venue",
      organizerId: "venue-1",
      venueId: "venue-1",
      courtIds: ["court-1"],
      title: "Offline Evening Open Play",
      description: "Created while disconnected",
      sessionType: "open_play",
      skillLevel: "all",
      startsAt: slotStart,
      endsAt: slotEnd,
      registrationDeadline: slotStart,
      capacity: 12,
      fee: "150",
      memberFee: "100",
      membersOnly: false,
    });

    const afterCreate = await computeOfflineCourtOptions("venue-1", slotStart, slotEnd);
    expect(afterCreate.find((c) => c.id === "court-1")?.available).toBe(false);
    expect(afterCreate.find((c) => c.id === "court-1")?.reason).toContain("open play");
  });

  it("throws OfflineScheduleUnavailableError when date is outside provisioned coverage window", async () => {
    await expect(
      computeOfflineCourtOptions("venue-1", "2027-06-15T10:00:00.000Z", "2027-06-15T12:00:00.000Z"),
    ).rejects.toThrow(OfflineScheduleUnavailableError);
  });

  it("reads sessions, tournaments, and searches players offline from bootstrap without prior route visits", async () => {
    const sessions = await readOfflineSessions();
    expect(sessions.some((s) => s.title === "Morning Dinks")).toBe(true);

    const tournaments = await readOfflineTournaments();
    expect(tournaments.some((t) => t.slug === "grand-singles")).toBe(true);

    const found = await searchOfflinePlayers("alex");
    expect(found).toHaveLength(1);
    expect(found[0]?.name).toBe("Alex Rivera");
  });

  it("creates a match offline and replays live scoring and undo events durably", async () => {
    const created = await queueOfflineMatchCreate({
      userId: "user-1",
      matchType: "singles",
      category: "casual",
      teams: [
        [{ id: "p-1", name: "Alex Rivera" }],
        [{ id: "p-2", name: "Jamie Santos" }],
      ],
      format: defaultFormat as unknown as Record<string, unknown>,
      firstServing: 0,
    });

    await queueOfflineScoreEvent({
      userId: "user-1",
      matchId: created.localId,
      eventUuid: "ev-1",
      type: "rally",
      winner: 0,
      seq: 1,
      baseVersion: 1,
    });
    await queueOfflineScoreEvent({
      userId: "user-1",
      matchId: created.localId,
      eventUuid: "ev-2",
      type: "rally",
      winner: 0,
      seq: 2,
      baseVersion: 1,
    });
    await queueOfflineScoreEvent({
      userId: "user-1",
      matchId: created.localId,
      eventUuid: "ev-3",
      type: "undo",
      winner: null,
      seq: 3,
      baseVersion: 1,
    });

    const detail = await readOfflineMatchDetail(created.localId);
    expect(detail).not.toBeNull();
    expect(detail?.state.games[0]?.points).toEqual([1, 0]);
    expect(detail?.state.rallies).toBe(1);
  });
});
