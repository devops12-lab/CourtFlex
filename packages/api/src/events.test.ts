import { describe, expect, it } from "vitest";
import { eventSearchQuery } from "./events";

describe("eventSearchQuery", () => {
  it("sends only what the person chose", () => {
    expect(eventSearchQuery({ page: 2, search: "  " })).toEqual({ page: "2", per_page: "12" });
    expect(
      eventSearchQuery({
        page: 1,
        search: "smash",
        price: "free",
        openSpots: true,
        level: "novice",
        dateFrom: "2027-03-12",
      }),
    ).toMatchObject({
      search: "smash",
      price: "free",
      open_spots: "1",
      level: "novice",
      date_from: "2027-03-12",
    });
  });

  it("sends a rough position, never the exact one, and puts the nearest first", () => {
    const query = eventSearchQuery({
      page: 1,
      sort: "newest",
      near: { lat: 14.599512, lng: 120.984222, radiusKm: 25 },
    });
    expect(query).toMatchObject({ lat: "14.60", lng: "120.98", radius_km: "25", sort: "nearest" });
  });
});
