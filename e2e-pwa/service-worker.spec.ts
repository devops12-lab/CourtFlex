import { expect, test } from "@playwright/test";

test("the worker controls the app, survives offline and never caches API responses", async ({
  page,
  context,
}) => {
  await page.goto("/home", { waitUntil: "networkidle" });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload({ waitUntil: "networkidle" });
  expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  const cacheState = await page.evaluate(async () => {
    const keys = await caches.keys();
    const urls: string[] = [];
    for (const key of keys) {
      const cache = await caches.open(key);
      for (const request of await cache.keys()) urls.push(request.url);
    }
    return { keys, urls };
  });
  expect(cacheState.keys.length).toBeGreaterThan(0);
  expect(cacheState.urls.some((url) => new URL(url).pathname.startsWith("/api/"))).toBe(false);
  expect(cacheState.urls.some((url) => new URL(url).pathname.startsWith("/sanctum"))).toBe(false);

  await context.setOffline(true);
  const offline = await page.goto("/bookings", { waitUntil: "domcontentloaded" });
  expect(offline?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "You're offline." })).toBeVisible();
  await expect(
    page.getByText(/Bookings, payments and match scores wait until you're back online/),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();

  const apiFailed = await page.evaluate(async () => {
    try {
      await fetch("/api/v1/me", { credentials: "include" });
      return false;
    } catch {
      return true;
    }
  });
  expect(apiFailed).toBe(true);

  // The preview server has no /api proxy, so answer the reconnect refetch the way
  // Laravel would for a signed-out visitor. This keeps the guard assertion real
  // without depending on a running backend.
  await page.route("**/api/v1/me", (route) =>
    route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ message: "Unauthenticated." }),
    }),
  );
  await context.setOffline(false);
  await expect(page).toHaveURL(/\/login$/);
});

test("the reset page removes the worker and every cache without touching the site", async ({ page }) => {
  await page.goto("/home", { waitUntil: "networkidle" });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload({ waitUntil: "networkidle" });

  await page.goto("/sw-reset.html");
  await expect(page.getByRole("status")).toContainText(/Done\. Removed/);
  const after = await page.evaluate(async () => ({
    registrations: (await navigator.serviceWorker.getRegistrations()).length,
    caches: (await caches.keys()).length,
  }));
  expect(after.registrations).toBe(0);
  expect(after.caches).toBe(0);

  const normal = await page.goto("/");
  expect(normal?.status()).toBe(200);
  await expect(page.getByRole("link", { name: "Sign in" }).first()).toBeVisible();
});
