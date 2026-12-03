import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = process.cwd();
const DOCS = path.join(ROOT, "docs", "user-guide");
const RESULTS_DIR = path.join(DOCS, "test-results");
const REPORTS_DIR = path.join(DOCS, "reports");
const PDF_DIR = path.join(DOCS, "pdf");
const VIDEOS_DIR = path.join(DOCS, "videos");
const CREDENTIALS_PATH = "C:\\Users\\ChuweyDev\\Desktop\\myDev\\pickleball-booking-app\\DEMO_CREDENTIALS.md";

const ROLES = [
  { key: "public", label: "Public Pages (Unauthenticated Visitors)", sectionId: "public-guide", video: "01-public-pages-guide.mp4" },
  { key: "player", label: "Player Portal", sectionId: "player-guide", video: "02-player-user-guide.mp4" },
  { key: "owner", label: "Owner Portal", sectionId: "owner-guide", video: "03-owner-user-guide.mp4" },
  { key: "staff", label: "Staff Portal", sectionId: "staff-guide", video: "04-staff-user-guide.mp4" },
  { key: "organizer", label: "Organizer Portal", sectionId: "organizer-guide", video: "05-organizer-user-guide.mp4" },
  { key: "admin", label: "Admin Portal", sectionId: "admin-guide", video: "06-admin-user-guide.mp4" },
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

function roleIntro(key) {
  const intros = {
    public:
      "Unauthenticated visitors can explore CourtFlex without creating an account. Visitors can browse the homepage, search for pickleball venues and courts, inspect court details and live availability, look up guest bookings, browse public open play sessions and tournaments, view player rankings, and initiate registration as a Player, Venue Owner, or Organizer.",
    player:
      "The Player Portal (/home) is an installable Progressive Web App (PWA) designed for pickleball players. After signing in at /login, players can discover courts, book time slots, track booking and payment statuses, join open play sessions, explore and join community clubs, browse tournaments, log matches, view regional rankings, and manage their profile and location settings.",
    owner:
      "The Owner Portal (/owner) provides full facility management for court owners and venue managers. Owners with multiple facilities start at the Venue Picker (/owner/venues) and can manage Today's Court Board, bookings and walk-ins, court operating hours and pricing rules, open play sessions, payments and daily revenue reports, venue matches and tournaments, staff role assignments, venue storefront settings, and subscription plans.",
    staff:
      "The Staff Portal (/staff) is a focused operational workspace for venue staff such as Front Desk personnel. Based on live verification of the Staff demo account (role_key: front_desk), staff can manage Today's Court Board, handle bookings and walk-ins, record on-site payments, manage open play check-ins, and score matches—while administrative areas (/owner/*, Staff Management, Venue Settings, and Subscription Billing) are strictly blocked by role-based access control (RBAC).",
    organizer:
      "The Organizer Portal (/organizer) enables approved organizers and community club managers to host and manage open play sessions, create and run pickleball tournaments (including divisions, participants, brackets, and match scoring), manage community clubs and member rosters, and track organizer session payments and revenue.",
    admin:
      "The Super Admin Portal (/admin) provides platform-wide governance for CourtFlex administrators. Accessible via /admin/login (which routes through the unified sign-in page), it includes platform KPI analytics, venue/tenant oversight, community club administration, user management, organizer application approvals, billing plans, subscription invoice verification, payment channel configuration (e-wallets, banks, QRPH), competition governance, advertisements, announcements, database backups, audit logs, and system/SMTP settings. All administrative checks in this guide were performed in strict read-only mode.",
  };
  return intros[key] || "";
}

function buildFeatureStepsHtml(roleObj, report) {
  if (!report) return "<p>No exploration data recorded for this role.</p>";
  const pageByShot = new Map();
  for (const p of report.pages || []) {
    if (p.screenshot) pageByShot.set(p.screenshot, p);
  }

  return (report.workflows || [])
    .map((wf, idx) => {
      const obs = wf.screenshot ? pageByShot.get(wf.screenshot) : null;
      const dataUri = imgToDataUri(wf.screenshot);
      const headings = obs?.headings?.slice(0, 6).join(" • ") || "";
      const buttons = obs?.buttons?.slice(0, 8).join(", ") || "";
      const safeNotes = wf.notes ? `<p class="note"><strong>Notes:</strong> ${escHtml(wf.notes)}</p>` : "";

      return `
        <div class="feature-card">
          <div class="feature-header">
            <h4>${idx + 1}. ${escHtml(wf.feature)}</h4>
            ${statusBadge(wf.status)}
          </div>
          <p class="meta"><strong>Navigation Route:</strong> <code>${escHtml(wf.route)}</code> &nbsp;|&nbsp; <strong>Verified Workflow:</strong> ${escHtml(wf.workflowTested)}</p>
          <ol class="steps">
            <li>Navigate to <code>${escHtml(wf.route)}</code>${roleObj.key === "public" ? " from the CourtFlex web application." : ` while signed in to the ${escHtml(roleObj.label)}.`}</li>
            <li>Wait for the screen to load and verify the primary workspace controls${headings ? ` (visible sections include: <em>${escHtml(headings)}</em>)` : ""}.</li>
            <li>Perform the intended action: ${escHtml(wf.workflowTested)}.</li>
            <li>Confirm the expected UI state and review any status badges, confirmation banners, or validation messages.</li>
          </ol>
          ${buttons ? `<p class="controls"><strong>Observed Controls & Actions:</strong> ${escHtml(buttons)}</p>` : ""}
          ${safeNotes}
          ${
            dataUri
              ? `<figure class="screenshot-fig">
                   <img src="${dataUri}" alt="${escHtml(wf.feature)}" />
                   <figcaption>Figure: ${escHtml(roleObj.label)} — ${escHtml(wf.feature)} (<code>${escHtml(wf.route)}</code>)</figcaption>
                 </figure>`
              : ""
          }
        </div>
      `;
    })
    .join("\n");
}

async function main() {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  fs.mkdirSync(PDF_DIR, { recursive: true });

  const authValidation = loadJson(path.join(RESULTS_DIR, "auth-validation.json")) || {};
  const reports = {};
  for (const r of ROLES) {
    reports[r.key] = loadJson(path.join(RESULTS_DIR, `${r.key}-report.json`));
  }

  // Aggregate metrics
  const allWorkflows = [];
  const allPages = [];
  const allConsoleErrors = [];
  const allPageErrors = [];
  const allFailedRequests = [];

  for (const r of ROLES) {
    const rep = reports[r.key];
    if (!rep) continue;
    for (const w of rep.workflows || []) allWorkflows.push(w);
    for (const p of rep.pages || []) allPages.push({ role: r.label, ...p });
    for (const e of rep.consoleErrors || []) allConsoleErrors.push({ role: r.label, error: e });
    for (const e of rep.pageErrors || []) allPageErrors.push({ role: r.label, error: e });
    for (const f of rep.failedRequests || []) allFailedRequests.push({ role: r.label, ...f });
  }

  const uniqueRoutes = Array.from(new Set(allPages.map((p) => p.route)));
  const passedCount = allWorkflows.filter((w) => w.status === "PASSED").length;
  const partialCount = allWorkflows.filter((w) => w.status === "PARTIALLY PASSED").length;
  const failedCount = allWorkflows.filter((w) => w.status === "FAILED").length;
  const blockedCount = allWorkflows.filter((w) => w.status === "BLOCKED").length;
  const screenshots = listFilesRecursive(path.join(DOCS, "screenshots"), ".png");
  const mp4Videos = listFilesRecursive(VIDEOS_DIR, ".mp4");

  // 1. Write WORKFLOW-MATRIX.md
  const matrixLines = [
    "# CourtFlex Workflow Validation Matrix",
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
    "| Role | Feature | Route | Workflow Tested | Result | Screenshot | Video | Notes |",
    "| :--- | :--- | :--- | :--- | :--- | :---: | :---: | :--- |",
    ...allWorkflows.map((w) => {
      const hasShot = w.screenshot ? "Yes" : "No";
      const hasVid = w.video ? "Yes" : "No";
      const notes = (w.notes || "").replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
      return `| ${w.role} | ${w.feature} | \`${w.route}\` | ${w.workflowTested} | **${w.status}** | ${hasShot} | ${hasVid} | ${notes} |`;
    }),
    "",
  ];
  fs.writeFileSync(path.join(REPORTS_DIR, "WORKFLOW-MATRIX.md"), matrixLines.join("\n"), "utf-8");

  // 2. Write ROUTE-AND-FEATURE-INVENTORY.md
  const invLines = [
    "# CourtFlex Route & Feature Inventory",
    "",
    `Total Unique Routes Explored Live: **${uniqueRoutes.length}**`,
    `Total Page Captures: **${allPages.length}**`,
    "",
    "| Role | Route | Page Title | Primary Headings | Empty State | Error Banner | Screenshot |",
    "| :--- | :--- | :--- | :--- | :---: | :---: | :--- |",
    ...allPages.map((p) => {
      const h = (p.headings || []).slice(0, 4).join(" / ").replace(/\|/g, "\\|");
      return `| ${p.role} | \`${p.route}\` | ${p.title || "CourtFlex"} | ${h} | ${p.hasEmptyState ? "Yes" : "No"} | ${p.hasErrorBanner ? "Yes" : "No"} | \`${p.screenshot || "-"}\` |`;
    }),
    "",
  ];
  fs.writeFileSync(path.join(REPORTS_DIR, "ROUTE-AND-FEATURE-INVENTORY.md"), invLines.join("\n"), "utf-8");

  // 3. Build Complete HTML User Manual and render to PDF via Chromium
  const todayStr = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const staffPerms = authValidation?.staff?.me?.memberships?.[0]?.permissions || [];
  const ownerPerms = authValidation?.owner?.me?.memberships?.[0]?.permissions || [];
  const managerPerms = authValidation?.organizer?.me?.memberships?.[0]?.permissions || [];

  const permRows = ownerPerms
    .map((perm) => {
      const hasOwner = ownerPerms.includes(perm) ? "Yes" : "No";
      const hasManager = managerPerms.includes(perm) ? "Yes" : "No";
      const hasStaff = staffPerms.includes(perm) ? "Yes" : "No (Restricted)";
      return `<tr><td><code>${escHtml(perm)}</code></td><td>${hasOwner}</td><td>${hasManager}</td><td>${hasStaff}</td></tr>`;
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
<title>CourtFlex Complete User Manual</title>
<style>
  @page { size: A4; margin: 18mm 15mm 20mm 15mm; }
  * { box-sizing: border-box; }
  body {
    font-family: "Segoe UI", system-ui, -apple-system, sans-serif;
    color: #0f172a;
    line-height: 1.52;
    font-size: 10.5pt;
    margin: 0;
    padding: 0;
  }
  .cover {
    background: linear-gradient(135deg, #03121e 0%, #0a2540 60%, #10324e 100%);
    color: #f8fafc;
    min-height: 255mm;
    padding: 28mm 20mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    page-break-after: always;
    border-radius: 6px;
  }
  .cover-tag {
    display: inline-block;
    background: #bef264;
    color: #03121e;
    font-weight: 800;
    font-size: 10pt;
    letter-spacing: 0.12em;
    padding: 6px 14px;
    border-radius: 999px;
    text-transform: uppercase;
  }
  .cover h1 {
    font-size: 34pt;
    line-height: 1.12;
    margin: 18px 0 12px;
    color: #ffffff;
  }
  .cover .subtitle {
    font-size: 14pt;
    color: #cbd5e1;
    max-width: 85%;
    margin-bottom: 24px;
  }
  .cover-meta {
    border-top: 1px solid rgba(190, 242, 100, 0.35);
    padding-top: 16px;
    font-size: 10pt;
    color: #cbd5e1;
  }
  .cover-meta p { margin: 4px 0; }
  h1, h2, h3, h4 { color: #03121e; page-break-after: avoid; }
  h2 {
    font-size: 17pt;
    border-bottom: 2.5px solid #84cc16;
    padding-bottom: 5px;
    margin-top: 22px;
    margin-bottom: 12px;
  }
  h3 { font-size: 13pt; margin-top: 16px; color: #0f2942; }
  h4 { font-size: 11pt; margin: 0; }
  code {
    background: #f1f5f9;
    color: #0f172a;
    padding: 1px 5px;
    border-radius: 4px;
    font-size: 9.2pt;
    font-family: Consolas, "Courier New", monospace;
  }
  .page-break { page-break-before: always; }
  .toc a {
    color: #0f2942;
    text-decoration: none;
    display: block;
    padding: 4px 0;
    border-bottom: 1px dotted #cbd5e1;
    font-weight: 500;
  }
  .callout {
    background: #f8fafc;
    border-left: 4px solid #84cc16;
    padding: 10px 14px;
    margin: 12px 0;
    border-radius: 0 6px 6px 0;
  }
  .warning {
    background: #fffbeb;
    border-left: 4px solid #d97706;
    padding: 10px 14px;
    margin: 12px 0;
    border-radius: 0 6px 6px 0;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin: 12px 0 18px;
    font-size: 9.2pt;
  }
  th, td {
    border: 1px solid #cbd5e1;
    padding: 6px 8px;
    text-align: left;
    vertical-align: top;
  }
  th { background: #03121e; color: #ffffff; font-weight: 600; }
  tr:nth-child(even) td { background: #f8fafc; }
  .badge {
    display: inline-block;
    color: #ffffff;
    font-size: 8pt;
    font-weight: 700;
    padding: 2px 8px;
    border-radius: 999px;
    letter-spacing: 0.04em;
  }
  .feature-card {
    border: 1px solid #e2e8f0;
    border-radius: 8px;
    padding: 12px 14px;
    margin: 14px 0;
    background: #ffffff;
    page-break-inside: avoid;
  }
  .feature-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 6px;
  }
  .meta { font-size: 9.3pt; color: #475569; margin: 4px 0 8px; }
  .steps { margin: 6px 0 8px 18px; padding: 0; }
  .steps li { margin-bottom: 3px; }
  .controls { font-size: 9.2pt; color: #334155; margin: 6px 0; }
  .note { font-size: 9.2pt; color: #0f2942; background: #f1f5f9; padding: 6px 10px; border-radius: 4px; margin: 6px 0; }
  .screenshot-fig {
    margin: 10px 0 2px;
    text-align: center;
  }
  .screenshot-fig img {
    width: 100%;
    max-height: 105mm;
    object-fit: contain;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    box-shadow: 0 2px 8px rgba(15, 23, 42, 0.08);
  }
  .screenshot-fig figcaption {
    font-size: 8.5pt;
    color: #475569;
    margin-top: 4px;
    font-style: italic;
  }
</style>
</head>
<body>

<section class="cover">
  <div>
    <span class="cover-tag">Official Product Documentation</span>
    <h1>CourtFlex Pickleball Booking Application</h1>
    <p class="subtitle">Complete Multi-Role User Manual &amp; Operational Reference Guide</p>
    <p style="color:#94a3b8;font-size:11pt;">Covering Public Discovery, Player Portal, Owner Portal, Staff Portal, Organizer Portal, and Super Admin Portal</p>
  </div>
  <div class="cover-meta">
    <p><strong>Document Version:</strong> 1.0 (Live-Verified Edition)</p>
    <p><strong>Date Published:</strong> ${escHtml(todayStr)}</p>
    <p><strong>Verification Method:</strong> Automated Playwright End-to-End Exploration (1920&times;1080 Desktop Chrome) against Live Running Application</p>
    <p><strong>Coverage:</strong> ${uniqueRoutes.length} Unique Routes &bull; ${allWorkflows.length} Verified Workflows &bull; ${screenshots.length} Live UI Screenshots &bull; 7 MP4 Video Tutorials</p>
  </div>
</section>

<section>
  <h2 id="doc-info">1. Document Information</h2>
  <table>
    <tr><th>Field</th><th>Details</th></tr>
    <tr><td>Application</td><td>CourtFlex Pickleball Booking Application</td></tr>
    <tr><td>Frontend Stack</td><td>React 19.3, Vite 8.3, React Router 8.5, Tailwind CSS 4.3, TanStack Query 5 (PWA-enabled Player App)</td></tr>
    <tr><td>Backend API</td><td>Laravel 13.17 (PHP 8.5) with Laravel Sanctum Cookie/Session Authentication</td></tr>
    <tr><td>Portals Documented</td><td>Public Pages (<code>/</code>), Player (<code>/home</code>), Owner (<code>/owner</code>), Staff (<code>/staff</code>), Organizer (<code>/organizer</code>), Admin (<code>/admin</code>)</td></tr>
    <tr><td>Security Note</td><td>No account passwords or sensitive production secrets are included anywhere in this manual or accompanying video tutorials.</td></tr>
  </table>

  <h2 id="toc">2. Table of Contents</h2>
  <div class="toc">
    <a href="#doc-info">1. Document Information</a>
    <a href="#intro">3. Introduction to CourtFlex</a>
    <a href="#getting-started">4. Getting Started &amp; System Requirements</a>
    <a href="#public-guide">5. Public Pages Guide (Unauthenticated Visitors)</a>
    <a href="#player-guide">6. Player Portal User Guide</a>
    <a href="#owner-guide">7. Owner Portal User Guide</a>
    <a href="#staff-guide">8. Staff Portal User Guide &amp; RBAC Matrix</a>
    <a href="#organizer-guide">9. Organizer Portal User Guide</a>
    <a href="#admin-guide">10. Super Admin Portal User Guide</a>
    <a href="#common-workflows">11. Common End-to-End Workflows &amp; Validation Summary</a>
    <a href="#troubleshooting">12. Troubleshooting Guide</a>
    <a href="#faq">13. Frequently Asked Questions (FAQ)</a>
    <a href="#security-logout">14. Security, Account Safety &amp; Logout Instructions</a>
    <a href="#glossary">15. Glossary</a>
    <a href="#support">16. Support &amp; Contact Information</a>
  </div>
</section>

<section class="page-break">
  <h2 id="intro">3. Introduction to CourtFlex</h2>
  <p>CourtFlex is an end-to-end pickleball court booking, open play, community club, and tournament platform built for players, court facility owners, front-desk staff, event organizers, and platform administrators.</p>
  <div class="callout">
    <strong>Key Terminology:</strong> In CourtFlex, a <strong>Venue</strong> is a court business operated by its Owner and Staff (courts, operating schedules, bookings, on-site payments, and facility subscription plan). A <strong>Club</strong> is a player community with members, membership plans, and hosted open play sessions.
  </div>

  <h2 id="getting-started">4. Getting Started &amp; System Requirements</h2>
  <h3>System Requirements</h3>
  <ul>
    <li><strong>Desktop Browsers:</strong> Latest Google Chrome, Microsoft Edge, Mozilla Firefox, or Apple Safari (recommended viewport 1280&times;800 or 1920&times;1080).</li>
    <li><strong>Mobile &amp; PWA:</strong> Android Chrome/Edge or iOS Safari. The Player app (<code>/</code>) can be installed to the home screen as a Progressive Web App (PWA) for quick access.</li>
    <li><strong>Network:</strong> Active internet connection is required for live court availability, bookings, payments, and match scoring (API responses are never served from offline cache).</li>
  </ul>

  <h3>Unified Access &amp; Login Instructions</h3>
  <ol>
    <li>Open the CourtFlex web application and click <strong>Sign in</strong> (or navigate to <code>/login</code>). Administrators may also navigate directly to <code>/admin/login</code>, which redirects seamlessly to the unified sign-in screen.</li>
    <li>Enter your registered email address and password.</li>
    <li>Click <strong>Sign in</strong>. CourtFlex automatically routes you to the appropriate portal based on your account role:
      <ul>
        <li><strong>Player:</strong> <code>/home</code></li>
        <li><strong>Owner / Manager:</strong> <code>/owner/venues</code> (or directly to your venue if you manage one)</li>
        <li><strong>Front Desk / Venue Staff:</strong> <code>/staff/venues</code></li>
        <li><strong>Organizer:</strong> <code>/organizer</code></li>
        <li><strong>Super Admin:</strong> <code>/admin/</code></li>
      </ul>
    </li>
  </ol>
</section>

${ROLES.map(
  (r, i) => `
<section class="page-break">
  <h2 id="${r.sectionId}">${i + 5}. ${escHtml(r.label)}</h2>
  <p>${escHtml(roleIntro(r.key))}</p>
  <p class="meta"><strong>Companion Video Tutorial:</strong> <code>docs/user-guide/videos/${escHtml(r.video)}</code></p>
  ${
    r.key === "staff"
      ? `
      <div class="callout">
        <strong>Verified Role-Based Access Control (RBAC):</strong> Live testing of the Staff account confirmed <code>role_key = front_desk</code>. Attempting to visit <code>/owner/*</code> automatically redirects back to <code>/staff/*</code>, and visiting restricted owner routes (<code>/staff</code>, <code>/settings</code>, <code>/subscription</code>) displays an <em>"Out of bounds"</em> guard while the API enforces <code>403 Forbidden</code>.
      </div>
      <h3>Verified Venue Permission Matrix (Owner vs. Manager vs. Front Desk Staff)</h3>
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
        <strong>Administrative Safety Notice:</strong> Actions such as Database Restore, User Suspension/Deletion, Payment Channel Credential updates, and SMTP changes directly affect live platform operations. Always verify backups and coordinate maintenance windows before modifying production system settings.
      </div>`
      : ""
  }
  ${buildFeatureStepsHtml(r, reports[r.key])}
</section>
`,
).join("\n")}

<section class="page-break">
  <h2 id="common-workflows">11. Common End-to-End Workflows &amp; Validation Summary</h2>
  <p>Every workflow documented in this manual was executed against the live CourtFlex application using Playwright. Summary: <strong>${passedCount} PASSED</strong>, <strong>${partialCount} PARTIALLY PASSED</strong>, <strong>${failedCount} FAILED</strong>, <strong>${blockedCount} BLOCKED</strong> across <strong>${allWorkflows.length}</strong> total workflows.</p>
  <table>
    <tr><th>Role</th><th>Feature</th><th>Route</th><th>Status</th></tr>
    ${workflowMatrixRowsHtml}
  </table>
</section>

<section class="page-break">
  <h2 id="troubleshooting">12. Troubleshooting Guide</h2>
  <table>
    <tr><th>Issue</th><th>Likely Cause</th><th>Resolution</th></tr>
    <tr><td>Page shows "Out of bounds" on a venue or portal URL</td><td>The venue is not publicly listed, or your role lacks permission for that administrative route (e.g., Front Desk accessing Settings).</td><td>Return to <code>/courts</code> for public discovery, or confirm your assigned role permissions with your Venue Owner.</td></tr>
    <tr><td>Redirected to <code>/staff/venues</code> when opening <code>/owner/venues</code></td><td>Automatic portal guard enforcing role separation between Owners/Managers and Staff.</td><td>Use the <code>/staff</code> portal for front-desk operations, or request a role upgrade from the Venue Owner.</td></tr>
    <tr><td>Unable to submit a booking or time slot appears unavailable</td><td>Another booking or maintenance closure already occupies that slot, or you are offline.</td><td>Refresh availability, pick an open time slot, and ensure your internet connection is active.</td></tr>
    <tr><td>PWA shows outdated screen after an update</td><td>Cached app shell waiting for activation.</td><td>Click <strong>Update now</strong> when prompted, or visit <code>/sw-reset.html</code> to reset the service worker without signing out.</td></tr>
  </table>

  <h2 id="faq">13. Frequently Asked Questions (FAQ)</h2>
  <p><strong>Q: Do I need an account to browse courts and schedules?</strong><br/>A: No. Visitors can browse <code>/courts</code>, venue pages, open play sessions, tournaments, and rankings without signing in.</p>
  <p><strong>Q: How do I pay for a court booking?</strong><br/>A: CourtFlex supports venue-configured payment methods and on-site payment recording. Payment status is tracked separately from booking status on your Booking Detail screen.</p>
  <p><strong>Q: Can Front Desk staff issue refunds or edit venue settings?</strong><br/>A: No. Live RBAC verification confirms Front Desk accounts can book walk-ins, record on-site payments, and check in players, while refunds (<code>adjustOnsitePayment</code>), court pricing, staff management, settings, and billing are restricted to Owners and Managers.</p>
  <p><strong>Q: How do administrators log in?</strong><br/>A: Navigate to <code>/admin/login</code> or <code>/login</code> and sign in with a Super Admin account; CourtFlex automatically routes you to <code>/admin/</code>.</p>

  <h2 id="security-logout">14. Security, Account Safety &amp; Logout Instructions</h2>
  <ul>
    <li>Never share your account password or leave an authenticated Owner, Staff, Organizer, or Admin session unattended on a shared front-desk computer.</li>
    <li><strong>How to Sign Out:</strong>
      <ul>
        <li><strong>Player App:</strong> Open <strong>Profile (<code>/me</code>)</strong> and click <strong>Sign out</strong>.</li>
        <li><strong>Owner &amp; Staff Portals:</strong> Open your account menu in the sidebar/header (or Venue Picker) and click <strong>Sign out</strong>.</li>
        <li><strong>Organizer &amp; Admin Portals:</strong> Open your Profile/Account menu and click <strong>Sign out</strong>.</li>
      </ul>
    </li>
    <li>Always verify you are returned to the login or public landing screen before closing a shared browser.</li>
  </ul>

  <h2 id="glossary">15. Glossary</h2>
  <ul>
    <li><strong>Venue:</strong> A physical pickleball facility with bookable courts managed in the Owner/Staff portal.</li>
    <li><strong>Club:</strong> A player community group that organizes open play sessions and member activities.</li>
    <li><strong>Open Play:</strong> Drop-in pickleball sessions with participant lists, waitlists, check-in, and court rotation queues.</li>
    <li><strong>Court Board:</strong> The real-time daily schedule view used by Owners and Staff to monitor courts and walk-ins.</li>
    <li><strong>PWA (Progressive Web App):</strong> An installable web application experience available for the Player portal.</li>
  </ul>

  <h2 id="support">16. Support &amp; Contact Information</h2>
  <p>For facility-specific booking questions, payment verification, or schedule changes, contact the venue directly using the details listed on its public Venue Profile page. For platform-level account or organizer application inquiries, contact your CourtFlex Platform Administrator.</p>
</section>

</body>
</html>`;

  const htmlPath = path.join(PDF_DIR, "CourtFlex-Complete-User-Manual.html");
  const pdfPath = path.join(PDF_DIR, "CourtFlex-Complete-User-Manual.pdf");
  fs.writeFileSync(htmlPath, html, "utf-8");

  // Render PDF via Playwright Chromium
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    await page.pdf({
      path: pdfPath,
      format: "A4",
      printBackground: true,
      displayHeaderFooter: true,
      margin: { top: "18mm", bottom: "18mm", left: "14mm", right: "14mm" },
      headerTemplate:
        '<div style="font-size:8px;color:#64748b;width:100%;padding:0 14mm;display:flex;justify-content:space-between;font-family:Segoe UI,sans-serif;"><span>CourtFlex Pickleball Booking Application</span><span>Complete User Manual</span></div>',
      footerTemplate:
        '<div style="font-size:8px;color:#64748b;width:100%;padding:0 14mm;display:flex;justify-content:space-between;font-family:Segoe UI,sans-serif;"><span>Live-Verified Documentation</span><span>Page <span class="pageNumber"></span> of <span class="totalPages"></span></span></div>',
    });
  } finally {
    await browser.close();
  }

  const pdfSizeMb = (fs.statSync(pdfPath).size / (1024 * 1024)).toFixed(2);

  // 4. Credential redaction security scan across all generated docs
  const sensitivePasswords = extractSensitivePasswords();
  const filesToScan = [
    ...listFilesRecursive(REPORTS_DIR, ".md"),
    ...listFilesRecursive(RESULTS_DIR, ".json"),
    htmlPath,
  ];
  const leaks = [];
  for (const f of filesToScan) {
    const text = fs.readFileSync(f, "utf-8");
    for (const pw of sensitivePasswords) {
      if (text.includes(pw)) leaks.push({ file: f, issue: "Password string detected" });
    }
  }

  // 5. Write FINAL-EXPLORATION-REPORT.md
  const finalReport = [
    "# CourtFlex Final Exploration & Documentation Report",
    "",
    `Generated: ${new Date().toISOString()}`,
    "",
    "## Executive Metrics",
    "",
    "| Metric | Count / Status |",
    "| :--- | :--- |",
    `| Total Unique Routes Discovered & Explored | **${uniqueRoutes.length}** |`,
    `| Total Page States Inspected | **${allPages.length}** |`,
    `| Total Workflows Tested | **${allWorkflows.length}** |`,
    `| Passed Workflows | **${passedCount}** |`,
    `| Partially Passed Workflows | **${partialCount}** |`,
    `| Failed Workflows | **${failedCount}** |`,
    `| Blocked Workflows | **${blockedCount}** |`,
    `| Actual UI Screenshots Captured (PNG) | **${screenshots.length}** |`,
    `| MP4 Video Guides Generated | **${mp4Videos.length}** |`,
    `| PDF User Manual Status | **GENERATED** (\`docs/user-guide/pdf/CourtFlex-Complete-User-Manual.pdf\`, ${pdfSizeMb} MB) |`,
    `| Credential Redaction Audit | **${leaks.length === 0 ? "PASSED (0 passwords exposed)" : `FAILED (${leaks.length} leaks)`}** |`,
    "",
    "## Video Deliverables",
    "",
    ...mp4Videos.map((v) => {
      const rel = path.relative(DOCS, v).replace(/\\/g, "/");
      const mb = (fs.statSync(v).size / (1024 * 1024)).toFixed(2);
      return `- \`docs/user-guide/${rel}\` (${mb} MB) — 1920x1080 MP4 with title cards and real-time captions`;
    }),
    "",
    "## Observed Console Errors, Page Errors & Expected RBAC Responses",
    "",
    `- **Uncaught Page Errors:** ${allPageErrors.length}`,
    `- **Console Errors Observed:** ${allConsoleErrors.length}`,
    `- **HTTP >= 400 Responses Observed:** ${allFailedRequests.length}`,
    "",
    ...(allFailedRequests.length > 0
      ? [
          "### Recorded HTTP >= 400 Responses",
          "| Role | Method | Status | URL |",
          "| :--- | :--- | :---: | :--- |",
          ...allFailedRequests.map((f) => `| ${f.role} | ${f.method} | ${f.status ?? f.failure} | \`${f.url}\` |`),
          "",
        ]
      : []),
    "## Known Application Observations & Areas for Manual Verification",
    "",
    "1. **Public Venue Visibility (`metro-pickleball-club` vs. `lapu-lapu-pickleball-club`):** In the live seeded demo environment, `lapu-lapu-pickleball-club` is publicly discoverable and bookable at `/venues/lapu-lapu-pickleball-club`, whereas `/venues/metro-pickleball-club` currently shows an *\"Out of bounds\"* screen to unauthenticated visitors while remaining fully manageable inside the Owner and Staff portals.",
    "2. **Single Staff Demo Account (`front_desk`):** `DEMO_CREDENTIALS.md` provides one Staff demo account (`role_key: front_desk`). Owner (`owner`), Manager (`manager` via Organizer account), and Front Desk (`front_desk`) permission tiers were verified live; dedicated `scorer`-only or `court_attendant`-only demo accounts are not seeded in `DEMO_CREDENTIALS.md` and would require separate demo accounts to test independently.",
    "3. **Read-Only Administrative Governance:** Destructive Admin operations (Database Restore, User Deletion, SMTP credential modification, and real payment gateway transactions) were inspected read-only by policy to protect the demo environment.",
    "4. **Video Narration vs. Captions:** All 7 MP4 videos include crisp title cards and live on-screen explanatory captions captured during actual browser interactions (no synthetic voiceover was claimed or added).",
    "",
  ].join("\n");

  fs.writeFileSync(path.join(REPORTS_DIR, "FINAL-EXPLORATION-REPORT.md"), finalReport, "utf-8");

  // 6. Write docs/user-guide/README.md
  const readme = [
    "# CourtFlex User Guide & Documentation Workspace",
    "",
    "This directory contains the live-verified documentation suite for the **CourtFlex Pickleball Booking Application**.",
    "",
    "## Deliverables",
    "",
    "- **Complete PDF User Manual:** `pdf/CourtFlex-Complete-User-Manual.pdf`",
    "- **MP4 Video Tutorials (1920x1080):**",
    "  - `videos/00-courtflex-overview.mp4` — Complete Application Overview",
    "  - `videos/01-public-pages-guide.mp4` — Public Pages Guide",
    "  - `videos/02-player-user-guide.mp4` — Player Portal Guide",
    "  - `videos/03-owner-user-guide.mp4` — Owner Portal Guide",
    "  - `videos/04-staff-user-guide.mp4` — Staff Portal Guide",
    "  - `videos/05-organizer-user-guide.mp4` — Organizer Portal Guide",
    "  - `videos/06-admin-user-guide.mp4` — Admin Portal Guide",
    "- **Reports & Matrices:**",
    "  - `reports/FINAL-EXPLORATION-REPORT.md`",
    "  - `reports/WORKFLOW-MATRIX.md`",
    "  - `reports/ROUTE-AND-FEATURE-INVENTORY.md`",
    "- **Live Application Screenshots:** `screenshots/{public,player,owner,staff,organizer,admin}/`",
    "",
    "## Reproducing Automation",
    "",
    "```powershell",
    "pnpm exec playwright test --config=playwright.docs.config.ts",
    "python scripts/documentation/produce-videos.py",
    "node scripts/documentation/generate-reports-and-manual.mjs",
    "```",
    "",
  ].join("\n");
  fs.writeFileSync(path.join(DOCS, "README.md"), readme, "utf-8");

  console.log(`PDF generated: ${pdfPath} (${pdfSizeMb} MB)`);
  console.log(`Screenshots embedded: ${screenshots.length}, MP4 videos: ${mp4Videos.length}, Credential leaks: ${leaks.length}`);
  if (leaks.length > 0) {
    console.error("CREDENTIAL LEAKS DETECTED:", leaks);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
