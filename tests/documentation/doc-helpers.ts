import fs from "node:fs";
import path from "node:path";
import type { Locator, Page, TestInfo } from "@playwright/test";

export type RoleKey = "admin" | "owner" | "staff" | "organizer" | "player";
export type DocDeviceKey = "desktop" | "mobile" | "tablet" | "laptop";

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
  device: DocDeviceKey;
  generatedAt: string;
  accountEmail?: string;
  accountName?: string;
  pages: PageObservation[];
  workflows: WorkflowRecord[];
  consoleErrors: string[];
  pageErrors: string[];
  failedRequests: { url: string; method: string; status?: number; failure?: string }[];
}

export const CREDENTIALS_PATH =
  process.env.DEMO_CREDENTIALS_PATH ||
  "C:\\Users\\ec.40021031\\Documents\\edscodes\\myprojects\\pickleball-booking-app\\DEMO_CREDENTIALS.md";

export const DOCS_ROOT = path.resolve(process.cwd(), "docs/user-guide");

const rawDevice = (process.env.DOC_DEVICE || "desktop").toLowerCase();
export const DOC_DEVICE: DocDeviceKey =
  rawDevice === "mobile" || rawDevice === "tablet" || rawDevice === "laptop" ? rawDevice : "desktop";

export const DEVICE_RESULTS_DIR = path.join(DOCS_ROOT, "test-results", DOC_DEVICE);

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
    if (roleCol.includes("admin")) roleKey = "admin";
    else if (roleCol.includes("owner")) roleKey = "owner";
    else if (roleCol.includes("staff")) roleKey = "staff";
    else if (roleCol.includes("organizer") || roleCol.includes("club_manager")) roleKey = "organizer";
    else if (roleCol.includes("player")) roleKey = "player";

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
          fontSize: "16px",
          fontWeight: "600",
          letterSpacing: "0.01em",
          boxShadow: "0 10px 30px rgba(0,0,0,0.45)",
          maxWidth: "88vw",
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
  const relDir = DOC_DEVICE === "desktop" ? path.join("screenshots", roleFolder) : path.join("screenshots", DOC_DEVICE, roleFolder);
  const outDir = path.join(DOCS_ROOT, relDir);
  fs.mkdirSync(outDir, { recursive: true });
  const filePath = path.join(outDir, filename);
  await page.screenshot({ path: filePath, fullPage: opts?.fullPage ?? false });
  if (opts?.captionAfter) {
    await showCaption(page, opts.captionAfter);
  }
  return `${relDir.replace(/\\/g, "/")}/${filename}`;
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

/**
 * Captures a screenshot, observes the current screen, and logs a verified workflow entry
 * so the PDF user manual generator has live screenshots and observations for every device.
 */
export async function recordStep(
  page: Page,
  report: RoleExplorationReport,
  roleFolder: string,
  shotFilename: string,
  opts: {
    feature: string;
    workflowTested: string;
    route?: string;
    status?: WorkflowStatus;
    video?: string;
    notes?: string;
  },
) {
  const urlObj = new URL(page.url());
  const route = opts.route ?? (urlObj.pathname + urlObj.search);
  const shotRel = await captureShot(page, roleFolder, shotFilename);
  const obs = await observePage(page, route, shotRel);
  report.pages.push(obs);
  report.workflows.push({
    role: report.role,
    feature: opts.feature,
    route,
    workflowTested: opts.workflowTested,
    status: opts.status ?? (obs.hasErrorBanner ? "PARTIALLY PASSED" : "PASSED"),
    screenshot: shotRel,
    video: opts.video,
    notes: opts.notes,
  });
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

/**
 * Starts every role walkthrough on the CourtFlex Landing Page (/), then clicks
 * Sign in (or Join CourtFlex -> Sign in for players on compact viewports) to
 * reach the unified /login screen via real UI clicks.
 */
export async function navigateLandingToLogin(
  page: Page,
  opts?: { preferJoinOnCompact?: boolean },
) {
  const tryClickVisible = async (loc: Locator) => {
    try {
      if (!(await loc.isVisible().catch(() => false))) return false;
      const box = await loc.boundingBox().catch(() => null);
      if (!box || box.width < 2 || box.height < 2) return false;
      const vp = page.viewportSize();
      if (vp && (box.x + box.width < 0 || box.x > vp.width || box.y + box.height < 0 || box.y > vp.height + 200)) {
        return false;
      }
      await friendlyClick(page, loc);
      return true;
    } catch {
      return false;
    }
  };

  // 1. Try directly visible "Sign in" link in header (Desktop/Laptop)
  const signInHeader = page.locator("header a").filter({ hasText: /^Sign in$/i }).first();
  if (await tryClickVisible(signInHeader)) {
    await page.waitForURL((u) => u.pathname.includes("/login"), { timeout: 10_000 }).catch(() => {});
    await waitForSettle(page, 600);
    return;
  }

  // 2. For Player on compact screens, click "Join CourtFlex" then "Sign in to your account"
  if (opts?.preferJoinOnCompact) {
    const joinBtn = page.locator("header a").filter({ hasText: /Join/i }).first();
    if (await tryClickVisible(joinBtn)) {
      await waitForSettle(page, 800);
      const signInFromJoin = page.getByRole("link", { name: /Sign in/i }).first();
      if (await tryClickVisible(signInFromJoin)) {
        await page.waitForURL((u) => u.pathname.includes("/login"), { timeout: 10_000 }).catch(() => {});
        await waitForSettle(page, 600);
        return;
      }
    }
  }

  // 3. Open mobile/tablet "Open menu" drawer and click "Sign in"
  const openMenu = page.locator('header button[aria-label*="Open menu" i], header button[aria-label*="menu" i]').first();
  if (await tryClickVisible(openMenu)) {
    await page.waitForTimeout(350);
    const drawerSignIn = page.getByRole("link", { name: /^Sign in$/i }).first();
    if (await tryClickVisible(drawerSignIn)) {
      await page.waitForURL((u) => u.pathname.includes("/login"), { timeout: 10_000 }).catch(() => {});
      await waitForSettle(page, 600);
      return;
    }
  }

  // 4. Fallback: click "Join CourtFlex" -> "Sign in" or navigate to /login
  const joinFallback = page.getByRole("link", { name: /Join CourtFlex|Join/i }).first();
  if (await tryClickVisible(joinFallback)) {
    await waitForSettle(page, 700);
    const signInLink = page.getByRole("link", { name: /Sign in/i }).first();
    if (await tryClickVisible(signInLink)) {
      await waitForSettle(page, 600);
      return;
    }
  }

  await page.goto("/login", { waitUntil: "domcontentloaded" });
  await waitForSettle(page, 600);
}

export async function saveRoleReport(roleFolder: string, report: RoleExplorationReport) {
  fs.mkdirSync(DEVICE_RESULTS_DIR, { recursive: true });
  const filePath = path.join(DEVICE_RESULTS_DIR, `${roleFolder}-report.json`);
  fs.writeFileSync(filePath, JSON.stringify(report, null, 2), "utf-8");
}

export async function saveRoleVideo(page: Page, roleFolder: string, videoName: string, testInfo?: TestInfo) {
  const video = page.video();
  if (!video) return undefined;
  const outDir = path.join(DEVICE_RESULTS_DIR, "raw-videos", roleFolder);
  fs.mkdirSync(outDir, { recursive: true });
  const dest = path.join(outDir, `${videoName}.webm`);
  await page.close();
  await video.saveAs(dest);
  if (testInfo) {
    testInfo.annotations.push({ type: "video", description: dest });
  }
  return `videos/${DOC_DEVICE}/${videoName}.mp4`;
}

export async function smoothScroll(page: Page, steps = 3, deltaY = 450) {
  for (let i = 0; i < steps; i++) {
    await page.evaluate((dy) => window.scrollBy({ top: dy, behavior: "smooth" }), deltaY);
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

export class NarrationRecorder {
  private readonly startTimeMs: number;
  private readonly cues: NarrationCue[] = [];

  constructor() {
    this.startTimeMs = Date.now();
  }

  private estimateMs(script: string): number {
    const words = script.trim().split(/\s+/).filter(Boolean).length;
    return Math.max(2400, Math.round((words / 2.35) * 1000) + 900);
  }

  async say(page: Page, caption: string, script: string, opts?: { waitAfter?: boolean; extraMs?: number }) {
    const startSec = Number(((Date.now() - this.startTimeMs) / 1000).toFixed(2));
    this.cues.push({ startSec, caption, script });
    await hideCaption(page);
    if (opts?.waitAfter !== false) {
      await page.waitForTimeout(this.estimateMs(script) + (opts?.extraMs ?? 0));
    }
  }

  async waitFor(page: Page, script: string, extraMs = 0) {
    await page.waitForTimeout(this.estimateMs(script) + extraMs);
  }

  save(roleFolder: string) {
    fs.mkdirSync(DEVICE_RESULTS_DIR, { recursive: true });
    const filePath = path.join(DEVICE_RESULTS_DIR, `${roleFolder}-narration.json`);
    fs.writeFileSync(
      filePath,
      JSON.stringify(
        {
          role: roleFolder,
          device: DOC_DEVICE,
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

export async function friendlyClick(page: Page, locator: Locator) {
  await locator.waitFor({ state: "visible", timeout: 12_000 });
  await locator.scrollIntoViewIfNeeded().catch(() => {});
  const box = await locator.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 10 }).catch(() => {});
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
    await page.waitForTimeout(300);
  }
  await locator.click({ timeout: 8000 });
  await waitForSettle(page, 700);
}

/**
 * Clicks a navigation link across desktop sidebars, tablet/mobile bottom docks,
 * "More" overflow sheets, or header menus. Falls back to SPA/URL navigation if
 * a secondary link is not exposed directly in a compact viewport's bottom bar.
 */
export async function clickNavLink(page: Page, name: string | RegExp, fallbackRoute?: string) {
  const tryClick = async (loc: Locator) => {
    try {
      if (!(await loc.isVisible().catch(() => false))) return false;
      const box = await loc.boundingBox().catch(() => null);
      if (!box || box.width < 2 || box.height < 2) return false;
      const vp = page.viewportSize();
      if (vp && (box.x + box.width < 0 || box.x > vp.width || box.y + box.height < 0 || box.y > vp.height + 200)) {
        return false;
      }
      await friendlyClick(page, loc);
      return true;
    } catch {
      return false;
    }
  };

  // 1. Directly visible & clickable in nav / aside / header
  const exactLink = page.locator("nav a, aside a, header a").filter({ hasText: name }).first();
  if (await tryClick(exactLink)) return true;

  // 2. Directly visible by accessible name (e.g., aria-label="Me" or Profile)
  const roleLink = page.getByRole("link", { name }).first();
  if (await tryClick(roleLink)) return true;

  // 3. Open mobile/tablet "More" sheet or "Open menu" hamburger drawer if present
  const moreBtn = page
    .locator(
      'nav button:has-text("More"), header button[aria-label*="menu" i], button[aria-label*="Open menu" i], button[aria-label*="navigation" i]',
    )
    .first();
  if (await tryClick(moreBtn)) {
    await page.waitForTimeout(350);
    const sheetLink = page.getByRole("link", { name }).first();
    if (await tryClick(sheetLink)) return true;
    await page.keyboard.press("Escape").catch(() => {});
    await page.waitForTimeout(250);
  }

  // 4. Fallback route navigation (keeps walkthrough complete on compact screens)
  if (fallbackRoute) {
    await page.goto(fallbackRoute, { waitUntil: "domcontentloaded" });
    await waitForSettle(page, 700);
    return true;
  }

  return false;
}
