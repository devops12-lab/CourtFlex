import type { ZodType } from "zod";
import { learnPageAddresses } from "./page-addresses";
import type { ApiEnvelope, ApiValidationBody } from "./types";

let baseUrl = "/api/v1";
let sanctum = false;

/**
 * @param options.sanctum true when talking to the Laravel API, so the CSRF
 * cookie is fetched before the first request that changes something. The mock
 * API has no such endpoint, so it stays off by default.
 */
export function configureApi(options: { baseUrl: string; sanctum?: boolean }) {
  baseUrl = options.baseUrl.replace(/\/$/, "");
  sanctum = options.sanctum ?? false;
}

/** The configured API root, e.g. "/api/v1" — used by the error reporter. */
export function apiBaseUrl(): string {
  return baseUrl;
}

/**
 * Where to open a private file, such as a payment receipt. The API sends a path that only
 * works while signed in; older data can still hold a full address or the picture itself.
 */
export function apiFileUrl(path: string): string {
  return path.startsWith("/") && !path.startsWith("//") && !path.startsWith(baseUrl + "/")
    ? baseUrl + path
    : path;
}

// ── Simulated offline (for development and tests) ─────────
// Lets us see offline states without unplugging. Real offline still comes
// from the browser; see useOnline in @courtflex/ui.

let simulatedOffline = false;
const networkListeners = new Set<() => void>();

export function setSimulatedOffline(offline: boolean) {
  simulatedOffline = offline;
  networkListeners.forEach((l) => l());
}

export function isSimulatedOffline() {
  return simulatedOffline;
}

export function subscribeSimulatedNetwork(listener: () => void) {
  networkListeners.add(listener);
  return () => {
    networkListeners.delete(listener);
  };
}

// ── Errors ────────────────────────────────────────────────

/** network: no response. http: the server said no. contract: the response wasn't what we expect. */
export type ApiErrorKind = "network" | "http" | "contract";

export class ApiError extends Error {
  readonly status: number;
  readonly kind: ApiErrorKind;
  readonly errors: Record<string, string[]>;
  readonly code: string | undefined;
  readonly details: unknown;

  constructor(status: number, body: ApiValidationBody, kind: ApiErrorKind = "http") {
    super(body.message);
    this.status = status;
    this.kind = kind;
    this.errors = body.errors ?? {};
    this.code = body.code;
    this.details = body.details;
  }

  /** First error for a field, for showing under an input. */
  field(name: string): string | undefined {
    return this.errors[name]?.[0];
  }

  get isUnauthenticated() {
    return this.status === 401;
  }
}

/** This installation's id, mirrored by the offline database (`getOrCreateDeviceId`). */
function deviceId(): string | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage.getItem("courtflex_device_id");
  } catch {
    return null;
  }
}

function readCookie(name: string): string | undefined {
  if (typeof document === "undefined") return undefined;
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match?.[1] ? decodeURIComponent(match[1]) : undefined;
}

/**
 * Laravel only sets the XSRF-TOKEN cookie after this call, and rejects any
 * POST without it as a 419. Requests share one in-flight fetch.
 */
let csrfCookie: Promise<void> | undefined;

function ensureCsrfCookie(force = false): Promise<void> {
  if (force) csrfCookie = undefined;
  if (csrfCookie) return csrfCookie;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  csrfCookie = fetch(new URL("/sanctum/csrf-cookie", new URL(baseUrl, window.location.origin)), {
    credentials: "include",
    headers: { Accept: "application/json" },
    signal: controller.signal,
  })
    .then(() => undefined)
    .catch(() => {
      // Let the next unsafe request try again.
      csrfCookie = undefined;
    })
    .finally(() => clearTimeout(timer));
  return csrfCookie;
}

const UNEXPECTED =
  "Something went wrong on our side. Try again in a moment, and contact support if it keeps happening.";

const STATUS_MESSAGES: Record<number, string> = {
  401: "Sign in to continue.",
  403: "You don't have permission to do this.",
  404: "We couldn't find that. It may have been moved or removed.",
  409: "Something changed since you opened this page. Refresh and try again.",
  413: "That file is too large. Choose a smaller one.",
  419: "Your session has expired. Refresh the page and try again.",
  429: "Too many tries. Wait a minute, then try again.",
  502: "CourtFlex is busy or being updated. Try again in a few minutes.",
  503: "CourtFlex is busy or being updated. Try again in a few minutes.",
  504: "CourtFlex is busy or being updated. Try again in a few minutes.",
};

/** Framework wording that says nothing useful to the person reading it. */
const FRAMEWORK_MESSAGES = new Set([
  "Unauthenticated.",
  "This action is unauthorized.",
  "Too Many Attempts.",
  "CSRF token mismatch.",
  "Server Error",
  "Service Unavailable",
]);

/** What to tell the person when the server says no. */
export function plainServerMessage(
  status: number,
  body: Partial<ApiValidationBody> & { success?: boolean },
): string {
  const fallback =
    STATUS_MESSAGES[status] ?? (status >= 500 ? UNEXPECTED : "That didn't work. Refresh and try again.");
  // A 5xx that isn't in our own format can carry an exception's text.
  if (status >= 500 && body.success !== false) return fallback;
  if (body.message === "The given data was invalid.") {
    return Object.values(body.errors ?? {})[0]?.[0] ?? "Check the details and try again.";
  }
  return body.message && !FRAMEWORK_MESSAGES.has(body.message) ? body.message : fallback;
}

const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);

/** How long to wait for an answer: long enough for slow mobile data, short enough to say something. */
export const REQUEST_TIMEOUT_MS = 30_000;
/** Uploads (receipts, photos, database backups) get longer. */
export const UPLOAD_TIMEOUT_MS = 300_000;

const timeoutError = () =>
  new ApiError(
    0,
    {
      message:
        "CourtFlex is taking too long to answer. Check your connection and try again. If you were saving something, check whether it went through before trying again.",
    },
    "network",
  );

/** "Too many attempts", with the wait the server asked for when it said one. */
function tooManyMessage(response: Response): string | undefined {
  const seconds = Number(response.headers.get("Retry-After"));
  if (!Number.isFinite(seconds) || seconds <= 0) return undefined;
  const wait = seconds < 90 ? `${Math.ceil(seconds)} seconds` : `${Math.ceil(seconds / 60)} minutes`;
  return `Too many attempts. Wait ${wait}, then try again.`;
}

const offlineError = () =>
  new ApiError(
    0,
    {
      message:
        typeof navigator !== "undefined" && navigator.onLine === false
          ? "You're offline. Connect to the internet and try again."
          : "Can't reach CourtFlex. Check your connection and try again.",
    },
    "network",
  );

/**
 * Calls the Laravel API. Auth uses Sanctum's cookie session: no tokens are
 * stored in JavaScript. The XSRF cookie is echoed back as a header.
 * Pass a schema to check the response shape before the UI uses it.
 */
export async function api<T>(
  path: string,
  init: {
    method?: string;
    body?: unknown;
    query?: Record<string, string | undefined>;
    schema?: ZodType<T>;
    /** Paged lists: the schema reads `{ data, meta }` instead of just `data`. */
    paged?: boolean;
    /** Override the wait for an answer, in milliseconds. */
    timeoutMs?: number;
  } = {},
): Promise<T> {
  if (simulatedOffline) throw offlineError();

  const method = init.method ?? "GET";
  const isUnsafe = !safeMethods.has(method);

  const url = new URL(baseUrl + path, window.location.origin);
  for (const [key, value] of Object.entries(init.query ?? {})) {
    if (value !== undefined && value !== "") url.searchParams.set(key, value);
  }

  if (sanctum && isUnsafe && !readCookie("XSRF-TOKEN")) {
    await ensureCsrfCookie();
  }

  const isForm = init.body instanceof FormData;
  const timeoutMs = init.timeoutMs ?? (isForm ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS);
  let timedOut = false;
  const send = () => {
    // A stalled connection must end with a message, never a button that spins forever.
    const controller = new AbortController();
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    const headers: Record<string, string> = { Accept: "application/json" };
    if (init.body !== undefined && !isForm) headers["Content-Type"] = "application/json";
    const xsrf = readCookie("XSRF-TOKEN");
    if (xsrf) headers["X-XSRF-TOKEN"] = xsrf;
    // Which installation this is: while a device runs an event offline, the server only
    // lets that device change it. Set once offline mode has prepared this device.
    const device = deviceId();
    if (device) headers["X-Device-Id"] = device;
    return fetch(url, {
      method,
      headers,
      credentials: "include",
      signal: controller.signal,
      body:
        init.body === undefined ? undefined : isForm ? (init.body as FormData) : JSON.stringify(init.body),
    }).finally(() => clearTimeout(timer));
  };

  let response: Response;
  try {
    response = await send();
    // If Laravel's CSRF token rotated or expired (419), refresh once and retry.
    if (response.status === 419 && sanctum && isUnsafe) {
      await ensureCsrfCookie(true);
      response = await send();
    }
  } catch {
    // Reported as a connection problem, so a signed-in person keeps their offline copy and isn't signed out.
    throw timedOut ? timeoutError() : offlineError();
  }

  if (response.status === 204) return undefined as T;

  const json = (await response.json().catch(() => ({}))) as ApiEnvelope<T> | ApiValidationBody;

  if (!response.ok) {
    const body = json as ApiValidationBody;
    throw new ApiError(response.status, {
      message:
        (response.status === 429 ? tooManyMessage(response) : undefined) ??
        plainServerMessage(response.status, body),
      errors: body.errors,
      code: body.code,
      details: body.details,
    });
  }

  // Read before the schema, which drops what it doesn't name.
  learnPageAddresses(json);

  const data = init.paged ? (json as T) : (json as ApiEnvelope<T>).data;
  if (!init.schema) return data;

  const parsed = init.schema.safeParse(data);
  if (!parsed.success) {
    console.error(`Unexpected response from ${init.method ?? "GET"} ${path}`, parsed.error.issues);
    throw new ApiError(
      response.status,
      {
        message:
          "CourtFlex got a response it didn't expect. Reload the page, and contact support if it keeps happening.",
      },
      "contract",
    );
  }
  return parsed.data;
}
