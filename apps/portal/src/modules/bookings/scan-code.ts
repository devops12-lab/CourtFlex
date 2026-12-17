/**
 * Reads a booking code from a QR payload. The pass QR holds the code itself,
 * but prefixed codes inside a URL and legacy CF- or unprefixed guest codes are
 * accepted too.
 */
export function parseScannedBookingCode(raw: string): string | null {
  const value = raw.trim().toUpperCase();
  const prefixed = value.match(/(?:BK|CF)-[A-Z0-9]{4,12}/);
  if (prefixed) return prefixed[0];
  return /^(?=[A-Z0-9]*\d)[A-Z0-9]{6,12}$/.test(value) ? value : null;
}
