// The front desk camera scans the QR printed on the booking pass, which carries
// the booking code itself. Prefixed codes from URLs and legacy guest codes work too.
import { describe, expect, it } from "vitest";
import { parseScannedBookingCode } from "../modules/bookings/scan-code";

describe("parseScannedBookingCode", () => {
  it("reads the booking code carried by the pass QR", () => {
    expect(parseScannedBookingCode("BK-TZFJKC6N")).toBe("BK-TZFJKC6N");
    expect(parseScannedBookingCode("  bk-tzfjkc6n ")).toBe("BK-TZFJKC6N");
  });

  it("extracts prefixed codes from a link or legacy CF- code", () => {
    expect(parseScannedBookingCode("https://courtflex.online/pass?code=BK-TZFJKC6N")).toBe("BK-TZFJKC6N");
    expect(parseScannedBookingCode("cf-alpha1")).toBe("CF-ALPHA1");
  });

  it("accepts unprefixed guest codes with a digit", () => {
    expect(parseScannedBookingCode("abc12345")).toBe("ABC12345");
  });

  it("ignores QR payloads that are not booking codes", () => {
    expect(parseScannedBookingCode("https://example.com")).toBeNull();
    expect(parseScannedBookingCode("hello")).toBeNull();
  });
});
