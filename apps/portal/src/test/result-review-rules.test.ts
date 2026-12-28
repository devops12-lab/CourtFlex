import { describe, expect, it } from "vitest";
import { matchResultProblems } from "@courtflex/api";
import { readScore } from "@courtflex/features";

describe("reading a typed score", () => {
  it.each([
    ["0", 0],
    [" 11 ", 11],
    ["99", 99],
  ])("accepts %j", (text, score) => {
    expect(readScore(text)).toBe(score);
  });

  it.each(["", "-1", "100", "1.5", "1e1", "eleven"])("refuses %j", (text) => {
    expect(readScore(text)).toBeNull();
  });
});

describe("problems after a saved result", () => {
  it("returns the server's messages", () => {
    expect(matchResultProblems({ errors: ["The bracket didn't move on."] })).toEqual([
      "The bracket didn't move on.",
    ]);
  });

  it.each([undefined, {}, { errors: [] }, { errors: "no" }])("is empty for %j", (response) => {
    expect(matchResultProblems(response)).toEqual([]);
  });
});
