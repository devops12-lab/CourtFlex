import { describe, expect, it } from "vitest";
import { formatSettings, repeatDates, sessionFormat, type SessionFormat } from "./session-setup";

describe("session formats", () => {
  it.each(Object.keys(formatSettings) as SessionFormat[])("reads %s back from its own settings", (format) => {
    expect(sessionFormat(formatSettings[format])).toBe(format);
  });

  it("describes settings saved before formats existed", () => {
    expect(sessionFormat({ ...formatSettings.queue, match_format: "king_of_court" })).toBe("queue");
    expect(sessionFormat({ ...formatSettings.queue, play_mode: "singles" })).toBe("queue");
    expect(sessionFormat({ ...formatSettings.fixed, match_format: "fair_queue" })).toBe("fixed");
  });
});

describe("repeatDates", () => {
  it("lists the dates after the first at the same time", () => {
    expect(repeatDates("2026-12-18T10:00:00.000Z", 1, 4)).toEqual([
      "2026-12-25T10:00:00.000Z",
      "2027-01-01T10:00:00.000Z",
      "2027-01-08T10:00:00.000Z",
    ]);
    expect(repeatDates("2026-12-18T10:00:00.000Z", 2, 2)).toEqual(["2027-01-01T10:00:00.000Z"]);
  });

  it("adds nothing to a session held once", () => {
    expect(repeatDates("2026-12-18T10:00:00.000Z", 1, 1)).toEqual([]);
  });
});
