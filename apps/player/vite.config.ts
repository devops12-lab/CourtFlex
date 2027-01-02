import { createHash } from "node:crypto";
import { createReadStream, existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import type { ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";

const appRoot = dirname(fileURLToPath(import.meta.url));

/**
 * Install-dialog screenshots live in `public/`, so the build cannot hash their names.
 * They are still served with a one-year immutable cache, so the manifest points at a
 * content hash: re-running `pnpm pwa:assets` produces a new URL, never stale bytes.
 */
function screenshotUrl(file: string): string {
  const bytes = readFileSync(join(appRoot, "public", "screenshots", `${file}.png`));
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 10);
  return `/screenshots/${file}.png?v=${hash}`;
}

/**
 * `/icons/` is served with a one-year immutable cache in nginx, so append a
 * content hash to every manifest icon URL; regenerating from `logo/courtflexnew/courtflex-app-icon.webp`
 * immediately busts stale OS/browser icon caches.
 */
function iconUrl(file: string): string {
  const bytes = readFileSync(join(appRoot, "public", "icons", `${file}.png`));
  const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 10);
  return `/icons/${file}.png?v=${hash}`;
}

/**
 * `vite preview` serves everything with a 4-hour `max-age`, which stalls service
 * worker updates: the browser keeps the old worker (and so the old app shell) for
 * hours and never offers "Update now". Production rules in PWA.md ask for
 * `no-cache` on the worker, so the preview server that backs the tunnel sends it
 * itself (the static middleware would otherwise overwrite the header).
 */
function revalidatedWorker(): Plugin {
  return {
    name: "courtflex-preview-worker-no-cache",
    configureServer(server) {
      const distManifest = join(appRoot, "dist", "manifest.webmanifest");
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? "/").split("?")[0] ?? "/";
        if (path !== "/manifest.webmanifest") return next();
        res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
        if (existsSync(distManifest)) {
          createReadStream(distManifest).pipe(res);
          return;
        }
        res.end(
          JSON.stringify({
            id: "/",
            name: "CourtFlex",
            short_name: "CourtFlex",
            start_url: "/login",
            scope: "/",
            display: "standalone",
            theme_color: "#0f172a",
            background_color: "#0f172a",
          }),
        );
      });
    },
    configurePreviewServer(server) {
      const root = join(appRoot, "dist");
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? "/").split("?")[0] ?? "/";
        const isWorker = path === "/sw.js" || /^\/workbox-.*\.js$/.test(path);
        const isManifest = path === "/manifest.webmanifest";
        if (!isWorker && !isManifest) return next();
        const file = join(root, path);
        if (!existsSync(file)) return next();
        res.setHeader(
          "Content-Type",
          isManifest ? "application/manifest+json; charset=utf-8" : "text/javascript; charset=utf-8",
        );
        if (isWorker) res.setHeader("Service-Worker-Allowed", "/");
        // `no-store` as well as `no-cache`: Cloudflare's zone cache otherwise
        // replaces this with a 4-hour browser TTL and updates stall for hours.
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
        createReadStream(file).pipe(res);
      });
    },
  };
}

/**
 * `/owner`, `/staff` and `/admin` without the trailing slash: the portal dev
 * servers only answer under `/owner/` and so on, so send people there, as
 * production nginx does (`deploy/nginx/default.conf`).
 */
function portalTrailingSlash(): Plugin {
  const redirect = (req: { url?: string }, res: ServerResponse, next: () => void) => {
    const [path, query] = (req.url ?? "").split("?");
    if (path === "/owner" || path === "/staff" || path === "/admin") {
      res.statusCode = 301;
      res.setHeader("Location", `${path}/${query ? `?${query}` : ""}`);
      res.end();
      return;
    }
    next();
  };
  return {
    name: "courtflex-portal-trailing-slash",
    configureServer: (server) => void server.middlewares.use(redirect),
    configurePreviewServer: (server) => void server.middlewares.use(redirect),
  };
}

export default defineConfig({
  envDir: "../..",
  plugins: [
    react(),
    tailwindcss(),
    revalidatedWorker(),
    portalTrailingSlash(),
    // Blueprint §10.2.5–10.2.6: installable, but never required; caches the app shell only.
    VitePWA({
      registerType: "prompt",
      injectRegister: false,
      // The globs below already include the manifest icons; letting the plugin add them
      // too duplicates every icon in the precache manifest.
      includeManifestIcons: false,
      // Emergency release switch: `PWA_DISABLED=true pnpm build` ships a service worker
      // that unregisters itself and clears its caches. The normal site keeps working.
      selfDestroying: process.env.PWA_DISABLED === "true",
      // No `includeAssets`: the globs below already pick up favicon, icons and the
      // splash logo, and listing them twice duplicated entries in the precache manifest.
      manifest: {
        // A stable identity keeps the installed app the same app even if start_url changes later.
        id: "/",
        name: "CourtFlex",
        short_name: "CourtFlex",
        description: "Find courts, join open play and play with your club.",
        // Installed app opens on sign-in; a signed-in player is sent on to their home.
        start_url: "/login",
        scope: "/",
        display: "standalone",
        display_override: ["window-controls-overlay", "standalone", "minimal-ui"],
        launch_handler: { client_mode: ["navigate-existing", "auto"] },
        prefer_related_applications: false,
        // `any`: tablets and installed desktop windows must not be locked to portrait.
        orientation: "any",
        theme_color: "#0f172a",
        background_color: "#0f172a",
        lang: "en",
        dir: "ltr",
        categories: ["sports", "lifestyle"],
        icons: [
          { src: iconUrl("icon-96"), sizes: "96x96", type: "image/png", purpose: "any" },
          { src: iconUrl("icon-144"), sizes: "144x144", type: "image/png", purpose: "any" },
          { src: iconUrl("icon-192"), sizes: "192x192", type: "image/png", purpose: "any" },
          { src: iconUrl("icon-384"), sizes: "384x384", type: "image/png", purpose: "any" },
          { src: iconUrl("icon-512"), sizes: "512x512", type: "image/png", purpose: "any" },
          // Maskable at every size, not just 512: Android picks the maskable icon nearest
          // the splash/launcher size it needs, and a size it considers too far away makes
          // it fall back to a non-maskable icon, which Android then pads with a white plate.
          { src: iconUrl("icon-maskable-96"), sizes: "96x96", type: "image/png", purpose: "maskable" },
          { src: iconUrl("icon-maskable-144"), sizes: "144x144", type: "image/png", purpose: "maskable" },
          { src: iconUrl("icon-maskable-192"), sizes: "192x192", type: "image/png", purpose: "maskable" },
          { src: iconUrl("icon-maskable-384"), sizes: "384x384", type: "image/png", purpose: "maskable" },
          { src: iconUrl("icon-maskable-512"), sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
        // Long-press shortcuts on the installed app icon.
        shortcuts: [
          {
            name: "Home",
            short_name: "Home",
            url: "/home",
            icons: [{ src: iconUrl("icon-192"), sizes: "192x192", type: "image/png" }],
          },
          {
            name: "Find courts",
            short_name: "Courts",
            url: "/courts",
            icons: [{ src: iconUrl("icon-192"), sizes: "192x192", type: "image/png" }],
          },
          {
            name: "My bookings",
            short_name: "Bookings",
            url: "/bookings",
            icons: [{ src: iconUrl("icon-192"), sizes: "192x192", type: "image/png" }],
          },
        ],
        // Shown in the richer install dialog on Android and desktop Chrome.
        // A manifest is static, so it cannot pick a theme: both sets are listed and
        // the dialog shows them in order, dark first (the app default). The theme
        // is in every filename because these are cached immutable for a year.
        screenshots: [
          {
            src: screenshotUrl("home-phone-dark"),
            sizes: "780x1688",
            type: "image/png",
            form_factor: "narrow",
            label: "The player home screen",
          },
          {
            src: screenshotUrl("home-phone-light"),
            sizes: "780x1688",
            type: "image/png",
            form_factor: "narrow",
            label: "The player home screen in light mode",
          },
          {
            src: screenshotUrl("courts-wide-dark"),
            sizes: "1280x800",
            type: "image/png",
            form_factor: "wide",
            label: "Finding a court",
          },
          {
            src: screenshotUrl("courts-wide-light"),
            sizes: "1280x800",
            type: "image/png",
            form_factor: "wide",
            label: "Finding a court in light mode",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,webp,ico,woff2}"],
        globIgnores: [
          // Big map chunks stay out of the precache.
          "**/VenueMap-*",
          "**/maplibre-gl-worker-*",
          // Install UI screenshots and iOS launch images are fetched on demand, not stored on install.
          "**/screenshots/**",
          "**/splash/**",
        ],
        navigateFallback: "/index.html",
        // The owner portal, admin and session endpoints are outside this app: never answer them from this cache.
        navigateFallbackDenylist: [
          /^\/api\//,
          /^\/sanctum(\/|$)/,
          /^\/storage(\/|$)/,
          /^\/owner(\/|$)/,
          /^\/staff(\/|$)/,
          /^\/admin(\/|$)/,
          /^\/robots\.txt$/,
          /^\/sitemap\.xml$/,
          /^\/llms\.txt$/,
        ],
        // Never cache /api/* responses via HTTP SW cache (handled via Network First + IndexedDB in @courtflex/api).
        // Static uploaded venue/court images use StaleWhileRevalidate with a strict entry cap.
        // Sub-app shells (/owner, /staff, /admin) and their hashed assets are cached so all portals work offline.
        runtimeCaching: [
          {
            urlPattern: ({ url, request }) =>
              request.mode === "navigate" && /^\/(owner|staff|admin)(\/|$)/.test(url.pathname),
            handler: "NetworkFirst",
            options: {
              cacheName: "courtflex-portal-shells-v1",
              networkTimeoutSeconds: 3,
              expiration: {
                maxEntries: 20,
                maxAgeSeconds: 14 * 24 * 60 * 60,
              },
              plugins: [
                {
                  // Each portal is one app: a page never opened online still opens offline from
                  // any saved page of the same portal, and the app shows the right screen itself.
                  // Runs inside the service worker, so it can only use what is written here.
                  handlerDidError: async ({ request }: { request: Request }) => {
                    const portal = new URL(request.url).pathname.split("/")[1];
                    const cache = await caches.open("courtflex-portal-shells-v1");
                    const saved = (await cache.keys()).find((key) => {
                      const path = new URL(key.url).pathname;
                      return path === `/${portal}` || path.startsWith(`/${portal}/`);
                    });
                    return saved ? cache.match(saved) : undefined;
                  },
                },
              ],
            },
          },
          {
            urlPattern: ({ url }) => /^\/(owner|staff|admin)\/assets\//.test(url.pathname),
            handler: "CacheFirst",
            options: {
              cacheName: "courtflex-portal-assets-v1",
              expiration: {
                // Three portals, each split into one file per page, across a few releases.
                maxEntries: 600,
                maxAgeSeconds: 30 * 24 * 60 * 60,
              },
              plugins: [
                {
                  // A server that answers a missing file with the app's page must not have
                  // that page kept as if it were the file.
                  cacheWillUpdate: async ({ response }: { response: Response }) =>
                    response.status === 200 &&
                    !(response.headers.get("content-type") ?? "").includes("text/html")
                      ? response
                      : null,
                },
              ],
            },
          },
          {
            // Same-origin only: media URLs can point at the API host (for example
            // https://api.courtflex.online/storage/...), and the worker's CSP blocks
            // cross-origin fetches. Let the browser load those images directly.
            urlPattern: ({ url, request }) =>
              url.origin === self.location.origin &&
              url.pathname.startsWith("/storage/") &&
              request.destination === "image",
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "courtflex-static-media-v1",
              expiration: {
                maxEntries: 80,
                maxAgeSeconds: 7 * 24 * 60 * 60,
              },
            },
          },
        ],
        // Take control on activation so "Update now" can reload into the new worker.
        // Waiting is still explicit: the worker only activates after the user accepts.
        clientsClaim: true,
        // Drop caches from older releases instead of leaving stale assets on devices.
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 3_000_000,
      },
      devOptions: { enabled: process.env.VITE_PWA_DEV === "true" },
    }),
  ],
  preview: {
    // `vite preview` is the only place the service worker runs locally. Allow HTTPS
    // tunnels (Cloudflare quick tunnels) so the installable build can be tested on a phone.
    allowedHosts: [".trycloudflare.com", "boardease.online", "localhost", "127.0.0.1"],
    // The build calls the API on its own origin (`/api/v1`), so the preview server
    // needs the same proxy the dev server has; otherwise the served build has no backend.
    proxy: {
      "/api": { target: "http://127.0.0.1:8000" },
      "/api/v1": { target: "http://127.0.0.1:8000" },
      "/sanctum": { target: "http://127.0.0.1:8000" },
      "/storage": { target: "http://127.0.0.1:8000" },
      "/sysadmin": { target: "http://127.0.0.1:8000" },
      // The portals are separate apps, not part of this build; a player rebuild also empties
      // `dist/owner` and `dist/admin`, so keep them served by their own dev servers on the
      // same host, exactly like `server.proxy` does. The owner portal is mounted twice:
      // /owner for owners and managers, /staff for the rest of a venue's staff.
      "/owner": { target: "http://127.0.0.1:5173", ws: true },
      "/staff": { target: "http://127.0.0.1:5176", ws: true },
      "/admin": { target: "http://127.0.0.1:5175", ws: true },
    },
  },
  server: {
    // 127.0.0.1 explicitly: plain "localhost" can end up IPv6-only, and then 127.0.0.1 doesn't answer.
    // Browsers still reach it at http://localhost:5174.
    host: "127.0.0.1",
    port: 5174,
    strictPort: true,
    allowedHosts: ["boardease.online", "localhost", "127.0.0.1"],
    // One address for everyone: /owner is the owner portal's dev server (apps/portal),
    // /admin the Super Admin portal's (apps/admin).
    proxy: {
      "/owner": { target: "http://127.0.0.1:5173", ws: true },
      "/staff": { target: "http://127.0.0.1:5176", ws: true },
      "/admin": { target: "http://127.0.0.1:5175", ws: true },
      // Laravel API (backend/): proxied so the browser sees one origin, which
      // keeps Sanctum's session and CSRF cookies working without CORS.
      "/api": { target: "http://127.0.0.1:8000" },
      "/api/v1": { target: "http://127.0.0.1:8000" },
      "/sanctum": { target: "http://127.0.0.1:8000" },
      "/storage": { target: "http://127.0.0.1:8000" },
      "/sysadmin": { target: "http://127.0.0.1:8000" },
    },
  },
});
