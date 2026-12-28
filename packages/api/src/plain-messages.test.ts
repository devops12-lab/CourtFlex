import { describe, expect, it } from "vitest";
import { plainServerMessage } from "./client";

describe("plainServerMessage", () => {
  it("keeps a sentence our server wrote", () => {
    expect(plainServerMessage(409, { success: false, message: "This match has already ended." })).toBe(
      "This match has already ended.",
    );
  });

  it("shows the first thing to fix instead of 'The given data was invalid.'", () => {
    const body = { message: "The given data was invalid.", errors: { fee: ["Enter the fee in pesos."] } };
    expect(plainServerMessage(422, body)).toBe("Enter the fee in pesos.");
    expect(plainServerMessage(422, { message: body.message })).toBe("Check the details and try again.");
  });

  it("never shows what an unexpected failure says about itself", () => {
    const message = 'SQLSTATE[HY000]: no such column (SQL: update "matches")';
    expect(plainServerMessage(500, { message })).toMatch(/^Something went wrong on our side/);
  });

  it.each([
    [401, "Unauthenticated.", /Sign in/],
    [403, "This action is unauthorized.", /permission/],
    [429, "Too Many Attempts.", /Wait a minute/],
    [502, undefined, /few minutes/],
    [418, undefined, /didn't work/],
  ])("explains a %i without the number or the framework's words", (status, message, expected) => {
    const shown = plainServerMessage(status, { message });
    expect(shown).toMatch(expected);
    expect(shown).not.toContain(String(status));
  });
});
