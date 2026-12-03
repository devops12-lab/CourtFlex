import fs from "node:fs";
import path from "node:path";
import type { Page, TestInfo } from "@playwright/test";

export type RoleKey = "admin" | "owner" | "staff" | "organizer" | "player";

export interface DemoAccount {
  roleKey: RoleKey;
  roleLabel: string;
  name: string;
  email: string;
  password: string;
  scope: string;
}

export type WorkflowStatus =
  | "PASSED"
  | "FAILED"
  | "PARTIALLY PASSED"
  | "BLOCKED"
  | "NOT AVAILABLE"
  | "NOT TESTED";

export interface WorkflowRecord {
  role: string;
  feature: string;
  route: string;
  workflowTested: string;
  status: WorkflowStatus;
  screenshot?: string;
  video?: string;
  notes?: string;
}

export interface PageObservation {
  route: string;
  actualUrl: string;
  title: string;
  headings: string[];
  navItems: string[];
  buttons: string[];
  hasEmptyState: boolean;
  hasErrorBanner: boolean;
  screenshot?: string;
}

export interface RoleExplorationReport {
  role: string;
  generatedAt: string;
  accountEmail?: string;
  accountName?: string;
  pages: PageObservation[];
  workflows: WorkflowRecord[];
  consoleErrors: string[];
  pageErrors: string[];
  failedRequests: { url: string; method: string; status?: number; failure?: string }[];
}

const CREDENTIALS_PATH = "C:\\Users\\ChuweyDev\\Desktop\\myDev\\pickleball-booking-app\\DEMO_CREDENTIALS.md";
export const DOCS_ROOT = path.resolve(process.cwd(), "docs/user-guide");

export function loadDemoCredentials(): Record<RoleKey, DemoAccount> {
  if (!fs.existsSync(CREDENTIALS_PATH)) {
    throw new Error(`DEMO_CREDENTIALS.md not found at ${CREDENTIALS_PATH}`);
  }
  const content = fs.readFileSync(CREDENTIALS_PATH, "utf-8");
  const lines = content.split(/\r?\n/);
  const result: Partial<Record<RoleKey, DemoAccount>> = {};

  for (const line of lines) {
    if (!line.startsWith("|")) continue;
    const cols = line
      .split("|")
      .slice(1, -1)
      .map((c) => c.trim());
    if (cols.length < 5) continue;
    if (cols[0].startsWith("Role") || cols[0].startsWith(":---")) continue;

    const clean = (s: string) => s.replace(/`/g, "").replace(/\*\*/g, "").trim();
    const roleCol = clean(cols[0]).toLowerCase();
    let roleKey: RoleKey | null = null;
    if (roleCol.startsWith("admin")) roleKey = "admin";
    else if (roleCol.startsWith("owner")) roleKey = "owner";
    else if (roleCol.startsWith("staff")) roleKey = "staff";
    else if (roleCol.startsWith("organizer")) roleKey = "organizer";
    else if (roleCol.startsWith("player")) roleKey = "player";

    if (!roleKey) continue;
    result[roleKey] = {
      roleKey,
      roleLabel: clean(cols[0]),
      name: clean(cols[1]),
      email: clean(cols[2]),
      password: clean(cols[3]),
      scope: clean(cols[4]),
    };
  }

  for (const key of ["admin", "owner", "staff", "organizer", "player"] as RoleKey[]) {
    if (!result[key]) {
      throw new Error(`Missing demo credential for role: ${key}`);
    }
  }
  return result as Record<RoleKey, DemoAccount>;
}

export function attachMonitors(page: Page, report: RoleExplorationReport) {
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      const text = msg.text();
      if (!report.consoleErrors.includes(text)) {
        report.consoleErrors.push(text);
      }
    }
  });
  page.on("pageerror", (err) => {
    const text = err.message || String(err);
    if (!report.pageErrors.includes(text)) {
      report.pageErrors.push(text);
    }
  });
  page.on("response", (res) => {
    const status = res.status();
    const url = res.url();
    if (status >= 400 && !url.includes("/api/v1/me") && !url.includes("favicon")) {
      report.failedRequests.push({
        url,
        method: res.request().method(),
        status,
      });
    }
  });
  page.on("requestfailed", (req) => {
    const url = req.url();
    const failure = req.failure()?.errorText ?? "unknown";
    if (!failure.includes("ERR_ABORTED")) {
      report.failedRequests.push({
        url,
        method: req.request().method(),
        failure,
      });
    }
  });
}

export async function waitForSettle(page: Page, ms = 800) {
  await page.waitForLoadState("domcontentloaded").catch(() => {});
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(ms);
}

/**
 * Displays a clean, readable caption overlay at the bottom of the viewport for video recordings.
 * Automatically hidden before taking clean UI screenshots.
 */
export async function showCaption(page: Page, text: string) {
  await page
    .evaluate((captionText) => {
      let el = document.getElementById("__courtflex_doc_caption__");
      if (!el) {
        el = document.createElement("div");
        el.id = "__courtflex_doc_caption__";
        Object.assign(el.style, {
          position: "fixed",
          bottom: "24px",
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: "2147483647",
          background: "rgba(3, 18, 30, 0.92)",
          color: "#f8fafc",
          border: "1px solid rgba(190, 242, 100, 0.55)",
          borderRadius: "12px",
          padding: "12px 24px",
          fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
          fontSize: "20px",
          fontWeight: "600",
          letterSpacing: "0.01em",
          boxShadow: "0 10px 30px rgba(0,0,0,0.45)",
          maxWidth: "82vw",
          textAlign: "center",
          pointerEvents: "none",
        });
        document.body.appendChild(el);
      }
      el.textContent = captionText;
      el.style.display = "block";
    }, text)
    .catch(() => {});
}

export async function hideCaption(page: Page) {
  await page
    .evaluate(() => {
      const el = document.getElementById("__courtflex_doc_caption__");
      if (el) el.style.display = "none";
    })
    .catch(() => {});
}

export async function captureShot(
  page: Page,
  roleFolder: string,
  filename: string,
  opts?: { fullPage?: boolean; captionAfter?: string },
): Promise<string> {
  await hideCaption(page);
  await page.waitForTimeout(150);
  const outDir = path.join(DOCS_ROOT, "screenshots", roleFolder);
  fs.mkdirSync(outDir, { recursive: true });
  const filePath = path.join(outDir, filename);
  await page.screenshot({ path: filePath, fullPage: opts?.fullPage ?? false });
  if (opts?.captionAfter) {
    await showCaption(page, opts.captionAfter);
  }
  return `screenshots/${roleFolder}/${filename}`;
}

export async function observePage(
  page: Page,
  route: string,
  screenshotRel?: string,
): Promise<PageObservation> {
  const info = await page
    .evaluate(() => {
      const headings = Array.from(document.querySelectorAll("h1, h2, h3"))
        .map((el) => (el.textContent || "").trim())
        .filter(Boolean)
        .slice(0, 15);
      const navItems = Array.from(document.querySelectorAll("nav a, aside a, header a"))
        .map((el) => (el.textContent || "").trim())
        .filter(Boolean)
        .slice(0, 30);
      const buttons = Array.from(document.querySelectorAll("button"))
        .map((el) => (el.textContent || "").trim())
        .filter(Boolean)
        .slice(0, 25);
      const bodyText = (document.body.innerText || "").toLowerCase();
      return {
        title: document.title,
        headings,
        navItems: Array.from(new Set(navItems)),
        buttons: Array.from(new Set(buttons)),
        hasEmptyState:
          bodyText.includes("no bookings") ||
          bodyText.includes("nothing yet") ||
          bodyText.includes("no results") ||
          bodyText.includes("empty"),
        hasErrorBanner:
          bodyText.includes("something went wrong") ||
          bodyText.includes("failed to load") ||
          bodyText.includes("server error"),
      };
    })
    .catch(() => ({
      title: "",
      headings: [],
      navItems: [],
      buttons: [],
      hasEmptyState: false,
      hasErrorBanner: false,
    }));

  return {
    route,
    actualUrl: page.url(),
    ...info,
    screenshot: screenshotRel,
  };
}

export async function signInAs(
  page: Page,
  account: DemoAccount,
  opts?: { entryUrl?: string; caption?: string },
) {
  const entry = opts?.entryUrl ?? "/login";
  if (!page.url().includes("/login")) {
    await page.goto(entry, { waitUntil: "domcontentloaded" });
    await waitForSettle(page, 600);
  }
  if (opts?.caption) {
    await showCaption(page, opts.caption);
    await page.waitForTimeout(700);
  }
  const emailInput = page.getByLabel(/email/i).first();
  const passwordInput = page.locator('input[type="password"]').first();
  await emailInput.waitFor({ state: "visible", timeout: 15_000 });
  await emailInput.fill(account.email);
  await page.waitForTimeout(300);
  // Password input remains masked (type="password") so no password is ever visible
  await passwordInput.fill(account.password);
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL((url) => !url.pathname.endsWith("/login"), { timeout: 20_000 });
  await waitForSettle(page, 1200);
}

export async function saveRoleReport(roleFolder: string, report: RoleExplorationReport) {
  const outDir = path.join(DOCS_ROOT, "test-results");
  fs.mkdirSync(outDir, { recursive: true });
  const filePath = path.join(outDir, `${roleFolder}-report.json`);
  fs.writeFileSync(filePath, JSON.stringify(report, null, 2), "utf-8");
}

export async function saveRoleVideo(page: Page, roleFolder: string, videoName: string, testInfo?: TestInfo) {
  const video = page.video();
  if (!video) return undefined;
  const outDir = path.join(DOCS_ROOT, "videos", roleFolder);
  fs.mkdirSync(outDir, { recursive: true });
  const dest = path.join(outDir, `${videoName}.webm`);
  await page.close();
  await video.saveAs(dest);
  if (testInfo) {
    testInfo.annotations.push({ type: "video", description: dest });
  }
  return `videos/${roleFolder}/${videoName}.webm`;
}

export async function smoothScroll(page: Page, steps = 3, deltaY = 550) {
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, deltaY);
    await page.waitForTimeout(450);
  }
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await page.waitForTimeout(450);
}

export interface NarrationCue {
  startSec: number;
  caption: string;
  script: string;
}

/**
 * Tracks exact video timestamps for synchronized 20-30 male voiceover narration.
 * Each cue holds the screen long enough for the spoken line to finish cleanly without overlap.
 */
export class NarrationRecorder {
  private readonly startTimeMs: number;
  private readonly cues: NarrationCue[] = [];

  constructor() {
    this.startTimeMs = Date.now();
  }

  /** Estimates natural speech duration at ~2.4 words/sec plus breathing room. */
  private estimateMs(script: string): number {
    const words = script.trim().split(/\s+/).filter(Boolean).length;
    return Math.max(2400, Math.round((words / 2.35) * 1000) + 900);
  }

  async say(page: Page, caption: string, script: string, opts?: { waitAfter?: boolean; extraMs?: number }) {
    const startSec = Number(((Date.now() - this.startTimeMs) / 1000).toFixed(2));
    this.cues.push({ startSec, caption, script });
    // Subtitles are burned in post-production from exact edge-tts WordBoundary timestamps
    // so captions stay 100% millisecond-synced to the spoken voiceover.
    await hideCaption(page);
    if (opts?.waitAfter !== false) {
      await page.waitForTimeout(this.estimateMs(script) + (opts?.extraMs ?? 0));
    }
  }

  /** Wait remaining time for a cue started with waitAfter: false */
  async waitFor(page: Page, script: string, extraMs = 0) {
    await page.waitForTimeout(this.estimateMs(script) + extraMs);
  }

  save(roleFolder: string) {
    const outDir = path.join(DOCS_ROOT, "test-results");
    fs.mkdirSync(outDir, { recursive: true });
    const filePath = path.join(outDir, `${roleFolder}-narration.json`);
    fs.writeFileSync(
      filePath,
      JSON.stringify(
        {
          role: roleFolder,
          totalDurationSec: Number(((Date.now() - this.startTimeMs) / 1000).toFixed(2)),
          cues: this.cues,
        },
        null,
        2,
      ),
      "utf-8",
    );
  }
}

/**
 * Smoothly moves the cursor to an element, briefly highlights it with a lime ring
 * so viewers can see exactly where to click, and clicks it (pure SPA navigation, no full reload).
 */
export async function friendlyClick(page: Page, locator: import("@playwright/test").Locator) {
  await locator.waitFor({ state: "visible", timeout: 12_000 });
  await locator.scrollIntoViewIfNeeded().catch(() => {});
  const box = await locator.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 14 });
    await page
      .evaluate(
        ({ x, y, w, h }) => {
          const ring = document.createElement("div");
          Object.assign(ring.style, {
            position: "fixed",
            left: `${x - 4}px`,
            top: `${y - 4}px`,
            width: `${w + 8}px`,
            height: `${h + 8}px`,
            borderRadius: "10px",
            border: "3px solid #bef264",
            boxShadow: "0 0 18px rgba(190, 242, 100, 0.75)",
            pointerEvents: "none",
            zIndex: "2147483646",
            transition: "opacity 0.45s ease",
          });
          document.body.appendChild(ring);
          setTimeout(() => {
            ring.style.opacity = "0";
            setTimeout(() => ring.remove(), 450);
          }, 420);
        },
        { x: box.x, y: box.y, w: box.width, h: box.height },
      )
      .catch(() => {});
    await page.waitForTimeout(320);
  }
  await locator.click();
  await waitForSettle(page, 700);
}

/** Clicks a navigation link inside nav/aside/header by visible name — zero full page reload. */
export async function clickNavLink(page: Page, name: string | RegExp) {
  const exactLink = page.locator("nav a, aside a, header a").filter({ hasText: name }).first();
  if (await exactLink.isVisible().catch(() => false)) {
    await friendlyClick(page, exactLink);
    return true;
  }
  const roleLink = page.getByRole("link", { name }).first();
  if (await roleLink.isVisible().catch(() => false)) {
    await friendlyClick(page, roleLink);
    return true;
  }
  return false;
}
