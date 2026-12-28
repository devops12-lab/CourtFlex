const BACKOFF_SCHEDULE_MS = [5_000, 15_000, 30_000, 60_000, 120_000, 300_000] as const;

const PERMANENT_ERROR_CODES = new Set([
  "unauthorized",
  "unauthorized_club",
  "payment_verification_required",
  "unsupported_entity",
  "unsupported_operation",
  "invalid_status",
  "invalid_tournament_status",
  "court_unavailable",
  "not_found",
  "not_allowed",
  "result_required",
  "idempotency_key_conflict",
]);

export function isPermanentSyncError(errorCode?: string | null, httpStatus?: number): boolean {
  if (errorCode && PERMANENT_ERROR_CODES.has(errorCode)) {
    return true;
  }
  if (
    httpStatus !== undefined &&
    httpStatus >= 400 &&
    httpStatus < 500 &&
    httpStatus !== 408 &&
    httpStatus !== 429
  ) {
    return true;
  }
  return false;
}

/**
 * Computes the next retry delay in ms using exponential backoff + randomized jitter (±20%).
 */
export function computeNextRetryDelayMs(retryCount: number, randomFn: () => number = Math.random): number {
  const index = Math.min(Math.max(0, retryCount), BACKOFF_SCHEDULE_MS.length - 1);
  const base = BACKOFF_SCHEDULE_MS[index] ?? 300_000;
  const jitterFactor = 0.8 + randomFn() * 0.4;
  return Math.round(base * jitterFactor);
}

export function computeNextRetryIso(
  retryCount: number,
  nowMs = Date.now(),
  randomFn: () => number = Math.random,
): string {
  return new Date(nowMs + computeNextRetryDelayMs(retryCount, randomFn)).toISOString();
}

export function isEligibleForRetry(nextRetryAt: string | null | undefined, nowMs = Date.now()): boolean {
  if (!nextRetryAt) return true;
  const parsed = Date.parse(nextRetryAt);
  if (Number.isNaN(parsed)) return true;
  return parsed <= nowMs;
}
