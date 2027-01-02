import { loadAllPages } from "./portal-pages";

type Portal = "owner" | "staff" | "admin";

/** The portal this tab runs, once it started saving itself. */
let current: Portal | null = null;

/**
 * Cache names the service worker uses for the owner, staff and Admin portals.
 * They must match `runtimeCaching` in apps/player/vite.config.ts.
 */
const SHELL_CACHE = "courtflex-portal-shells-v1";
const ASSET_CACHE = "courtflex-portal-assets-v1";

/**
 * Downloads the pages nobody opened yet, then saves this portal's page and all
 * its scripts and styles, so every page opens offline next time. The service worker normally saves them as they load, but
 * not on the very first visit, which happens before it takes control. Runs only
 * online, after the page has loaded, and never throws: offline support must not
 * break the portal.
 */
export async function keepPortalOffline(portal: Portal): Promise<void> {
  current = portal;
  if (!navigator.onLine) return;
  // Browsers list only the first 250 files by default, and the list below needs them all.
  performance.setResourceTimingBufferSize?.(2000);
  await loadAllPages({ background: true });
  await saveFiles(portal);
}

/**
 * The same for "Prepare for offline use", without waiting for a quiet moment.
 * Returns how many pages couldn't be downloaded. The player app saves its own
 * pages, so there it has nothing to do.
 */
export async function savePortalPages(): Promise<{ failed: number }> {
  if (current === null) return { failed: 0 };
  const result = await loadAllPages({ background: false });
  await saveFiles(current);
  return result;
}

async function saveFiles(portal: Portal): Promise<void> {
  if (!("caches" in window)) return;

  try {
    const shells = await caches.open(SHELL_CACHE);
    const shellUrl = new URL(`/${portal}/`, window.location.origin).href;
    const shell = await fetch(shellUrl, { credentials: "same-origin", cache: "no-cache" });
    if (shell.ok && (shell.headers.get("content-type") ?? "").includes("text/html")) {
      await shells.put(shellUrl, shell);
    }

    const prefix = `/${portal}/assets/`;
    const loaded = performance
      .getEntriesByType("resource")
      .map((entry) => entry.name)
      .filter(
        (url) => new URL(url).origin === window.location.origin && new URL(url).pathname.startsWith(prefix),
      );
    const assets = await caches.open(ASSET_CACHE);
    const missing: string[] = [];
    for (const url of new Set(loaded)) {
      if (!(await assets.match(url))) missing.push(url);
    }
    // Hashed file names never change content, so each is fetched once.
    await Promise.all(missing.map((url) => saveFile(assets, url).catch(() => undefined)));
  } catch {
    // Storage full or blocked: the portal still works online.
  }
}

async function saveFile(assets: Cache, url: string): Promise<void> {
  const file = await fetch(url);
  // A web page in place of a script means the file is gone from the server.
  if (!file.ok || (file.headers.get("content-type") ?? "").includes("text/html")) return;
  await assets.put(url, file);
}
