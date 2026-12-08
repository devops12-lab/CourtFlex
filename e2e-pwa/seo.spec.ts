import { readFile } from "node:fs/promises";
import { normalize } from "node:path";
import { expect, test } from "@playwright/test";

const PUBLIC_ROUTES = [
  { path: "/", canonical: "https://courtflex.online/" },
  { path: "/courts", canonical: "https://courtflex.online/courts" },
  { path: "/sessions", canonical: "https://courtflex.online/sessions" },
  { path: "/tournaments", canonical: "https://courtflex.online/tournaments" },
  { path: "/rankings", canonical: "https://courtflex.online/rankings" },
  { path: "/join", canonical: "https://courtflex.online/join" },
  { path: "/join/owner", canonical: "https://courtflex.online/join/owner" },
  { path: "/join/organizer", canonical: "https://courtflex.online/join/organizer" },
] as const;

test("robots.txt, sitemap.xml, llms.txt, and og-image.png are served and valid", async ({ request }) => {
  const robotsRes = await request.get("/robots.txt");
  expect(robotsRes.ok()).toBe(true);
  const robots = await robotsRes.text();
  expect(robots).toContain("Allow: /");
  expect(robots).toContain("Disallow: /admin/");
  expect(robots).toContain("Disallow: /owner/");
  expect(robots).toContain("Disallow: /staff/");
  expect(robots).toContain("Disallow: /organizer/");
  expect(robots).toContain("Disallow: /api/");
  expect(robots).toContain("Sitemap: https://courtflex.online/sitemap.xml");

  const sitemapRes = await request.get("/sitemap.xml");
  expect(sitemapRes.ok()).toBe(true);
  const sitemap = await sitemapRes.text();
  expect(sitemap).toContain("<urlset");
  for (const r of PUBLIC_ROUTES) {
    expect(sitemap, `sitemap includes ${r.canonical}`).toContain(`<loc>${r.canonical}</loc>`);
  }
  for (const forbidden of ["/login", "/register", "/admin", "/owner", "/staff", "/organizer", "/home", "/me"]) {
    expect(sitemap, `sitemap excludes ${forbidden}`).not.toContain(`https://courtflex.online${forbidden}<`);
  }

  const llmsRes = await request.get("/llms.txt");
  expect(llmsRes.ok()).toBe(true);
  const llms = await llmsRes.text();
  expect(llms).toContain("# CourtFlex");
  expect(llms).toContain("https://courtflex.online/");

  const ogRes = await request.get("/og-image.png");
  expect(ogRes.ok()).toBe(true);
  expect(ogRes.headers()["content-type"]).toContain("image/png");
});

test("every public route has unique title, description, single canonical, OG, Twitter, and valid JSON-LD", async ({
  page,
}) => {
  const seenTitles = new Set<string>();

  for (const route of PUBLIC_ROUTES) {
    await page.goto(route.path, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      (expected) => document.querySelector('link[rel="canonical"]')?.getAttribute("href") === expected,
      route.canonical,
    );

    const meta = await page.evaluate(() => {
      const canonicals = Array.from(document.querySelectorAll('link[rel="canonical"]')).map((l) =>
        l.getAttribute("href"),
      );
      const getMeta = (sel: string) => document.querySelector(sel)?.getAttribute("content") ?? "";
      const ldRaw = Array.from(document.querySelectorAll('script[type="application/ld+json"]')).map(
        (s) => s.textContent ?? "",
      );
      return {
        title: document.title,
        description: getMeta('meta[name="description"]'),
        robots: getMeta('meta[name="robots"]'),
        canonicals,
        ogTitle: getMeta('meta[property="og:title"]'),
        ogDesc: getMeta('meta[property="og:description"]'),
        ogImage: getMeta('meta[property="og:image"]'),
        twitterCard: getMeta('meta[name="twitter:card"]'),
        ldRaw,
      };
    });

    expect(meta.title, `${route.path} title`).toContain("CourtFlex");
    expect(seenTitles.has(meta.title), `${route.path} title is unique: ${meta.title}`).toBe(false);
    seenTitles.add(meta.title);

    expect(meta.description.length, `${route.path} description`).toBeGreaterThan(40);
    expect(meta.robots, `${route.path} robots`).toBe("index, follow");
    expect(meta.canonicals, `${route.path} single canonical`).toEqual([route.canonical]);
    expect(meta.ogTitle, `${route.path} og:title`).toBe(meta.title);
    expect(meta.ogDesc.length, `${route.path} og:description`).toBeGreaterThan(40);
    expect(meta.ogImage, `${route.path} og:image`).toContain("https://courtflex.online/");
    expect(meta.twitterCard, `${route.path} twitter:card`).toBe("summary_large_image");
    expect(meta.ldRaw.length, `${route.path} JSON-LD present`).toBeGreaterThan(0);

    for (const raw of meta.ldRaw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      expect(parsed["@context"]).toBe("https://schema.org");
    }
  }
});

test("auth routes and protected portal shells enforce noindex, nofollow", async ({ page }) => {
  for (const path of ["/login", "/register", "/forgot-password"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      () => document.querySelector('meta[name="robots"]')?.getAttribute("content") === "noindex, nofollow",
    );
    const robots = await page.locator('meta[name="robots"]').getAttribute("content");
    expect(robots, `${path} noindex`).toBe("noindex, nofollow");
  }

  for (const file of [normalize("apps/portal/index.html"), normalize("apps/admin/index.html")]) {
    const html = await readFile(file, "utf8");
    expect(html, `${file} static noindex`).toContain('<meta name="robots" content="noindex, nofollow" />');
  }
});

test("landing page renders crawlable H1 and AEO FAQ section on mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("h1").first()).toBeVisible();
  await expect(page.locator("#faq")).toBeVisible();
  await expect(page.locator("#faq dt").first()).toContainText("What is CourtFlex?");
});
