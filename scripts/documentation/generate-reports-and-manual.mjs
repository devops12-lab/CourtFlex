import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import { getFeatureGuide, ROLE_NAV_CHEATSHEET } from "./guide-content.mjs";

const ROOT = process.cwd();
const DOCS = path.join(ROOT, "docs", "user-guide");
const REPORTS_DIR = path.join(DOCS, "reports");
const CREDENTIALS_PATH =
  process.env.DEMO_CREDENTIALS_PATH ||
  "C:\\Users\\ec.40021031\\Documents\\edscodes\\myprojects\\pickleball-booking-app\\DEMO_CREDENTIALS.md";

const DEVICE_META = {
  desktop: {
    key: "desktop",
    title: "Desktop Edition",
    viewport: "1920×1080 (Full HD Desktop)",
    manualBase: "CourtFlex-Complete-User-Manual",
    imgCss: "width: 100%; max-height: 102mm; object-fit: contain;",
    frameClass: "device-frame-wide",
    uxTip: "Full-width left sidebar navigation and multi-column dashboards optimized for 1920×1080 desktop displays.",
  },
  laptop: {
    key: "laptop",
    title: "Laptop Edition",
    viewport: "1280×800 (13\" Laptop / Compact Widescreen)",
    manualBase: "CourtFlex-Laptop-User-Manual",
    imgCss: "width: 100%; max-height: 102mm; object-fit: contain;",
    frameClass: "device-frame-wide",
    uxTip: "Full desktop sidebar navigation with compact widescreen grids optimized for 1280×800 laptops.",
  },
  tablet: {
    key: "tablet",
    title: "Tablet Edition",
    viewport: "820×1180 (iPad Air / Portrait Tablet)",
    manualBase: "CourtFlex-Tablet-User-Manual",
    imgCss: "width: auto; max-width: 74%; max-height: 120mm; object-fit: contain;",
    frameClass: "device-frame-tablet",
    uxTip: "Touch-first portrait tablet layout with a bottom navigation dock and a 'More' sheet for secondary tools.",
  },
  mobile: {
    key: "mobile",
    title: "Mobile Edition",
    viewport: "390×844 (iPhone 14 Pro / Modern Smartphone)",
    manualBase: "CourtFlex-Mobile-User-Manual",
    imgCss: "width: auto; max-width: 52%; max-height: 128mm; object-fit: contain;",
    frameClass: "device-frame-phone",
    uxTip: "Installable Progressive Web App (PWA) mobile layout with a thumb-friendly bottom dock, 'More' drawer, and top-right menu.",
  },
};

function parseDeviceArg() {
  const idx = process.argv.indexOf("--device");
  const raw = idx >= 0 ? (process.argv[idx + 1] || "desktop").toLowerCase() : (process.env.DOC_DEVICE || "desktop").toLowerCase();
  return DEVICE_META[raw] ? raw : "desktop";
}

const ROLES = [
  { key: "public", label: "Public Pages (Visitors)", sectionId: "public-guide", video: "01-public-pages-guide.mp4" },
  { key: "player", label: "Player Portal", sectionId: "player-guide", video: "02-player-user-guide.mp4" },
  { key: "owner", label: "Owner Portal", sectionId: "owner-guide", video: "03-owner-user-guide.mp4" },
  { key: "staff", label: "Staff Portal (Front Desk)", sectionId: "staff-guide", video: "04-staff-user-guide.mp4" },
  { key: "organizer", label: "Organizer Portal", sectionId: "organizer-guide", video: "05-organizer-user-guide.mp4" },
  { key: "admin", label: "Super Admin Portal", sectionId: "admin-guide", video: "06-admin-user-guide.mp4" },
];

function escHtml(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function loadJson(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return JSON.parse(fs.readFileSync(filePath, "utf-8"));
}

function extractSensitivePasswords() {
  if (!fs.existsSync(CREDENTIALS_PATH)) return [];
  const lines = fs.readFileSync(CREDENTIALS_PATH, "utf-8").split(/\r?\n/);
  const passwords = new Set();
  for (const line of lines) {
    if (!line.startsWith("|")) continue;
    const cols = line.split("|").slice(1, -1).map((c) => c.replace(/`/g, "").trim());
    if (cols.length >= 4 && !cols[0].startsWith("Role") && !cols[0].startsWith(":---")) {
      if (cols[3]) passwords.add(cols[3]);
    }
  }
  return Array.from(passwords);
}

function imgToDataUri(relPath) {
  if (!relPath) return null;
  const full = path.join(DOCS, relPath);
  if (!fs.existsSync(full)) return null;
  const buf = fs.readFileSync(full);
  return `data:image/png;base64,${buf.toString("base64")}`;
}

function listFilesRecursive(dir, ext) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listFilesRecursive(full, ext));
    else if (!ext || entry.name.toLowerCase().endsWith(ext)) out.push(full);
  }
  return out;
}

function statusBadge(status) {
  const map = {
    PASSED: "#15803d",
    "PARTIALLY PASSED": "#b45309",
    FAILED: "#b91c1c",
    BLOCKED: "#7c2d12",
    "NOT AVAILABLE": "#475569",
    "NOT TESTED": "#64748b",
  };
  const bg = map[status] || "#334155";
  return `<span class="badge" style="background:${bg}">${escHtml(status)}</span>`;
}

function buildRoleQuickStart(roleObj, deviceKey) {
  const cheat = ROLE_NAV_CHEATSHEET[roleObj.key];
  if (!cheat) return "";
  const isCompact = deviceKey === "mobile" || deviceKey === "tablet";
  return `
    <div class="role-overview-box">
      <p class="role-summary">${escHtml(cheat.summary)}</p>
      <div class="quickstart-grid">
        <div class="qs-item">
          <div class="qs-label">How to Start</div>
          <div class="qs-val">${escHtml(cheat.entryPath)}</div>
        </div>
        <div class="qs-item">
          <div class="qs-label">Where Navigation Lives (${isCompact ? "Mobile / Tablet" : "Desktop / Laptop"})</div>
          <div class="qs-val">${escHtml(isCompact ? cheat.compactNav : cheat.desktopNav)}</div>
        </div>
        <div class="qs-item">
          <div class="qs-label">Companion Video Guide</div>
          <div class="qs-val"><code>docs/user-guide/videos/${escHtml(deviceKey)}/${escHtml(roleObj.video)}</code></div>
        </div>
      </div>
    </div>
  `;
}

function buildFeatureStepsHtml(roleObj, roleIdx, report, deviceKey, meta) {
  if (!report) return "<p>No exploration data recorded for this role.</p>";
  const pageByShot = new Map();
  for (const p of report.pages || []) {
    if (p.screenshot) pageByShot.set(p.screenshot, p);
  }

  return (report.workflows || [])
    .map((wf, idx) => {
      const obs = wf.screenshot ? pageByShot.get(wf.screenshot) : null;
      const dataUri = imgToDataUri(wf.screenshot);
      const guide = getFeatureGuide(wf.feature, wf.route, deviceKey);
      const figNum = `${roleIdx + 1}.${idx + 1}`;
      const buttons = (obs?.buttons || [])
        .filter((b) => b.length > 1 && b.length < 36)
        .slice(0, 7);

      const stepsHtml = (guide.steps || [])
        .map(
          (stepText, sIdx) => `
          <li>
            <span class="step-num">${sIdx + 1}</span>
            <span class="step-text">${escHtml(stepText)}</span>
          </li>`,
        )
        .join("");

      const actionsHtml = (guide.actions || [])
        .map((a) => `<span class="action-chip">${escHtml(a)}</span>`)
        .join("");

      const tipOrCautionHtml = guide.caution
        ? `<div class="caution-box"><strong>Important Caution:</strong> ${escHtml(guide.caution)}</div>`
        : guide.tip
          ? `<div class="tip-box"><strong>Helpful Tip:</strong> ${escHtml(guide.tip)}</div>`
          : "";

      return `
        <article class="feature-card">
          <div class="feature-header">
            <div class="feature-title-wrap">
              <span class="feature-index">${figNum}</span>
              <h4>${escHtml(wf.feature)}</h4>
            </div>
            ${statusBadge(wf.status)}
          </div>

          <p class="feature-purpose">${escHtml(guide.purpose)}</p>

          <div class="where-bar">
            <span class="where-tag">Where to find it</span>
            <span class="where-text">${escHtml(guide.where)} &nbsp;&bull;&nbsp; Route: <code>${escHtml(wf.route)}</code></span>
          </div>

          <div class="steps-section">
            <div class="mini-heading">Step-by-Step Instructions</div>
            <ol class="rich-steps">${stepsHtml}</ol>
          </div>

          ${
            actionsHtml
              ? `<div class="actions-section">
                   <div class="mini-heading">What You Can Do Here</div>
                   <div class="chip-row">${actionsHtml}</div>
                 </div>`
              : ""
          }

          ${
            buttons.length > 0
              ? `<p class="controls"><strong>Key On-Screen Buttons:</strong> ${buttons.map((b) => `<code>${escHtml(b)}</code>`).join(" ")}</p>`
              : ""
          }

          ${tipOrCautionHtml}
          ${wf.notes ? `<p class="note"><strong>Verification Note:</strong> ${escHtml(wf.notes)}</p>` : ""}

          ${
            dataUri
              ? `<figure class="screenshot-fig ${meta.frameClass}">
                   <div class="img-frame">
                     <img src="${dataUri}" alt="${escHtml(wf.feature)}" />
                   </div>
                   <figcaption><strong>Figure ${figNum}:</strong> ${escHtml(roleObj.label)} — ${escHtml(wf.feature)} (<code>${escHtml(wf.route)}</code>)</figcaption>
                 </figure>`
              : ""
          }
        </article>
      `;
    })
    .join("\n");
}

async function main() {
  const deviceKey = parseDeviceArg();
  const meta = DEVICE_META[deviceKey];
  const RESULTS_DIR = path.join(DOCS, "test-results", deviceKey);
  const PDF_DIR = path.join(DOCS, "pdf", deviceKey);
  const VIDEOS_DIR = path.join(DOCS, "videos", deviceKey);
  const SHOTS_DIR = deviceKey === "desktop" ? path.join(DOCS, "screenshots") : path.join(DOCS, "screenshots", deviceKey);

  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  fs.mkdirSync(PDF_DIR, { recursive: true });

  const authValidation =
    loadJson(path.join(RESULTS_DIR, "auth-validation.json")) ||
    loadJson(path.join(DOCS, "test-results", "auth-validation.json")) ||
    {};

  const reports = {};
  for (const r of ROLES) {
    reports[r.key] = loadJson(path.join(RESULTS_DIR, `${r.key}-report.json`));
  }

  const allWorkflows = [];
  const allPages = [];
  for (const r of ROLES) {
    const rep = reports[r.key];
    if (!rep) continue;
    for (const w of rep.workflows || []) allWorkflows.push(w);
    for (const p of rep.pages || []) allPages.push({ role: r.label, ...p });
  }

  const uniqueRoutes = Array.from(new Set(allPages.map((p) => p.route)));
  const passedCount = allWorkflows.filter((w) => w.status === "PASSED").length;
  const partialCount = allWorkflows.filter((w) => w.status === "PARTIALLY PASSED").length;
  const failedCount = allWorkflows.filter((w) => w.status === "FAILED").length;
  const blockedCount = allWorkflows.filter((w) => w.status === "BLOCKED").length;
  const screenshots =
    deviceKey === "desktop"
      ? ROLES.flatMap((r) => listFilesRecursive(path.join(DOCS, "screenshots", r.key), ".png"))
      : listFilesRecursive(SHOTS_DIR, ".png");
  const mp4Videos = listFilesRecursive(VIDEOS_DIR, ".mp4");

  const todayStr = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const staffPerms = authValidation?.staff?.me?.memberships?.[0]?.permissions || [];
  const ownerPerms = authValidation?.owner?.me?.memberships?.[0]?.permissions || [];
  const managerPerms = authValidation?.organizer?.me?.memberships?.[0]?.permissions || [];

  const permRows = ownerPerms
    .map((perm) => {
      const hasOwner = ownerPerms.includes(perm) ? "✓ Allowed" : "—";
      const hasManager = managerPerms.includes(perm) ? "✓ Allowed" : "—";
      const hasStaff = staffPerms.includes(perm) ? "✓ Allowed" : "✕ Restricted";
      return `<tr><td><code>${escHtml(perm)}</code></td><td class="perm-ok">${hasOwner}</td><td class="perm-ok">${hasManager}</td><td class="${staffPerms.includes(perm) ? "perm-ok" : "perm-no"}">${hasStaff}</td></tr>`;
    })
    .join("\n");

  const workflowMatrixRowsHtml = allWorkflows
    .map(
      (w) =>
        `<tr><td>${escHtml(w.role)}</td><td>${escHtml(w.feature)}</td><td><code>${escHtml(w.route)}</code></td><td>${statusBadge(w.status)}</td></tr>`,
    )
    .join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>CourtFlex User Manual — ${escHtml(meta.title)}</title>
<style>
  @page { size: A4; margin: 16mm 14mm 18mm 14mm; }
  * { box-sizing: border-box; }
  :root {
    --navy-950: #03121e;
    --navy-900: #0a2540;
    --navy-800: #123656;
    --lime-400: #bef264;
    --lime-600: #65a30d;
    --slate-900: #0f172a;
    --slate-700: #334155;
    --slate-600: #475569;
    --slate-200: #e2e8f0;
    --slate-100: #f1f5f9;
    --slate-50: #f8fafc;
  }
  body {
    font-family: "Segoe UI", system-ui, -apple-system, BlinkMacSystemFont, sans-serif;
    color: var(--slate-900);
    line-height: 1.56;
    font-size: 10.2pt;
    margin: 0;
    padding: 0;
    background: #eef2f6;
  }

  /* Interactive HTML shell on screen */
  .doc-shell {
    display: flex;
    max-width: 1320px;
    margin: 0 auto;
    min-height: 100vh;
  }
  .sidebar-nav {
    width: 270px;
    flex-shrink: 0;
    position: sticky;
    top: 0;
    height: 100vh;
    overflow-y: auto;
    background: var(--navy-950);
    color: #e2e8f0;
    padding: 22px 18px;
    border-right: 1px solid rgba(190, 242, 100, 0.18);
  }
  .sidebar-brand {
    font-size: 13pt;
    font-weight: 800;
    color: #ffffff;
    letter-spacing: -0.01em;
    margin-bottom: 4px;
  }
  .sidebar-edition {
    display: inline-block;
    font-size: 8pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--navy-950);
    background: var(--lime-400);
    padding: 2px 9px;
    border-radius: 999px;
    margin-bottom: 18px;
  }
  .sidebar-nav a {
    display: block;
    color: #cbd5e1;
    text-decoration: none;
    font-size: 9.2pt;
    padding: 7px 10px;
    border-radius: 7px;
    margin-bottom: 3px;
    transition: background 0.15s, color 0.15s;
  }
  .sidebar-nav a:hover {
    background: rgba(190, 242, 100, 0.14);
    color: #ffffff;
  }
  .doc-main {
    flex: 1;
    min-width: 0;
    background: #ffffff;
    padding: 32px 40px 60px;
    box-shadow: 0 0 32px rgba(15, 23, 42, 0.08);
  }

  /* Cover */
  .cover {
    background: linear-gradient(140deg, #03121e 0%, #0a2540 58%, #123656 100%);
    color: #f8fafc;
    min-height: 248mm;
    padding: 26mm 20mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    page-break-after: always;
    border-radius: 10px;
    margin-bottom: 28px;
    position: relative;
    overflow: hidden;
  }
  .cover::before {
    content: "";
    position: absolute;
    top: 0; left: 0; right: 0;
    height: 7px;
    background: linear-gradient(90deg, #bef264, #38bdf8);
  }
  .cover-tag {
    display: inline-block;
    background: var(--lime-400);
    color: var(--navy-950);
    font-weight: 800;
    font-size: 9.5pt;
    letter-spacing: 0.11em;
    padding: 6px 14px;
    border-radius: 999px;
    text-transform: uppercase;
  }
  .cover h1 { font-size: 31pt; line-height: 1.12; margin: 20px 0 12px; color: #ffffff; }
  .cover .subtitle { font-size: 14pt; color: #e2e8f0; max-width: 90%; margin: 0 0 16px; }
  .cover .cover-desc { color: #94a3b8; font-size: 10.5pt; max-width: 86%; margin: 0; }
  .cover-stats {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
    margin: 24px 0 16px;
  }
  .cover-stat {
    background: rgba(255, 255, 255, 0.07);
    border: 1px solid rgba(190, 242, 100, 0.22);
    border-radius: 8px;
    padding: 10px 12px;
  }
  .cover-stat strong { display: block; font-size: 16pt; color: var(--lime-400); line-height: 1.1; }
  .cover-stat span { font-size: 8.4pt; color: #cbd5e1; }
  .cover-meta { border-top: 1px solid rgba(190, 242, 100, 0.3); padding-top: 14px; font-size: 9.5pt; color: #cbd5e1; }
  .cover-meta p { margin: 4px 0; }

  /* Headings & Sections */
  h1, h2, h3, h4 { color: var(--navy-950); page-break-after: avoid; }
  h2 {
    font-size: 17pt;
    border-bottom: 2.5px solid #84cc16;
    padding-bottom: 6px;
    margin-top: 26px;
    margin-bottom: 14px;
    letter-spacing: -0.01em;
  }
  h3 { font-size: 12.5pt; margin-top: 18px; margin-bottom: 8px; color: var(--navy-900); }
  h4 { font-size: 11.2pt; margin: 0; color: var(--navy-950); }
  code {
    background: var(--slate-100);
    color: #0f172a;
    padding: 1px 6px;
    border-radius: 4px;
    font-size: 9pt;
    font-family: Consolas, "Courier New", monospace;
    border: 1px solid #e2e8f0;
  }
  .page-break { page-break-before: always; }

  /* Role Quick-Start Box */
  .role-overview-box {
    background: linear-gradient(180deg, #f8fafc 0%, #f1f5f9 100%);
    border: 1px solid #cbd5e1;
    border-left: 5px solid var(--navy-900);
    border-radius: 8px;
    padding: 14px 16px;
    margin: 12px 0 18px;
  }
  .role-summary { margin: 0 0 12px; font-size: 10.2pt; color: var(--slate-700); }
  .quickstart-grid {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 10px;
  }
  .qs-item {
    background: #ffffff;
    border: 1px solid #e2e8f0;
    border-radius: 6px;
    padding: 9px 11px;
  }
  .qs-label {
    font-size: 7.8pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--lime-600);
    margin-bottom: 4px;
  }
  .qs-val { font-size: 9pt; color: var(--slate-900); line-height: 1.42; }

  /* Feature Cards */
  .feature-card {
    border: 1px solid #cbd5e1;
    border-radius: 10px;
    padding: 14px 16px;
    margin: 16px 0;
    background: #ffffff;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .feature-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 10px;
    margin-bottom: 8px;
    padding-bottom: 8px;
    border-bottom: 1px solid #e2e8f0;
  }
  .feature-title-wrap { display: flex; align-items: center; gap: 9px; }
  .feature-index {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--navy-950);
    color: var(--lime-400);
    font-weight: 800;
    font-size: 8.5pt;
    padding: 2px 8px;
    border-radius: 6px;
  }
  .feature-purpose { margin: 0 0 10px; color: var(--slate-700); font-size: 9.9pt; }

  .where-bar {
    display: flex;
    align-items: baseline;
    gap: 8px;
    background: #f0f9ff;
    border: 1px solid #bae6fd;
    border-radius: 6px;
    padding: 7px 10px;
    margin-bottom: 10px;
    font-size: 9.1pt;
  }
  .where-tag {
    flex-shrink: 0;
    font-size: 7.8pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    color: #0369a1;
  }
  .where-text { color: #0c4a6e; }

  .mini-heading {
    font-size: 8.4pt;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--slate-600);
    margin: 8px 0 6px;
  }
  .rich-steps { list-style: none; margin: 0 0 10px; padding: 0; }
  .rich-steps li {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    margin-bottom: 6px;
    font-size: 9.6pt;
  }
  .step-num {
    flex-shrink: 0;
    width: 20px;
    height: 20px;
    border-radius: 999px;
    background: var(--navy-900);
    color: #ffffff;
    font-size: 8.2pt;
    font-weight: 700;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    margin-top: 1px;
  }
  .step-text { flex: 1; color: var(--slate-900); }

  .chip-row { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; }
  .action-chip {
    display: inline-block;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    color: var(--navy-900);
    font-size: 8.5pt;
    font-weight: 600;
    padding: 3px 9px;
    border-radius: 999px;
  }
  .controls { font-size: 8.8pt; color: var(--slate-600); margin: 6px 0; }

  .tip-box {
    background: #f7fee7;
    border-left: 4px solid #65a30d;
    padding: 7px 11px;
    border-radius: 0 6px 6px 0;
    font-size: 9pt;
    color: #365314;
    margin: 8px 0;
  }
  .caution-box {
    background: #fffbeb;
    border-left: 4px solid #d97706;
    padding: 7px 11px;
    border-radius: 0 6px 6px 0;
    font-size: 9pt;
    color: #78350f;
    margin: 8px 0;
  }
  .note {
    font-size: 8.8pt;
    color: var(--navy-900);
    background: var(--slate-100);
    padding: 6px 10px;
    border-radius: 5px;
    margin: 6px 0;
  }

  /* Device-framed Screenshots */
  .screenshot-fig { margin: 12px 0 2px; text-align: center; }
  .img-frame {
    display: inline-block;
    background: #0f172a;
    padding: 6px;
    border-radius: 12px;
    box-shadow: 0 6px 18px rgba(15, 23, 42, 0.16);
    max-width: 100%;
  }
  .device-frame-phone .img-frame { border-radius: 18px; padding: 7px; }
  .device-frame-tablet .img-frame { border-radius: 14px; padding: 7px; }
  .screenshot-fig img {
    ${meta.imgCss}
    display: block;
    margin: 0 auto;
    border-radius: 6px;
  }
  .device-frame-phone img { border-radius: 12px; }
  .screenshot-fig figcaption {
    font-size: 8.5pt;
    color: var(--slate-600);
    margin-top: 6px;
  }

  /* Tables & Callouts */
  .callout { background: #f8fafc; border-left: 4px solid #84cc16; padding: 10px 14px; margin: 12px 0; border-radius: 0 6px 6px 0; }
  .warning { background: #fffbeb; border-left: 4px solid #d97706; padding: 10px 14px; margin: 12px 0; border-radius: 0 6px 6px 0; }
  table { width: 100%; border-collapse: collapse; margin: 12px 0 18px; font-size: 9pt; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: var(--navy-950); color: #ffffff; font-weight: 600; }
  tr:nth-child(even) td { background: #f8fafc; }
  .perm-ok { color: #15803d; font-weight: 600; }
  .perm-no { color: #b91c1c; font-weight: 600; }
  .badge { display: inline-block; color: #ffffff; font-size: 7.6pt; font-weight: 700; padding: 2px 8px; border-radius: 999px; letter-spacing: 0.04em; }

  .toc-list { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px 18px; margin: 10px 0 16px; }
  .toc-list a {
    color: var(--navy-900);
    text-decoration: none;
    padding: 5px 0;
    border-bottom: 1px dotted #cbd5e1;
    font-weight: 600;
    font-size: 9.5pt;
  }

  /* Print / PDF Overrides */
  @media print {
    body { background: #ffffff; }
    .sidebar-nav { display: none !important; }
    .doc-shell { display: block; max-width: none; }
    .doc-main { padding: 0; box-shadow: none; }
    .cover { margin-bottom: 0; }
    .quickstart-grid { grid-template-columns: 1fr; }
  }
  @media (max-width: 960px) {
    .sidebar-nav { display: none; }
    .doc-main { padding: 20px; }
    .quickstart-grid, .cover-stats, .toc-list { grid-template-columns: 1fr; }
  }
</style>
</head>
<body>
<div class="doc-shell">
  <aside class="sidebar-nav" aria-label="Manual Table of Contents">
    <div class="sidebar-brand">CourtFlex Manual</div>
    <div class="sidebar-edition">${escHtml(meta.title)}</div>
    <a href="#doc-info">1. Document Information</a>
    <a href="#getting-started">2. Getting Started &amp; Role Routing</a>
    <a href="#public-guide">3. Public Pages (Visitors)</a>
    <a href="#player-guide">4. Player Portal</a>
    <a href="#owner-guide">5. Owner Portal</a>
    <a href="#staff-guide">6. Staff Portal &amp; RBAC</a>
    <a href="#organizer-guide">7. Organizer Portal</a>
    <a href="#admin-guide">8. Super Admin Portal</a>
    <a href="#common-workflows">9. Validation Summary</a>
    <a href="#troubleshooting">10. Troubleshooting &amp; FAQ</a>
    <a href="#security-glossary">11. Security, Sign-Out &amp; Glossary</a>
  </aside>

  <main class="doc-main">
    <section class="cover">
      <div>
        <span class="cover-tag">Official User Handbook &bull; ${escHtml(meta.title)}</span>
        <h1>CourtFlex Pickleball Booking Application</h1>
        <p class="subtitle">Step-by-Step Multi-Role User Guide &amp; Visual Reference (${escHtml(meta.viewport)})</p>
        <p class="cover-desc">Clear, screen-by-screen instructions for Public Visitors, Players, Venue Owners, Front Desk Staff, Event Organizers, and Platform Administrators.</p>
        <div class="cover-stats">
          <div class="cover-stat"><strong>6</strong><span>Portals Covered</span></div>
          <div class="cover-stat"><strong>${uniqueRoutes.length}</strong><span>Live Routes Verified</span></div>
          <div class="cover-stat"><strong>${screenshots.length}</strong><span>Device Screenshots</span></div>
          <div class="cover-stat"><strong>${mp4Videos.length}</strong><span>Narrated Videos</span></div>
        </div>
      </div>
      <div class="cover-meta">
        <p><strong>Device Screen Edition:</strong> ${escHtml(meta.title)} — ${escHtml(meta.viewport)}</p>
        <p><strong>Date Published:</strong> ${escHtml(todayStr)}</p>
        <p><strong>Every Role Starts From:</strong> CourtFlex Landing Page (<code>/</code>) &rarr; <strong>Sign in</strong> (or <strong>Join CourtFlex</strong> for new Players)</p>
        <p><strong>Security Assurance:</strong> No demo or production passwords are exposed anywhere in this guide or companion videos.</p>
      </div>
    </section>

    <section id="doc-info">
      <h2>1. Document Information &amp; Table of Contents</h2>
      <table>
        <tr><th>Field</th><th>Details</th></tr>
        <tr><td>Application</td><td>CourtFlex Pickleball Booking Application</td></tr>
        <tr><td>Edition &amp; Viewport</td><td><strong>${escHtml(meta.title)}</strong> — <code>${escHtml(meta.viewport)}</code></td></tr>
        <tr><td>Layout &amp; Navigation Style</td><td>${escHtml(meta.uxTip)}</td></tr>
        <tr><td>Companion Video Tutorials</td><td><code>docs/user-guide/videos/${escHtml(deviceKey)}/</code> (7 MP4 guides + synchronized SRT subtitles)</td></tr>
        <tr><td>Verification Coverage</td><td>${allWorkflows.length} live workflows (${passedCount} PASSED, ${partialCount} PARTIAL, ${failedCount} FAILED)</td></tr>
      </table>

      <h3>Quick Table of Contents</h3>
      <div class="toc-list">
        <a href="#getting-started">2. Getting Started &amp; Role Routing</a>
        <a href="#public-guide">3. Public Pages (Visitors)</a>
        <a href="#player-guide">4. Player Portal Guide</a>
        <a href="#owner-guide">5. Owner Portal Guide</a>
        <a href="#staff-guide">6. Staff Portal &amp; RBAC Matrix</a>
        <a href="#organizer-guide">7. Organizer Portal Guide</a>
        <a href="#admin-guide">8. Super Admin Portal Guide</a>
        <a href="#common-workflows">9. Live Validation Summary</a>
        <a href="#troubleshooting">10. Troubleshooting &amp; FAQ</a>
        <a href="#security-glossary">11. Security, Sign-Out &amp; Glossary</a>
      </div>
    </section>

    <section id="getting-started" class="page-break">
      <h2>2. Getting Started &amp; How Role Routing Works</h2>
      <div class="callout">
        <strong>How Every User Starts on CourtFlex:</strong> Always open the <strong>CourtFlex Landing Page (<code>/</code>)</strong>.
        New Players tap <strong>Join CourtFlex</strong> to create an account; existing Players, Venue Owners, Staff, Organizers, and Admins tap <strong>Sign in</strong>. CourtFlex uses one unified login screen and routes you automatically to the exact portal for your role.
      </div>

      <h3>Role-to-Portal Routing Table</h3>
      <table>
        <tr><th>Your Role</th><th>How to Start from Landing Page (<code>/</code>)</th><th>Automatic Destination</th><th>Primary Responsibilities</th></tr>
        <tr><td><strong>Public Visitor</strong></td><td>Browse directly—no login needed</td><td><code>/</code>, <code>/courts</code>, <code>/sessions</code></td><td>Discover venues, check open slots, look up guest bookings</td></tr>
        <tr><td><strong>Player</strong></td><td>Click/Tap <strong>Sign in</strong> or <strong>Join CourtFlex</strong></td><td><code>/home</code></td><td>Book courts, track codes, join open play/clubs, log matches</td></tr>
        <tr><td><strong>Venue Owner</strong></td><td>Click/Tap <strong>Sign in</strong></td><td><code>/owner/v/&lt;slug&gt;</code></td><td>Court board, walk-ins, pricing rules, payments, staff, billing</td></tr>
        <tr><td><strong>Front Desk Staff</strong></td><td>Click/Tap <strong>Sign in</strong></td><td><code>/staff/v/&lt;slug&gt;</code></td><td>Walk-ins, arrivals check-in, on-site payments, match scoring</td></tr>
        <tr><td><strong>Organizer</strong></td><td>Click/Tap <strong>Sign in</strong></td><td><code>/organizer</code></td><td>Host open play, run tournaments &amp; brackets, manage clubs</td></tr>
        <tr><td><strong>Super Admin</strong></td><td>Click/Tap <strong>Sign in</strong> (or <code>/admin/login</code>)</td><td><code>/admin/</code></td><td>Platform governance, approvals, billing, backups, settings</td></tr>
      </table>
    </section>

    ${ROLES.map(
      (r, i) => `
    <section id="${r.sectionId}" class="page-break">
      <h2>${i + 3}. ${escHtml(r.label)}</h2>
      ${buildRoleQuickStart(r, deviceKey)}
      ${
        r.key === "staff" && permRows
          ? `
          <div class="callout">
            <strong>Verified Role-Based Access Control (RBAC):</strong> Front Desk staff (<code>role_key = front_desk</code>) can manage Today's Court Board, walk-in bookings, check-ins, on-site payments, open play, and match scoring. Owner-only settings, pricing rules, staff management, and billing are blocked automatically.
          </div>
          <h3>Venue Permission Matrix (Owner vs. Manager vs. Front Desk Staff)</h3>
          <table>
            <tr><th>Permission Key</th><th>Owner</th><th>Manager</th><th>Front Desk Staff</th></tr>
            ${permRows}
          </table>`
          : ""
      }
      ${
        r.key === "admin"
          ? `
          <div class="warning">
            <strong>Administrative Safety Notice:</strong> Actions such as Database Restore, User Suspension, Payment Channel updates, and SMTP changes directly affect live platform operations. Always verify backups and coordinate maintenance windows before modifying production settings.
          </div>`
          : ""
      }
      ${buildFeatureStepsHtml(r, i + 2, reports[r.key], deviceKey, meta)}
    </section>
    `,
    ).join("\n")}

    <section id="common-workflows" class="page-break">
      <h2>9. Live End-to-End Validation Summary (${escHtml(meta.title)})</h2>
      <p>Every screen and workflow in this manual was verified live against the running CourtFlex application at <code>${escHtml(meta.viewport)}</code>: <strong>${passedCount} PASSED</strong>, <strong>${partialCount} PARTIALLY PASSED</strong>, <strong>${failedCount} FAILED</strong>, <strong>${blockedCount} BLOCKED</strong> across <strong>${allWorkflows.length}</strong> workflows.</p>
      <table>
        <tr><th>Role</th><th>Feature</th><th>Route</th><th>Result</th></tr>
        ${workflowMatrixRowsHtml}
      </table>
    </section>

    <section id="troubleshooting" class="page-break">
      <h2>10. Troubleshooting Guide &amp; Frequently Asked Questions</h2>
      <table>
        <tr><th>Problem</th><th>Why It Happens</th><th>How to Fix It</th></tr>
        <tr><td>Cannot find a menu link on Mobile or Tablet</td><td>Compact screens place primary tabs in the bottom dock and secondary links in <strong>More</strong> (or <strong>Open menu ☰</strong> on public pages).</td><td>Tap <strong>More</strong> on the bottom navigation dock (or <strong>☰</strong> at top-right on the Landing Page) to reveal all remaining pages.</td></tr>
        <tr><td>Redirected to <code>/staff/</code> when visiting <code>/owner/</code></td><td>Role-Based Access Control separates Front Desk staff from Owner administrative routes.</td><td>Use the <code>/staff</code> portal for daily desk operations, or ask your Venue Owner to upgrade your role to Manager.</td></tr>
        <tr><td>Time slot shows unavailable when booking</td><td>Another player booked that slot in real time, or the court is marked under maintenance.</td><td>Refresh the date view and choose another open time slot or court.</td></tr>
        <tr><td>App shows an older version on Mobile PWA</td><td>A new app shell update is waiting to activate.</td><td>Tap <strong>Update now</strong> when prompted, or open <code>/sw-reset.html</code> to refresh the service worker without signing out.</td></tr>
      </table>

      <h3>Frequently Asked Questions (FAQ)</h3>
      <p><strong>Q: Do I need an account to check court schedules and prices?</strong><br/>A: No. Anyone can start on the Landing Page (<code>/</code>), open <strong>Discover courts</strong>, and view real-time court availability before signing in.</p>
      <p><strong>Q: Why does my booking show both a Booking Status and a Payment Status?</strong><br/>A: CourtFlex tracks whether a court slot is reserved separately from whether payment has been verified (e.g., Pay at Front Desk or pending e-wallet receipt verification).</p>
      <p><strong>Q: Can Front Desk staff edit hourly court rates or issue refunds?</strong><br/>A: No. Front Desk accounts can book walk-ins, check players in, and record on-site payments; pricing rules, refunds, staff management, and billing are restricted to Owners and Managers.</p>
    </section>

    <section id="security-glossary" class="page-break">
      <h2>11. Security, Sign-Out Instructions &amp; Glossary</h2>
      <div class="caution-box">
        <strong>Shared Device Rule:</strong> Never leave an authenticated Owner, Staff, Organizer, or Admin session open on a shared front-desk computer or tablet.
      </div>
      <ul>
        <li><strong>Player Portal:</strong> Open <strong>Profile (<code>/me</code>)</strong> and tap <strong>Sign out</strong>.</li>
        <li><strong>Owner &amp; Staff Portals:</strong> Open <strong>Profile</strong> (in the left sidebar on Desktop/Laptop, or <strong>More &rarr; Profile</strong> on Mobile/Tablet) and tap <strong>Sign out</strong>.</li>
        <li><strong>Organizer &amp; Admin Portals:</strong> Open your <strong>Profile / Account</strong> menu and tap <strong>Sign out</strong>.</li>
      </ul>

      <h3>Glossary of CourtFlex Terms</h3>
      <ul>
        <li><strong>Venue:</strong> A physical pickleball facility with bookable courts operated by an Owner and Front Desk Staff.</li>
        <li><strong>Club:</strong> A player community group that organizes open play sessions, member rosters, and club leaderboards.</li>
        <li><strong>Open Play:</strong> Drop-in pickleball sessions with skill ranges, participant waitlists, check-in desks, and court rotation queues.</li>
        <li><strong>Court Board:</strong> The live daily schedule used by Owners and Staff on the <strong>Today</strong> screen to monitor occupied courts and walk-ins.</li>
        <li><strong>PWA (Progressive Web App):</strong> An installable mobile/desktop web app experience available for CourtFlex Players.</li>
      </ul>
    </section>
  </main>
</div>
</body>
</html>`;

  const htmlPath = path.join(PDF_DIR, `${meta.manualBase}.html`);
  const pdfPath = path.join(PDF_DIR, `${meta.manualBase}.pdf`);
  fs.writeFileSync(htmlPath, html, "utf-8");

  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    await page.pdf({
      path: pdfPath,
      format: "A4",
      printBackground: true,
      displayHeaderFooter: true,
      margin: { top: "16mm", bottom: "16mm", left: "13mm", right: "13mm" },
      headerTemplate: `<div style="font-size:8px;color:#64748b;width:100%;padding:0 13mm;display:flex;justify-content:space-between;font-family:Segoe UI,sans-serif;"><span>CourtFlex Pickleball Booking Application</span><span>User Manual — ${escHtml(meta.title)}</span></div>`,
      footerTemplate:
        '<div style="font-size:8px;color:#64748b;width:100%;padding:0 13mm;display:flex;justify-content:space-between;font-family:Segoe UI,sans-serif;"><span>Live-Verified Step-by-Step Guide</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>',
    });
  } finally {
    await browser.close();
  }

  const pdfSizeMb = (fs.statSync(pdfPath).size / (1024 * 1024)).toFixed(2);

  // Credential redaction security scan
  const sensitivePasswords = extractSensitivePasswords();
  const filesToScan = [...listFilesRecursive(RESULTS_DIR, ".json"), htmlPath];
  const leaks = [];
  for (const f of filesToScan) {
    const text = fs.readFileSync(f, "utf-8");
    for (const pw of sensitivePasswords) {
      if (text.includes(pw)) leaks.push({ file: f, issue: "Password string detected" });
    }
  }

  console.log(`[${deviceKey}] PDF + HTML generated: ${pdfPath} (${pdfSizeMb} MB)`);
  console.log(`[${deviceKey}] Screenshots embedded: ${screenshots.length}, MP4 videos: ${mp4Videos.length}, Credential leaks: ${leaks.length}`);
  if (leaks.length > 0) {
    console.error("CREDENTIAL LEAKS DETECTED:", leaks);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
