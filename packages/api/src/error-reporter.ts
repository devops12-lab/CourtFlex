/**
 * Global frontend error reporting to the backend error store (`POST
 * /api/v1/errors`). Every CourtFlex app installs this once at boot so
 * uncaught errors and unhandled promise rejections reach the sysadmin
 * panel with a stable error ID, alongside backend-captured errors.
 *
 * The endpoint is CSRF-exempt and heavily throttled server-side, so a
 * report is sent with `keepalive` straight away — even while the page is
 * unloading. Reports are deduplicated per session and volume-capped so a
 * crash loop can't flood anything.
 */

/** Max reports per page load, across all sources. */
const MAX_REPORTS_PER_SESSION = 20;

import { apiBaseUrl } from "./client";

export type ErrorReportPayload = {
  message: string;
  level?: "error" | "critical" | "warning" | "info";
  exception_class?: string;
  file?: string;
  line?: number;
  stack?: string;
  url?: string;
  request_id?: string;
  context?: Record<string, unknown>;
};

let installed = false;
let sent = 0;
const sentSignatures = new Set<string>();

function signature(report: ErrorReportPayload): string {
  return `${report.exception_class ?? ""}|${report.file ?? ""}|${report.message.slice(0, 200)}`;
}

/**
 * Send one error report. Fire-and-forget: never throws, never logs — a
 * failure to report must not create a new error to report.
 */
export function reportError(report: ErrorReportPayload): void {
  if (sent >= MAX_REPORTS_PER_SESSION) return;

  const key = signature(report);
  if (sentSignatures.has(key)) return;
  sentSignatures.add(key);

  // Skip our own machinery so the reporter can't feed itself.
  if (report.stack?.includes("error-reporter.ts")) return;

  sent += 1;

  const body = JSON.stringify({
    ...report,
    message: report.message.slice(0, 2000),
    stack: report.stack?.slice(0, 20000),
    url: report.url ?? (typeof location !== "undefined" ? location.href : undefined),
    context: {
      ...report.context,
      language: typeof navigator !== "undefined" ? navigator.language : undefined,
      viewport: typeof innerWidth !== "undefined" ? `${innerWidth}x${innerHeight}` : undefined,
    },
  });

  try {
    void fetch(new URL(`${apiBaseUrl()}/errors`, window.location.origin), {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      credentials: "include",
      keepalive: true,
      body,
    }).catch(() => undefined);
  } catch {
    // Reporting is best-effort by design.
  }
}

/** Attach global handlers for uncaught errors and rejections. Idempotent. */
export function installErrorReporter(): void {
  if (installed || typeof window === "undefined") return;
  installed = true;

  window.addEventListener("error", (event) => {
    // resource errors (img/script) have no error object worth a stack.
    const error = event.error;
    reportError({
      message: error?.message || event.message || "Uncaught error",
      exception_class: error?.name,
      file: error?.filename ?? event.filename ?? undefined,
      line: error?.lineno ?? event.lineno,
      stack: error?.stack,
      level: "error",
    });
  });

  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason;
    reportError({
      message: reason instanceof Error ? reason.message : `Unhandled promise rejection: ${String(reason).slice(0, 500)}`,
      exception_class: reason instanceof Error ? reason.name : undefined,
      stack: reason instanceof Error ? reason.stack : undefined,
      level: "error",
    });
  });
}
