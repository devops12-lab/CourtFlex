/**
 * Films the real app for the Open Play videos: sharp screens plus a log of what the pointer did.
 * render.py adds the voice, the pointer, the highlights and the captions.
 *
 * Run it against a throwaway copy of CourtFlex that holds only demo-data.php, never real data:
 *   GUIDE_URL       where that copy runs, such as http://localhost:5191
 *   GUIDE_PASSWORD  the demo accounts' password
 *   GUIDE_OUT       folder for the film
 *   DRY=1           walks the script without filming
 *   FROM=5          with DRY, starts at that chapter
 */
import crypto from "node:crypto";
import fs from "node:fs";
import { chromium } from "@playwright/test";

const BASE = process.env.GUIDE_URL ?? "http://localhost:5191";
const PASSWORD = process.env.GUIDE_PASSWORD ?? "";
const OUT = process.env.GUIDE_OUT ?? "film";
const DRY = !!process.env.DRY;
const FROM = DRY ? Number(process.env.FROM ?? 1) : 1;
if (!/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(BASE)) throw new Error("Film a local copy only.");

const SCREENS = {
  desktop: { viewport: { width: 1440, height: 690 }, isMobile: false },
  phone: { viewport: { width: 390, height: 780 }, isMobile: true },
};
/** The film is 1920 wide, so a 1440 screen is taken at 4/3. */
const SCALE = 4 / 3;

const browser = await chromium.launch({ channel: "chrome", args: ["--hide-scrollbars"] });
const problems = new Set();

export const quiet = async (page, ms = 250) => {
  await page.waitForLoadState("networkidle", { timeout: DRY ? 900 : 2500 }).catch(() => {});
  await page.waitForTimeout(ms);
};

/** Someone on camera, signed in through the real sign-in page. */
export async function person(email, { screen = "desktop" } = {}) {
  const { viewport, isMobile } = SCREENS[screen];
  const context = await browser.newContext({
    baseURL: BASE,
    viewport,
    isMobile,
    hasTouch: isMobile,
    deviceScaleFactor: SCALE,
    serviceWorkers: "block",
    reducedMotion: "reduce",
    locale: "en-PH",
    timezoneId: "Asia/Manila",
    permissions: ["clipboard-read", "clipboard-write"],
  });
  context.setDefaultTimeout(25000);
  context.setDefaultNavigationTimeout(30000);
  // The question for new visitors and the install banner aren't part of the lesson.
  await context.addInitScript(() => {
    const everyone = Array.from({ length: 60 }, (_, id) => id + 1);
    const roles = ["owner", "staff", "organizer", "player", "admin"];
    const seen = everyone.flatMap((id) => roles.map((role) => `${id}:${role}`));
    localStorage.setItem("courtflex-open-play-guide", JSON.stringify(seen));
    localStorage.setItem("courtflex-page-guide", JSON.stringify(seen));
    localStorage.setItem("cf-install-alert-dismissed-at", String(Date.now()));
    // A picture taken while the page glides to the top comes out blank.
    const scroll = window.scrollTo.bind(window);
    window.scrollTo = (to, top) =>
      typeof to === "object" ? scroll({ ...to, behavior: "instant" }) : scroll(to, top);
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => problems.add(`${email}: ${e.message.slice(0, 200)}`));
  page.on("response", (r) => {
    if (r.status() >= 500) problems.add(`${email}: ${r.status()} ${r.url()}`);
  });
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL((url) => !url.pathname.includes("login"), { timeout: 20000 });
  await quiet(page);
  return page;
}

/** Everyone who isn't on camera uses the API with their own sign-in. */
export function api(token) {
  const call = (method) => async (path, body) => {
    const response = await fetch(`${BASE}/api/v1${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new Error(
        `${method} ${path}: ${response.status} ${json.message} ${JSON.stringify(json.errors ?? "")}`,
      );
    return json.data;
  };
  return { get: call("GET"), post: call("POST"), patch: call("PATCH"), put: call("PUT") };
}

/**
 * One film: chapters, each made of beats. A beat is a sentence or two and what happens on
 * screen while it's said.
 */
export function film(name, meta) {
  const dir = `${OUT}/${name}`;
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(`${dir}/check`, { recursive: true });
  const beats = [];
  let page, camera, beat, last;
  let frames = 0;
  let at = [meta.screen === "phone" ? 195 : 720, 400];

  const snap = async () => {
    const { data } = await camera.send("Page.captureScreenshot", {
      format: "jpeg",
      quality: 94,
      optimizeForSpeed: true,
    });
    const image = Buffer.from(data, "base64");
    const hash = crypto.createHash("md5").update(image).digest("hex");
    if (hash === last?.hash) return last.file;
    const file = `${String(frames++).padStart(5, "0")}.jpg`;
    fs.writeFileSync(`${dir}/${file}`, image);
    last = { hash, file };
    return file;
  };
  const log = (event) => {
    // Between beats, pages may change unseen.
    if (!DRY && beat) beat.events.push(event);
  };
  const still = async () => (DRY ? null : snap());

  /** Films the screen until it settles. */
  const watch = async (ms = 600) => {
    if (DRY) return quiet(page, 150);
    const seq = [];
    const began = Date.now();
    let then = began;
    let idleSince = 0;
    page
      .waitForLoadState("networkidle", { timeout: 2500 })
      .catch(() => {})
      .then(() => (idleSince = Date.now()));
    for (;;) {
      const file = await snap();
      const now = Date.now();
      seq.push([file, Math.min(now - then, 200) / 1000]);
      then = now;
      if ((now - began > ms && idleSince && now - idleSince > 300) || now - began > 4000) break;
    }
    log({ kind: "play", seq });
  };

  const scrollBy = async (distance) => {
    const from = await page.evaluate(() => {
      const inner = [...document.querySelectorAll("dialog[open], dialog[open] *")]
        .filter(
          (e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY),
        )
        .pop();
      window.__scroller = inner ?? document.scrollingElement;
      return window.__scroller.scrollTop;
    });
    const count = DRY ? 1 : Math.max(12, Math.min(30, Math.round(Math.abs(distance) / 24)));
    const seq = [];
    for (let i = 1; i <= count; i++) {
      const t = i / count;
      const eased = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
      await page.evaluate(
        (top) => window.__scroller.scrollTo({ top, behavior: "instant" }),
        from + distance * eased,
      );
      if (!DRY) seq.push([await snap(), 1 / 30]);
    }
    log({ kind: "play", seq });
  };

  /** Scrolls a thing into the comfortable middle when it isn't fully in view. */
  const show = async (target) => {
    await target.waitFor();
    let box = await target.boundingBox();
    const height = page.viewportSize().height;
    const [top, bottom] = [84, height - (meta.screen === "phone" ? 96 : 24)];
    if (box.y < top || box.y + box.height > bottom) {
      const room = bottom - top;
      const aim = box.height > room ? top + 10 : top + (room - box.height) * 0.4;
      await scrollBy(Math.round(box.y - aim));
      await page.waitForTimeout(80);
      box = await target.boundingBox();
    }
    return box;
  };

  const move = async (target) => {
    const box = await show(target);
    const to = [box.x + Math.min(box.width / 2, 240), box.y + Math.min(box.height / 2, 200)];
    log({ kind: "move", file: await still(), from: at, to });
    at = to;
    return box;
  };

  const ui = {
    show,
    move,
    watch,
    quiet: (ms) => quiet(page, ms),
    /** Points at something and rings it while it's explained. Several things take turns. */
    look: async (...targets) => {
      for (const target of targets) {
        await move(target);
        const b = await target.boundingBox();
        log({ kind: "ring", file: await still(), box: [b.x, b.y, b.width, b.height], at });
      }
    },
    /** `until`: what shows once the click has done its work. */
    click: async (target, ms, until) => {
      await move(target);
      log({ kind: "click", file: await still(), at });
      await target.click();
      await watch(ms);
      if (until) {
        await until.first().waitFor({ timeout: 15000 });
        await watch(300);
      }
    },
    type: async (target, text) => {
      await move(target);
      log({ kind: "click", file: await still(), at });
      await target.fill("");
      if (DRY) return target.fill(text);
      await target.click();
      const seq = [];
      for (const letter of text) {
        await page.keyboard.type(letter);
        seq.push([await snap(), 0.06]);
      }
      log({ kind: "play", seq });
    },
    pick: async (target, value) => {
      await move(target);
      log({ kind: "click", file: await still(), at });
      await target.selectOption(value);
      await watch(250);
    },
    top: async () => {
      const y = await page.evaluate(() => scrollY);
      if (y > 0) await scrollBy(-y);
    },
    go: async (url) => {
      await page.goto(url);
      await quiet(page, 700);
      log({ kind: "play", seq: [[await still(), 0.4]] });
    },
  };

  let chapter = "";
  return {
    ui,
    /** Whose screen is filmed from here on. */
    on: async (who, label) => {
      page = who;
      last = undefined;
      camera = await page.context().newCDPSession(page);
      meta.label = label;
    },
    chapter: (title) => {
      chapter = title;
      beats.push({ card: title });
    },
    beat: async (title, say, act = async () => {}) => {
      if (beats.filter((b) => b.card).length < FROM) return;
      beat = { chapter, title, say, label: meta.label, events: [] };
      try {
        await act(ui, page);
        log({ kind: "hold", file: await still() });
      } catch (error) {
        await page.screenshot({ path: `${dir}/check/FAILED.png` }).catch(() => {});
        console.log("FAILED", title, "|", error.message.split("\n").slice(0, 4).join(" | "));
        console.log((await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 1800));
        throw error;
      }
      beats.push(beat);
      beat = undefined;
      const number = String(beats.length).padStart(3, "0");
      if (DRY)
        await page.screenshot({
          path: `${dir}/check/${number}.jpg`,
          type: "jpeg",
          quality: 55,
          scale: "css",
        });
      console.log(number, title);
    },
    save: async () => {
      fs.writeFileSync(`${dir}/film.json`, JSON.stringify({ name, ...meta, scale: SCALE, beats }));
      console.log("problems:", [...problems]);
      await browser.close();
    },
  };
}
