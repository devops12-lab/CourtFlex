import { chromium } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

/**
 * Regenerates the installable assets that are not hand-drawn:
 * smaller PWA icons, the two manifest screenshots and the iOS launch images.
 *
 * Run it while the player app and API are running:
 *   pnpm --filter @courtflex/player pwa:assets
 *
 * Override the seeded account or address with PWA_BASE_URL, PWA_EMAIL and PWA_PASSWORD.
 * The screenshots are taken from the real app; the icons and launch images are rendered
 * from the existing 512px icon and brand logo, so they stay on-brand.
 *
 * Launch images come in two sets: the night court (splash/) and daylight
 * (splash/light/). index.html links the daylight ones behind
 * `(prefers-color-scheme: light)`, so an installed app in light mode does not
 * open on a dark screen.
 *
 * The manifest screenshots come in the same two sets (`-dark` / `-light` suffix). The
 * manifest cannot pick one by theme — a manifest is static — so both are listed
 * and the install dialog shows them in order, dark first. Both names carry the theme
 * because these files are served with a one-year immutable cache: a re-shot image
 * needs a new URL, not just new bytes.
 */

const here = dirname(fileURLToPath(import.meta.url));
const publicDir = join(here, "..", "public");
const base = process.env.PWA_BASE_URL ?? "http://localhost:5174";
const email = process.env.PWA_EMAIL ?? "player@courtflex.test";
const password = process.env.PWA_PASSWORD ?? "Password123!";

const iconSource = join(publicDir, "icons", "icon-512.png");
const maskableSource = join(publicDir, "icons", "icon-maskable-512.png");
const logoSource = join(publicDir, "brand", "logo.webp");
const logoLightSource = join(publicDir, "brand", "logo-light.webp");

const NIGHT = "#001321";
const DAY = "#f4f6f9";

const dataUri = (buffer, mime) => `data:${mime};base64,${buffer.toString("base64")}`;

const browser = await chromium.launch({ channel: "chrome" });

async function writeIcon(size) {
  const context = await browser.newContext({
    viewport: { width: size, height: size },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const source = dataUri(await readFile(iconSource), "image/png");
  await page.setContent(
    `<style>html,body{margin:0;background:${NIGHT}}img{display:block;width:${size}px;height:${size}px}</style><img src="${source}" alt="">`,
    { waitUntil: "load" },
  );
  await page.screenshot({
    path: join(publicDir, "icons", `icon-${size}.png`),
    omitBackground: false,
  });
  await context.close();
}

/** Smaller maskable icons, so Android has a maskable candidate near every size it asks for. */
async function writeMaskable(size) {
  const context = await browser.newContext({
    viewport: { width: size, height: size },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  const source = dataUri(await readFile(maskableSource), "image/png");
  await page.setContent(
    `<style>html,body{margin:0;background:${NIGHT}}img{display:block;width:${size}px;height:${size}px}</style><img src="${source}" alt="">`,
    { waitUntil: "load" },
  );
  await page.screenshot({
    path: join(publicDir, "icons", `icon-maskable-${size}.png`),
    omitBackground: false,
  });
  await context.close();
}

const launches = [
  // CSS width, CSS height, device pixel ratio
  // iPhones, portrait
  [320, 568, 2],
  [375, 667, 2],
  [375, 812, 3],
  [390, 844, 3],
  [393, 852, 3],
  [402, 874, 3], // 16 Pro, 17, 17 Pro
  [414, 736, 3],
  [414, 896, 2],
  [414, 896, 3],
  [420, 912, 3], // iPhone Air
  [428, 926, 3],
  [430, 932, 3],
  [440, 956, 3], // 16 Pro Max, 17 Pro Max
  // iPads, portrait
  [744, 1133, 2], // mini 6/7
  [768, 1024, 2],
  [810, 1080, 2],
  [820, 1180, 2], // iPad 10/11, Air 11
  [834, 1112, 2],
  [834, 1194, 2],
  [834, 1210, 2], // Pro 11 (M4)
  [1024, 1366, 2],
  [1032, 1376, 2], // Pro 13 (M4)
  // iPads, landscape
  [1080, 810, 2],
  [1024, 768, 2],
  [1112, 834, 2],
  [1133, 744, 2],
  [1180, 820, 2],
  [1194, 834, 2],
  [1210, 834, 2],
  [1366, 1024, 2],
  [1376, 1032, 2],
];

async function writeLaunchImage(width, height, dpr, theme = "dark") {
  const light = theme === "light";
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: dpr,
  });
  const page = await context.newPage();
  const logoPath = light ? logoLightSource : logoSource;
  const logo = dataUri(await readFile(logoPath), "image/webp");
  const glow = light
    ? "radial-gradient(58% 44% at 50% 42%, rgb(0 128 90 / 0.10), transparent 72%), radial-gradient(38% 26% at 50% 54%, rgb(242 183 5 / 0.16), transparent 78%)"
    : "radial-gradient(58% 44% at 50% 42%, rgb(18 57 90 / 0.72), transparent 72%), radial-gradient(38% 26% at 50% 54%, rgb(252 191 14 / 0.08), transparent 78%)";
  const backdrop = light ? DAY : NIGHT;
  await page.setContent(
    `<!doctype html><html><head><style>
      html,body{margin:0;height:100%;background:${backdrop}}
      body{
        display:grid;place-items:center;
        background:
          ${glow},
          ${backdrop};
      }
      img{display:block;width:min(46vw,${Math.round(Math.min(width, height) * 0.46)}px);height:auto}
    </style></head><body><img src="${logo}" alt=""></body></html>`,
    { waitUntil: "load" },
  );
  const name = `apple-splash-${width * dpr}x${height * dpr}.png`;
  const dir = light ? join(publicDir, "splash", "light") : join(publicDir, "splash");
  await mkdir(dir, { recursive: true });
  await page.screenshot({ path: join(dir, name) });
  await context.close();
}

async function signIn(page) {
  await page.goto(`${base}/login`, { waitUntil: "domcontentloaded" });
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30_000 });
  await page.waitForTimeout(1_200);
}

/**
 * One phone shot of the home screen and one wide shot of court search, in `theme`.
 * The theme is seeded before the first paint, exactly like a returning visitor.
 */
async function captureScreenshots(theme) {
  const suffix = `-${theme}`;

  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    colorScheme: theme,
  });
  await phone.addInitScript((mode) => localStorage.setItem("cf-theme-mode", mode), theme);
  const phonePage = await phone.newPage();
  await signIn(phonePage);
  await phonePage.goto(`${base}/home`, { waitUntil: "domcontentloaded" });
  await phonePage.waitForSelector("h1", { timeout: 30_000 });
  await phonePage.waitForTimeout(1_500);
  await phonePage.screenshot({
    path: join(publicDir, "screenshots", `home-phone${suffix}.png`),
  });
  await phone.close();

  const wide = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    colorScheme: theme,
  });
  await wide.addInitScript((mode) => localStorage.setItem("cf-theme-mode", mode), theme);
  const widePage = await wide.newPage();
  await signIn(widePage);
  await widePage.goto(`${base}/courts`, { waitUntil: "domcontentloaded" });
  await widePage.waitForSelector("h1", { timeout: 30_000 });
  await widePage.waitForTimeout(1_500);
  await widePage.screenshot({
    path: join(publicDir, "screenshots", `courts-wide${suffix}.png`),
  });
  await wide.close();
}

async function writeScreenshots() {
  for (const theme of ["dark", "light"]) await captureScreenshots(theme);
}

await mkdir(join(publicDir, "screenshots"), { recursive: true });
await mkdir(join(publicDir, "splash"), { recursive: true });

// `PWA_ASSETS=icons,splash` regenerates only those steps. Screenshots need a running app.
const only = process.env.PWA_ASSETS?.split(",").map((s) => s.trim());
const wants = (step) => !only || only.includes(step);

if (wants("icons")) {
  for (const size of [96, 144, 384]) await writeIcon(size);
  for (const size of [96, 144, 192, 384]) await writeMaskable(size);
}
if (wants("splash")) {
  for (const [width, height, dpr] of launches) await writeLaunchImage(width, height, dpr);
  for (const [width, height, dpr] of launches) await writeLaunchImage(width, height, dpr, "light");
}
if (wants("screenshots")) await writeScreenshots();

await browser.close();

console.log(
  `Wrote ${only ? only.join(", ") : `icons, ${launches.length * 2} iOS launch images and 4 screenshots`}.`,
);
