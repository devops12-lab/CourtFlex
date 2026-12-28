import { createServer, type Server } from "node:http";
import { cp, readFile, stat, writeFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { expect, test } from "@playwright/test";

const port = 4181;
const dist = normalize("apps/player/dist");
let root = dist;
let server: Server | undefined;

const mime: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

test.beforeAll(async ({ browserName: _browserName }, testInfo) => {
  const next = testInfo.outputPath("dist-b");
  await cp(dist, next, { recursive: true });
  const index = await readFile(join(next, "index.html"), "utf8");
  await writeFile(
    join(next, "index.html"),
    index.replace(/<title>[^<]*<\/title>/, "<title>CourtFlex B</title>"),
  );

  const sw = await readFile(join(next, "sw.js"), "utf8");
  const versioned = sw.replace(
    /index\.html",revision:"[a-f0-9]+"/,
    'index.html",revision:"updatecheckb00000000000000000000000"',
  );
  await writeFile(join(next, "sw.js"), `${versioned}\n// update spec B\n`);

  server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    if (url.pathname === "/__swap") {
      root = next;
      res.writeHead(204);
      res.end();
      return;
    }
    let file = join(root, url.pathname);
    try {
      if (!(await stat(file)).isFile()) throw new Error("directory");
    } catch {
      file = join(root, "index.html");
    }
    try {
      res.writeHead(200, {
        "content-type": mime[extname(file)] ?? "application/octet-stream",
        "service-worker-allowed": "/",
        "cache-control": "no-cache",
      });
      res.end(await readFile(file));
    } catch {
      res.writeHead(404);
      res.end("Not found");
    }
  });
  await new Promise<void>((resolve) => server.listen(port, "127.0.0.1", resolve));
});

test.afterAll(async () => {
  await new Promise<void>((resolve) => server?.close(() => resolve()));
});

test("Update now activates the waiting worker and reloads the new build", async ({ page }) => {
  await page.goto(`http://localhost:${port}/home`, { waitUntil: "networkidle" });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload({ waitUntil: "networkidle" });
  expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  await page.request.get(`http://localhost:${port}/__swap`);

  // The automatic poll must detect the new build and show "Update now" within 1–5 seconds
  // without requiring a manual registration.update() call or page reload.
  await expect(page.getByText("A new version of CourtFlex is ready.")).toBeVisible({ timeout: 5_000 });
  await expect(page.getByRole("button", { name: "Update now" })).toBeVisible({ timeout: 5_000 });
  await page.getByRole("button", { name: "Update now" }).click();
  await expect.poll(() => page.title()).toBe("CourtFlex B");
  expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
});
