import { readFile } from "node:fs/promises";
import { join, normalize } from "node:path";
import { expect, test } from "@playwright/test";

const manifest = {
  name: "CourtFlex",
  short_name: "CourtFlex",
  id: "/",
  start_url: "/login",
  display: "standalone",
  orientation: "any",
  theme_color: "#001321",
  background_color: "#001321",
};

test("the production manifest is installable and its assets resolve", async ({ request }) => {
  const response = await request.get("/manifest.webmanifest");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("json");

  const data = await response.json();
  for (const [key, value] of Object.entries(manifest)) expect(data[key], key).toBe(value);
  expect(data.scope).toBe("/");
  expect(data.prefer_related_applications).toBe(false);
  expect(data.display_override).toEqual(expect.arrayContaining(["standalone"]));
  expect(data.launch_handler?.client_mode).toEqual(expect.arrayContaining(["navigate-existing"]));
  expect(data.icons.length).toBeGreaterThanOrEqual(6);
  expect(data.icons.some((icon: { sizes: string }) => icon.sizes === "192x192")).toBe(true);
  expect(data.icons.some((icon: { sizes: string }) => icon.sizes === "512x512")).toBe(true);
  expect(data.icons.some((icon: { purpose?: string }) => icon.purpose === "maskable")).toBe(true);
  expect(data.icons.some((icon: { purpose?: string }) => icon.purpose === "any")).toBe(true);
  expect(data.screenshots.length).toBeGreaterThanOrEqual(2);
  expect(data.shortcuts.map((shortcut: { url: string }) => shortcut.url)).toEqual(
    expect.arrayContaining(["/home", "/courts", "/bookings"]),
  );

  const assets = [
    ...data.icons.map((icon: { src: string }) => icon.src),
    ...data.screenshots.map((screenshot: { src: string }) => screenshot.src),
  ];
  for (const src of assets) {
    const asset = await request.get(src);
    expect(asset.status(), src).toBe(200);
    expect(asset.headers()["content-type"], src).toMatch(/^image\//);
  }
});

test("the landing page offers an install control that explains manual install", async ({ page }) => {
  // Pretend the browser never offers its install event, as on iOS or a first
  // Chrome visit: clicking must still show the manual steps, not do nothing.
  await page.addInitScript(() => {
    const add = EventTarget.prototype.addEventListener;
    EventTarget.prototype.addEventListener = function (
      this: EventTarget,
      type: string,
      listener: EventListenerOrEventListenerObject | null,
      options?: boolean | AddEventListenerOptions,
    ) {
      if (type === "beforeinstallprompt") return;
      add.call(this, type, listener, options);
    } as typeof EventTarget.prototype.addEventListener;
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Install app" }).click();
  const sheet = page.getByRole("dialog", { name: "Install CourtFlex" });
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText("Click the install icon");
});

test("the document links the manifest and iOS install metadata", async ({ page }) => {
  await page.goto("/home");
  const head = await page.evaluate(() => ({
    manifest: document.querySelector('link[rel="manifest"]')?.getAttribute("href"),
    appleIcon: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href"),
    appleCapable: document
      .querySelector('meta[name="apple-mobile-web-app-capable"]')
      ?.getAttribute("content"),
    appleTitle: document.querySelector('meta[name="apple-mobile-web-app-title"]')?.getAttribute("content"),
    mobileCapable: document.querySelector('meta[name="mobile-web-app-capable"]')?.getAttribute("content"),
    applicationName: document.querySelector('meta[name="application-name"]')?.getAttribute("content"),
    startupImages: document.querySelectorAll('link[rel="apple-touch-startup-image"]').length,
  }));
  expect(head.manifest).toBe("/manifest.webmanifest");
  expect(head.appleIcon).toBeTruthy();
  expect(head.appleCapable).toBe("yes");
  expect(head.appleTitle).toBe("CourtFlex");
  expect(head.mobileCapable).toBe("yes");
  expect(head.applicationName).toBe("CourtFlex");
  expect(head.startupImages).toBeGreaterThanOrEqual(14);
});

test("owner, staff, and admin portal shells link the shared manifest and touch icon", async () => {
  for (const [label, file] of [
    ["portal (owner/staff)", normalize("apps/portal/index.html")],
    ["admin", normalize("apps/admin/index.html")],
  ] as const) {
    const html = await readFile(join(file), "utf8");
    expect(html, `${label} manifest`).toContain('rel="manifest" href="/manifest.webmanifest"');
    expect(html, `${label} apple-touch-icon`).toMatch(/href="\/icons\/apple-touch-icon\.png(\?v=[^"]+)?"/);
    expect(html, `${label} mobile-web-app-capable`).toContain('name="mobile-web-app-capable" content="yes"');
  }
});
