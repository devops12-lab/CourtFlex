import fs from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";
import { DEVICE_RESULTS_DIR, DOCS_ROOT, loadDemoCredentials, signInAs, waitForSettle, type RoleKey } from "./doc-helpers";

test("Phase 2: Validate all 5 demo accounts and inspect live roles/permissions", async ({ browser }) => {
  const creds = loadDemoCredentials();
  const summary: Record<string, unknown> = {};

  for (const role of ["player", "owner", "staff", "organizer", "admin"] as RoleKey[]) {
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
    });
    const page = await context.newPage();
    try {
      const account = creds[role];
      const entryUrl = role === "admin" ? "/admin/login" : "/login";
      await signInAs(page, account, { entryUrl });
      await waitForSettle(page, 800);

      const landedUrl = page.url();
      const meData = await page.evaluate(async () => {
        const res = await fetch("/api/v1/me", { credentials: "include" });
        if (!res.ok) return { status: res.status };
        const json = await res.json();
        const d = json.data ?? json;
        return {
          id: d.id,
          name: d.name,
          email_verified: d.email_verified,
          needs_onboarding: d.needs_onboarding,
          global_roles: d.global_roles,
          is_organizer: d.is_organizer,
          memberships: d.memberships,
        };
      });

      summary[role] = {
        status: "LOGIN_OK",
        entryUrl,
        landedUrl,
        me: meData,
      };
    } catch (err) {
      summary[role] = {
        status: "LOGIN_FAILED",
        error: err instanceof Error ? err.message : String(err),
      };
    } finally {
      await context.close();
    }
  }

  const outPath = path.join(DEVICE_RESULTS_DIR, "auth-validation.json");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(summary, null, 2), "utf-8");
  const rootAuthPath = path.join(DOCS_ROOT, "test-results", "auth-validation.json");
  fs.mkdirSync(path.dirname(rootAuthPath), { recursive: true });
  fs.writeFileSync(rootAuthPath, JSON.stringify(summary, null, 2), "utf-8");

  for (const role of ["player", "owner", "staff", "organizer", "admin"]) {
    expect((summary[role] as { status: string }).status, `Login failed for ${role}`).toBe("LOGIN_OK");
  }
});
