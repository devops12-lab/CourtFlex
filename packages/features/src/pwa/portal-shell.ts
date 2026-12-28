/**
 * Cache names the service worker uses for the owner, staff and Admin portals.
 * They must match `runtimeCaching` in apps/player/vite.config.ts.
 */
const SHELL_CACHE = "courtflex-portal-shells-v1";
const ASSET_CACHE = "courtflex-portal-assets-v1";

/**
 * Saves this portal's page and the scripts and styles it loaded, so it opens
 * offline next time. The service worker normally saves them as they load, but
 * not on the very first visit, which happens before it takes control. Runs only
 * online, after the page has loaded, and never throws: offline support must not
 * break the portal.
 */
export async function keepPortalOffline(portal: "owner" | "staff" | "admin"): Promise<void> {
  if (typeof window === "undefined" || !("caches" in window) || !navigator.onLine) return;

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
    await Promise.all(missing.map((url) => assets.add(url).catch(() => undefined)));
  } catch {
    // Storage full or blocked: the portal still works online.
  }
}
