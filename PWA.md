# CourtFlex PWA — Production Hardening Plan

**Objective:** take the existing CourtFlex player app to a production-ready, installable,
mobile-first Progressive Web App without rebuilding or replacing any existing feature,
API, database table, authentication flow or permission rule.

**Status:** Phases 1–7 and 9 complete; Phase 8 complete except the pre-existing stale e2e fixtures and real-device checks
**Last updated:** 2026-11-11
**Owner:** Buffy (implementation) / CourtFlex product owner (approval)
**Rule:** update the checkboxes and the Progress log in this file at the end of every phase.
Do not mark a task `[x]` until its verification step in § F has been run.

---

## A. Architecture snapshot (as inspected)

| Layer | What exists | Where |
|---|---|---|
| Workspace | pnpm workspace, TypeScript strict, ESLint, Prettier, Vitest, Playwright | root `package.json`, `pnpm-workspace.yaml`, `eslint.config.js` |
| Player app | React 19 + Vite 8 + React Router 8 + TanStack Query 5 + Tailwind 4, `vite-plugin-pwa` 2 (Workbox 7), MapLibre 6, Lucide | `apps/player` |
| Owner portal | Separate React + Vite app served under `/owner/` | `apps/portal` |
| Super Admin | Separate React + Vite app served under `/admin/` | `apps/admin` |
| Shared packages | Design system, feature screens, typed API client, test mocks | `packages/ui`, `packages/features`, `packages/api`, `packages/mocks` |
| Backend | Laravel API (`/api/v1`), Sanctum stateful SPA cookie auth + CSRF | `backend` |
| Roles | Player, venue owner/manager/staff, community club owner/admin, Super Admin | `backend/app/Models`, `packages/api` |
| Deploy shape | One site: player at `dist/`, owner in `dist/owner`, admin in `dist/admin` | root `build` script, `README.md` |

Verified routes include public discovery (`/`, `/courts`, `/venues/:slug`, `/sessions`,
`/rankings`, `/tournaments`) plus session-gated player routes (`/home`, `/bookings`,
`/clubs`, `/matches`, `/me`, …). The service worker must never intercept the owner or
admin sub-apps.

---

## B. Current PWA inventory (already working)

- `apps/player/vite.config.ts` → `VitePWA({ registerType: "prompt", injectRegister: false })`
  with `manifest`, `workbox.globPatterns`, `navigateFallback: "/index.html"`,
  `navigateFallbackDenylist` for `/api/`, `/owner`, `/admin`, `runtimeCaching: []`.
- Manifest built into `dist/manifest.webmanifest`: name, short_name, description,
  `start_url: "/login"`, scope `/`, standalone, portrait, background/theme `#001321`,
  192 + 512 + maskable-512 icons.
- Icons present: `favicon.png` (64), `icons/icon-192.png`, `icons/icon-512.png`,
  `icons/icon-maskable-512.png`, `icons/apple-touch-icon.png` (180).
- React `CourtFlexPreloader` (shared `PageLoader`) as the single brand loader while the
  session and route chunks load; the legacy inline `#splash` was removed.
- Update prompt UI in `apps/player/src/app/pwa.tsx` using `useRegisterSW` (Reload / Later).
- Offline banner + online/offline store in `packages/ui/src/States.tsx`.
- In-app notification center (bell, filters, read state, announcements) in
  `apps/player/src/components/NotificationCenter.tsx`, backed by
  `app_notifications` + `notification_preferences` (backend) — in-app only.
- Build output precaches the app shell (27 entries) and never caches API responses.

## C. Gap analysis (requirement → current state → action)

| # | Requirement | Current | Action | Phase |
|---|---|---|---|---|
| 1 | Stable install identity | No manifest `id`; `orientation: portrait` limits tablets | Add `id`, `lang`, `dir`, `categories`, `shortcuts`; change orientation to `any` for tablet/desktop | 1 |
| 2 | Custom icons / richer install | 192/512/maskable/apple only; no `purpose: any` on standard icons | Explicit purposes; add 96/144/384 optional sizes; add install screenshots (phone + wide) | 1 |
| 3 | iOS install + splash | No `apple-mobile-web-app-*` meta; no `apple-touch-startup-image` | Add iOS meta tags and generated startup images for common iPhone/iPad sizes | 1 |
| 4 | Offline fallback page | Only an amber banner; session routes show a generic error page offline | Add branded `OfflinePage` with status, retry, and auto-reconnect; wire it into the session guard/error path | 3 |
| 5 | Cache the splash logo | `brand/logo.webp` is not in `globPatterns`/`includeAssets` | Include `webp`/image types in precache; verify splash works offline | 2 |
| 6 | Precache hygiene | `favicon.png` + icons appear twice (glob + `includeAssets`); 1.1 MB MapLibre worker is precached | Remove duplicates; exclude the MapLibre worker/CSS from precache; keep `runtimeCaching: []` | 2 |
| 7 | Cache versioning + cleanup | Plugin default only | Set `cleanupOutdatedCaches: true` explicitly; document the revision-based versioning; verify old caches removed | 2 |
| 8 | Safe updates, never stale | Prompt appears once per registration; no periodic check | Add `registration.update()` on interval + on tab focus; keep the prompt; add an "Update now" affordance that survives dismissal | 4 |
| 9 | Desktop/Edge install | Chrome/Edge on desktop can install today | Verify with Lighthouse/Chrome criteria; document Edge/Windows steps | 1, 8 |
| 10 | Performance / startup | All routes are statically imported in `App.tsx`; one ~1.1 MB JS chunk | Introduce route-level `lazy()` + suspense fallback in safe increments; audit image loading/dimensions; keep API calls as-is | 6 |
| 11 | Push notifications | Backend is in-app only; no device/subscription table, no VAPID keys | **Do not add a push backend.** Keep the in-app inbox as the baseline; document the Web Push contract and prepare the client behind a flag only if the product owner wants a follow-up backend task | 7 |
| 12 | PWA test coverage | No service-worker/manifest/offline-fallback tests | Add Playwright PWA specs against the production preview build | 8 |
| 13 | Install + deploy docs | README covers SPA rewrites only | Add install instructions (Android/iOS/desktop) and HTTPS/header/rewrite rules | 9 |
| 14 | Mobile UX audit | Recent mobile polish landed on club/venue pages; full-app pass not repeated | Re-check 320→1440, overflow, touch targets, dialogs, booking calendar; fix only real regressions | 5 |
| 15 | Lighthouse targets | Never measured for PWA | Run Lighthouse (Performance, Accessibility, Best Practices, SEO, installability) and record scores | 8 |

## D. Scope, decisions and non-goals

1. **PWA scope is `apps/player` only.** The owner portal and Super Admin remain desktop web
   apps on the same origin; the service worker already refuses to answer `/owner` and `/admin`.
   This follows blueprint §10.2 and avoids changing authorized desktop workflows.
2. **No backend, database, auth, API or business-logic changes.** No new tables, no VAPID
   infrastructure, no queued/offline bookings or payments.
3. **No redesign.** Visual work is limited to the offline page and any genuine
   mobile regression found in Phase 5.
4. **Offline is never authoritative.** No caching of API responses ever; `runtimeCaching` stays `[]`.
   The offline page must state that bookings/payments need a connection.
5. **`start_url: "/login"`**: an installed app opens on sign-in, and a signed-in player is sent
   straight to `/home` by the login page. The landing page redirects to `/login` inside a
   standalone window, so installs that captured the old `/` start still open the app rather than
   the website. `/` remains the public marketing site for browser visitors.
6. **Updates stay prompt-based**, not silent, so a player is not reloaded mid-booking; a
   periodic check prevents anyone sitting on stale assets indefinitely.
7. **Push is deferred** unless the product owner approves a backend follow-up; see Phase 7.

## E. Implementation phases

Status key: `[ ]` not started · `[~]` in progress · `[x]` done and verified.

### Phase 0 — Audit and baseline (planning)
- [x] Inspect monorepo, apps, routes, roles, packages and backend architecture
- [x] Inventory the existing manifest, service worker, icons, splash, offline banner and notifications
- [x] Capture current build output and precache manifest for comparison
- [~] Record a pre-change Lighthouse baseline (deferred, then blocked by the full C: temp drive;
      the earliest record is post-split, so it is reported as a comparison point, not a true baseline)

### Phase 1 — Install identity, manifest and icons
- [x] Add manifest `id: "/"`, `lang`, `dir`, `categories`, `shortcuts` (Home, Find courts, My bookings)
- [x] Set `orientation: "any"` so tablets and desktop windows are not locked to portrait
- [x] Mark standard icons `purpose: "any"`, keep maskable `purpose: "maskable"`
- [x] Add 96/144/384 icons generated from the existing 512px brand art
- [x] Add `public/screenshots/` (780x1688 phone + 1280x800 wide) and reference them in the manifest
- [x] Add `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`,
      `apple-mobile-web-app-title`, `mobile-web-app-capable` and `application-name` meta tags
- [x] Add 14 generated `apple-touch-startup-image` links for common iPhone/iPad sizes
- [x] Add `apps/player/scripts/generate-pwa-assets.mjs` + `pwa:assets` so the set is reproducible
- [x] Verify: production build serves a valid manifest and every icon/screenshot URL returns 200 (checked over `vite preview` on port 4173)

### Phase 2 — Service worker and caching
- [x] Add image types (`webp`, etc.) to the precache globs so `brand/logo.webp` works offline
- [x] Remove `includeAssets`/`includeManifestIcons` duplication (precache went from 32 entries with duplicates to 26 unique entries)
- [x] Exclude the MapLibre worker/CSS and the 5.6 MB iOS launch set from precache; keep the map lazy
- [x] Set `cleanupOutdatedCaches: true` and confirm revision-based cache versioning
- [x] Extend `navigateFallbackDenylist` to cover `/sanctum` and `/storage` alongside `/api`, `/owner`, `/admin`
- [x] Confirm `runtimeCaching: []` and no `registerRoute` for API calls (only the navigation route exists)
- [x] Add the emergency kill switch: `PWA_DISABLED=true pnpm build` generates a self-destroying worker
- [x] Add `public/sw-reset.html`, a static page that unregisters the worker and clears all origin caches;
      it is precached, works offline, and does not touch the account or Laravel session
- [x] Verify: offline deep-link reload serves the shell; reset page removed 1 worker and 1 cache. A static
      server with the production `/owner` and `/admin` rewrites confirmed both portals serve their own shells
      while the player SW controls the page, and offline `/owner` navigation is blocked rather than answered
      from the app cache.

### Phase 3 — Offline experience
- [x] Build a branded `OfflinePage` (brand mark, status, plain explanation, Retry, auto-reconnect)
- [x] Show it when the app shell loads with no connection instead of a generic error
- [x] Keep the existing `OfflineBanner` for interruptions inside a working session
- [x] Confirm booking, join, payment and scoring actions stay disabled offline
- [x] Verify: go offline, navigate, see the page; reconnect, see the state clear without a hard crash

### Phase 4 — Update system
- [x] Check for updates periodically and when the tab regains focus
- [x] Keep the prompt; make "Later" non-permanent (re-prompt on next launch/focus)
- [x] Provide a clear "Update now" path that reloads into the new version safely
- [x] Verify: serve an old build, deploy a new one, confirm the prompt appears and updates
- [x] **Offline-safe update gate**: "Update now" first checks the offline queue
      (offlineManager.checkBeforeLogout). With unsynced mutations it kicks
      syncEngine.syncNow("update_gate"), shows a "Saving your offline changes..." progress
      state, and only reloads once the queue drains (poll 1.5 s, 20 s cap). If the queue
      doesn't drain in time the dialog says what is still on the device and offers an
      explicit "Update anyway" - SW updates never touch IndexedDB, so pending
      bookings/scores/queue changes stay queued either way.
- [x] **Update progress states**: Saving -> Updating (spinner) -> the reload itself is the
      success signal; no fake success screen is shown after the reload.
- [x] **Honest icon note**: the dialog carries one line of truth - launcher icons update on
      the OS's own schedule; if a device keeps the old icon, remove and re-add the app.
      CourtFlex never claims to have reinstalled itself.
- [x] **Branding updates**: manifest icons/screenshots use content-hashed URLs
      (iconUrl()/screenshotUrl() in vite.config.ts), so new brand assets get new URLs
      immediately, the manifest changes (which triggers the update prompt), and stale
      OS/browser icon caches are busted without touching the stable manifest id "/".
      Re-running scripts/generate-app-icons.py + pnpm pwa:assets + pnpm build is the whole
      branding release.

### Phase 5 — Mobile-first UX audit
- [x] Check every core player page at 320, 360, 390, 768, 1024, 1280 and 1440 px
- [x] Confirm no horizontal page scroll; wide boards scroll inside their own containers
- [x] Confirm touch targets ≥ 44 px, dialogs/sheets usable, booking calendar phone-friendly
- [x] Fix only regressions introduced or still present; no visual redesign
- [x] Verify: repeat the checks after fixes and record any accepted limitations

### Phase 6 — Performance
- [~] Record chunk sizes and Lighthouse Performance before changes — chunk baseline was recorded
      (1,141.46 kB entry); a true pre-change Lighthouse run was blocked by the full C: temp drive,
      so 63/86 are post-change measurements, not a before/after pair
- [x] Introduce route-level code splitting for heavy, independently reachable screens
- [x] Audit images for `loading="lazy"` + explicit dimensions to avoid layout shift
- [x] Re-check API call counts on first load; avoid adding new requests
- [x] Verify: startup chunk smaller, no layout shift regression, Lighthouse recorded

### Phase 7 — Notifications
- [x] Document the existing in-app notification architecture and its limits
- [x] Decide with the product owner: (a) keep in-app only, or (b) schedule a backend push task
- [x] If (b): define the device-subscription table, VAPID setup and delivery contract **before**
      writing client push code; do not ship half-working permission prompts
- [x] Verify (only if push is built): permission deny path, opt-in, and a real delivery test

Decision: **(a) keep the in-app inbox for this PWA release and defer Web Push.** No push
permission prompt, service-worker `push` handler, VAPID key or device-subscription table is
shipped. See § M for the current behaviour and the contract a future push task must meet.

### Phase 8 — Testing, QA and Lighthouse
- [x] Add Playwright PWA specs: manifest + icons, SW registration, offline fallback, update prompt
- [~] Run existing e2e suites (desktop + phone) to prove nothing regressed — **blocked**: the
      pre-existing suite still targets the retired mock API (`owner@example.test` / `password`,
      mock controls, `court-001`). It fails at sign-in against the current Laravel seed; see § I.
- [x] Run `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and all three production builds
- [x] Run Lighthouse in Chrome against the production preview; record the scores
      (Lighthouse 12 has four categories — the separate PWA category was retired — so
      installability is covered by the manifest/icon spec instead)
- [~] Complete the manual device matrix in § F and record what could not be tested — Android,
      iPhone/iPad and desktop installation still need real hardware confirmation.

### Phase 9 — Documentation and deliverables
- [x] Write install instructions for Android, iPhone/iPad and desktop Chrome/Edge
- [x] Write deployment instructions (HTTPS, headers, rewrites, cache rules)
- [x] Finalise the modified/new file list in § L
- [x] Update `README.md` with the PWA notes
- [x] Verify: a fresh reader can install and deploy from the docs alone

## F. Verification and testing matrix

| Check | How | Phase |
|---|---|---|
| Build / typecheck / lint / format | `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check` | 8 |
| Manifest valid + icons reachable | Playwright fetch of `/manifest.webmanifest` + each icon URL | 8 |
| Service worker registers and controls | Production preview + Playwright `serviceWorkers()` | 8 |
| Offline shell + offline page | Playwright `context.setOffline(true)` on the preview build | 8 |
| No API caching | Inspect `dist/sw.js`; assert no `/api` route; offline API call fails honestly | 2, 8 |
| Update prompt | Serve two builds, assert the refresh prompt | 8 |
| Existing functionality | Full `pnpm e2e` (desktop + phone) | 8 |
| Lighthouse | Chrome DevTools Lighthouse against production preview | 8 (done: 4 categories; installability covered by manifest spec) |
| Android Chrome install | Manual: Chrome menu → Install app / Add to Home screen | 8 (user) |
| iPhone/iPad Safari install | Manual: Share → Add to Home Screen; verify standalone + splash | 8 (user) |
| Windows/macOS Chrome, Edge | Manual: install icon in the address bar; verify standalone window | 8 (user) |

**Honesty note:** I can automate desktop Chrome, Chrome mobile emulation, the manifest,
service worker, offline behaviour and Lighthouse locally. Real iPhone/iPad Safari install
and splash rendering cannot be automated here and must be confirmed by the product owner
on real hardware; the plan will report them as untested rather than assumed.

## G. Deployment instructions

### Build and publish

1. Run `pnpm install` then `pnpm build` from the repo root. This writes one site to
   `apps/player/dist`: the player app at the root, the owner portal in `dist/owner`, the
   Super Admin app in `dist/admin`, plus `dist/sw.js`, `dist/workbox-*.js` and
   `dist/manifest.webmanifest`.
2. Upload the **contents** of `apps/player/dist` to the web root. Do not upload `dist` itself.
3. Serve the site over **HTTPS**. Service workers, installation and offline mode need a secure
   origin; `http://localhost` is the only development exception.
4. Keep `/api/v1` and `/sanctum` on the same origin as the app (proxy them to Laravel) so the
   Sanctum session cookie and CSRF flow keep working. `VITE_API_URL` may point elsewhere only if
   that API is configured for cross-origin cookies.

### Rebuild automatically while testing on a phone

`boardease.online` serves the **production build** (`vite preview` on port 4173, proxying
`/api`, `/sanctum` and `/storage`), not the dev server: only a built site has the service
worker, so only a built site is installable and shows the branded launch screen. Hot reload
stays on `http://127.0.0.1:5174`.

To get both on the tunnel, leave the watcher and the preview server running in two terminals:

```bash
pnpm watch:player                                            # vite build --watch -> apps/player/dist
pnpm --filter @courtflex/player preview -- --port 4173       # serves dist (already running for the tunnel)
```

`vite preview` reads `dist` from disk on every request, so a saved source file is rebuilt in a
few seconds and the next load of the site picks it up without restarting the preview server.
Changed files get new hashed names and a new `sw.js`, which triggers the in-app **Update now**
prompt for anyone who already has the app open.

`build:watch` runs the bundler only; run `pnpm typecheck` (or a full `pnpm build`) when you want
the TypeScript check that `build` performs. A failed rebuild leaves `dist` half-written, so the
tunnel serves 404s until the next successful build — restart the watcher after editing
`vite.config.ts`, and stop the watcher while a long refactor is broken.

### Rewrites (required)

Unknown paths must return the right shell rather than a 404:

- `/owner` and `/owner/...` → `/owner/index.html`
- `/admin` and `/admin/...` → `/admin/index.html`
- everything else → `/index.html`

Do **not** rewrite `/api`, `/sanctum` or `/storage` to a shell; those are server endpoints.

nginx example:

```nginx
root /var/www/courtflex;
index index.html;

types { application/manifest+json webmanifest; }

location /owner/ { try_files $uri $uri/ /owner/index.html; }
location /admin/ { try_files $uri $uri/ /admin/index.html; }
location /api/     { proxy_pass http://127.0.0.1:8000; proxy_set_header Host $host; }
location /sanctum/ { proxy_pass http://127.0.0.1:8000; proxy_set_header Host $host; }
location /storage/ { proxy_pass http://127.0.0.1:8000; proxy_set_header Host $host; }
location /         { try_files $uri $uri/ /index.html; }
```

### Headers and cache rules

| Path | Header | Why |
|---|---|---|
| `/sw.js`, `/workbox-*.js` | `Cache-Control: no-cache` | Browsers must revalidate the worker on every visit or updates stall |
| `/manifest.webmanifest` | `Content-Type: application/manifest+json`, `Cache-Control: no-cache` | Install identity and icons must stay current |
| `/index.html`, `/sw-reset.html` | `Cache-Control: no-cache` | The shell points at hashed assets |
| `/assets/*`, `/icons/*`, `/splash/*`, `/screenshots/*` | `Cache-Control: public, max-age=31536000, immutable` | Filenames are content-hashed (except icons/splash/screenshots, which change rarely) |
| `/api/*` | No shared caching | Responses are user-specific and never stored by the service worker |

Do not add `Service-Worker-Allowed` restrictions that narrow the worker below `/`; the player
worker is registered at the root and deliberately refuses `/owner`, `/admin`, `/api`,
`/sanctum` and `/storage` (`navigateFallbackDenylist`). The owner and admin apps remain ordinary
web apps even when the player worker is active on the same origin.

### Emergency controls

- **Reset a device:** open `https://<host>/sw-reset.html`. It unregisters every worker for the
  origin, deletes all caches, and links back to the normal site. It does not sign the player out
  or touch account data. The page is precached, so it also works offline.
- **Withdraw a bad PWA release:** build with `PWA_DISABLED=true pnpm build` (PowerShell:
  `$env:PWA_DISABLED="true"; pnpm build`). The generated worker unregisters itself and clears
  its caches; the website keeps working for everyone who never installed it. Rebuild normally
  once the fix is ready.

### Post-deploy checks

1. Visit `/manifest.webmanifest`; it returns 200 with the manifest content type.
2. Open the site in Chrome, then reload once; DevTools → Application → Service Workers shows an
   activated worker controlling the page.
3. Install the app (see § N), go offline, and reload a session route. The branded offline page
   appears; reconnect and it returns to the app or sign-in.
4. Deploy a small change, leave the app open, and confirm the update prompt appears after a
   focus or within an hour. Choose **Update now** and verify the new build loads.
5. Confirm `/owner/` and `/admin/` still load their own shells and are never answered offline by
   the player cache.

## H. Deliverables

1. Complete PWA implementation (this repo) with phases 1–6, 8, 9 done.
2. Hardened web app manifest.
3. Configured service worker with cache hygiene and safe updates.
4. Application icons and startup/screenshot assets.
5. Branded offline fallback page.
6. Mobile-first responsive fixes found in Phase 5.
7. Push notification status and, only if approved, the client integration.
8. Installation instructions (Android, iOS, desktop).
9. Deployment instructions.
10. Modified/new file list in § L.

## I. Zero-regression guardrails

- No backend, database, Laravel auth, route or API change is part of Phases 1–2.
- The PWA is additive: the same site remains usable in a normal browser tab; installing is optional.
- Conservative caching is enforced: app shell + static assets only, no runtime API caching.
- Emergency reset: `/sw-reset.html` unregisters the worker and clears caches; it does not sign the user out.
- Emergency release: `PWA_DISABLED=true pnpm build` ships a self-destroying service worker that unregisters
  itself and clears its caches, so a bad PWA release can be withdrawn without breaking the website.
- Local pre-change backup (excludes dependencies, build output and `.git`):
  `.freebuff/backups/courtflex-pre-pwa-sw-20261111-004327.tar.gz` (19 MB). The archive was taken after the
  first manifest/config edits because the zero-regression instruction arrived mid-phase; it includes all
  source and pre-existing uncommitted work before the service-worker and emergency changes.
- No production deployment is performed by this plan; deployment remains a separate authorised step.
- Regression note (2026-11-11): the focused `offline` and `one-address` browser specs fail in this local
  environment because they still use the old mock fixtures (`owner@example.test` / `password`) while the
  running Laravel seed uses the `*@courtflex.test` accounts with `Password123!`. The failures are a
  pre-existing fixture mismatch, not a PWA regression; the full suite must be re-pointed at the real
  seed and run before any deployment.

## J. Risks and rollback

| Risk | Mitigation |
|---|---|
| Service worker serves stale code | Prompt-based updates + periodic checks; verify old cache removal |
| Offline page hides cached public content | Only take over on connection failure; keep public shell reachable |
| Route-level splitting breaks a flow | Split in small, independently verified increments; full e2e after |
| iOS shows a blank or white launch | iOS meta + startup images for every current iPhone/iPad size; verify on real hardware |
| Push work stalls without a backend | Defer push behind an explicit product decision (Phase 7) |

Rollback: every change is a normal source change; `git revert` of the phase commit restores
the previous behaviour. The service worker is versioned, so a rollback build triggers a
normal update prompt rather than leaving users stranded.

## K. Progress log

| Date | Phase | Result | Evidence |
|---|---|---|---|
| 2026-11-11 | 0 | Audit complete; plan written | this file; inspect of `vite.config.ts`, `pwa.tsx`, `dist/manifest.webmanifest`, `dist/sw.js`, backend notifications |
| 2026-11-11 | 1 | Manifest, icons, screenshots and iOS launch assets complete | `pnpm build`; manifest valid; all icon/screenshot URLs 200 |
| 2026-11-11 | 2 | Precache cleaned; emergency reset added | 26 unique precache entries / 2.38 MB; offline deep-link 200; reset removed 1 worker + 1 cache; `PWA_DISABLED` build contains `unregister()` + `caches.keys()` |
| 2026-11-11 | 1–2 | Quality gates | `pnpm --filter @courtflex/player typecheck` 0; focused ESLint 0; Prettier check 0; `pnpm build` (player + owner + admin) 0 |
| 2026-11-11 | 1–2 | Regression attempt | Focused `offline` + `one-address` specs blocked by stale mock credentials; full e2e still pending Phase 8 |
| 2026-11-11 | 2 | Navigation boundary verified | Production-rewrite static server: `/owner/` and `/admin/` returned their own shells under SW control; offline `/owner/` was blocked |
| 2026-11-11 | 3 | Branded offline page and reconnect | Production preview: offline `/bookings` served 200, showed “You're offline.” and “Try again”; reconnect refetched and reached `/login`; no page errors |
| 2026-11-11 | 4 | Periodic/focus update checks; non-permanent Later | Two-build swap: prompt appeared; **Update now** reloaded into build B with an active worker |
| 2026-11-11 | 5 | Responsive and touch-target audit | 63 route/viewport combinations at 320–1440 px: no horizontal overflow, no page errors; header, tabs, filters, auth and sheet controls raised to ≥44 px; only hidden 1×1 inputs remained below target |
| 2026-11-11 | 6 | Route-level code splitting and image audit | Entry chunk 1,141.46 kB (304.78 gzip) → 377.74 kB (109.46 gzip); lazy routes smoke-tested at 390/1440; avatars/QR/receipts lazy with dimensions; precache 83 entries / 2,406.47 KiB |
| 2026-11-11 | 7 | Notifications documented; push deferred | § M: in-app inbox, 30-second refresh, `app_notifications` + `notification_preferences`; no permission prompt or push backend |
| 2026-11-11 | 8 | PWA Playwright suite | `pnpm e2e:pwa`: 6/6 passed (manifest/icons, landing install control, iOS meta, SW control, no API caching, offline page + reconnect, reset, update); see § M and logs |
| 2026-11-11 | 9 | Landing install control | “Install app” CTA in the landing hero; uses `beforeinstallprompt` when available and shows browser/iOS instructions otherwise. Verified over HTTPS through a Cloudflare quick tunnel: SW controls the page, precache exists, button visible |
| 2026-11-11 | 8 | Lighthouse against production preview | Landing: Performance 63, Accessibility 100, Best Practices 96, SEO 92. Login: 86 / 100 / 96 / 92. CLS 0; total 493 KiB. Lighthouse 12 no longer has a PWA category; installability is covered by the manifest spec. Deductions: preview has no `/api` proxy (502 on `/me`) and no `robots.txt` |
| 2026-11-11 | 8 | Quality gates | `pnpm typecheck` 0; `pnpm lint` 0; `pnpm format:check` 0; `pnpm build` (player + owner + admin) 0. Images are lazy/dimensioned |
| 2026-11-11 | 8 | Existing e2e regression attempt | Focused `offline` + `one-address` specs (desktop + phone) fail at sign-in: suite still uses retired mock fixtures vs the `*@courtflex.test` / `Password123!` seed. Pre-existing test debt, not a PWA regression; suites were not rewritten |
| 2026-11-11 | 9 | Install and deployment docs | § G, § M, § N and README PWA section: build, rewrites, headers, emergency reset/disable, Android/iOS/desktop install and post-deploy checks |
| 2026-12-03 | 2 | Android splash icon plate | The phone is Android Chrome (`Android 10; K ... Chrome/158 Mobile` in `sessions`): Android builds the launch splash from the manifest icon, and a non-maskable icon is drawn on a white plate. Only a 512 px maskable icon existed, too far from the 96–384 px sizes Android picks, so it fell back to the non-maskable PNG. Added maskable 96/144/192/384 (generated by `pwa:assets`) and declared them in the manifest; the installed app needs a reinstall (or a WebAPK update) to take the new icon |
| 2026-12-03 | 1, 9 | Installed app opens on sign-in | `start_url: "/login"`; the landing page redirects to `/login` in a standalone window so older installs that captured `/` open the app too. Launch assets re-checked: 31/31 startup images dark and every referenced file present; a white launch screen comes from the copy installed before those images existed and is replaced by reinstalling |

## L. Modified and newly created files

### Phase 1–2

Modified:

- `apps/player/vite.config.ts` — hardened manifest, precache globs/exclusions, cleanup, denylist and kill switch
- `apps/player/index.html` — iOS install meta tags and 31 startup-image links
- `apps/player/package.json` — `pwa:assets` generator script

New:

- `PWA.md` — this plan and progress record
- `apps/player/scripts/generate-pwa-assets.mjs` — icon, screenshot and iOS launch-image generator
- `apps/player/public/icons/icon-96.png`, `icon-144.png`, `icon-384.png`
- `apps/player/public/screenshots/home-phone-dark.png`, `home-phone-light.png`, `courts-wide-dark.png`, `courts-wide-light.png` (both themes; a manifest cannot switch by theme, so all four are listed, and the theme in the filename keeps each one cache-bustable)
- `apps/player/public/splash/` — 31 iOS launch images (current iPhone and iPad sizes, portrait and landscape)
- `apps/player/public/sw-reset.html` — emergency service-worker/cache reset page

Generated brand art (existing files, unchanged): `favicon.png`, `icons/icon-192.png`,
`icons/icon-512.png`, `icons/icon-maskable-512.png`, `icons/apple-touch-icon.png`,
`brand/logo.webp`.

### Phase 3–9

New:

- `apps/player/src/pages/OfflinePage.tsx` — branded offline screen with Retry and auto-reconnect
- `apps/player/src/app/install.ts` — captured `beforeinstallprompt` state, landing install hook, platform install guide
- `playwright.pwa.config.ts` — production-preview Playwright config for service-worker behaviour
- `e2e-pwa/manifest.spec.ts` — manifest fields, icons/screenshots reachable, iOS/install meta
- `e2e-pwa/service-worker.spec.ts` — worker control, no API caching, offline page/reconnect, reset page
- `e2e-pwa/update.spec.ts` — two-build swap, update prompt and “Update now” reload

Modified:

- `apps/player/src/app/layout.tsx` — offline gate in `RequireSession`; 44 px header controls
- `apps/player/src/app/App.tsx` — route-level `lazy()` + `Suspense`; landing/login/NotFound stay in the entry
- `apps/player/src/app/pwa.tsx` — hourly/focus/visibility/online update checks; non-permanent Later; Update now
- `apps/player/vite.config.ts` — `clientsClaim`, precache exclusions, manifest, denylist, `PWA_DISABLED`,
  preview `allowedHosts` for HTTPS tunnels
- `apps/player/src/pages/landing/LandingPage.tsx` — “Install app” hero CTA and fallback guidance
- `apps/player/src/components/NotificationCenter.tsx` — 44 px filter chips
- `packages/ui/src/Tabs.tsx` — tab height raised to 44 px
- `apps/player/src/components/PlayerAvatar.tsx` — lazy/async avatar
- `apps/player/src/pages/bookings/WalletPayment.tsx`, `pages/join/MembershipPage.tsx` — lazy/dimensioned images
- `apps/player/src/pages/landing/LandingPage.tsx`, `pages/auth/AuthShell.tsx`, `pages/auth/RegisterPage.tsx`,
  `pages/ClubsPage.tsx`, `pages/SessionsPage.tsx`, `pages/MePage.tsx`,
  `pages/bookings/MyBookingsPage.tsx`, `pages/matches/MatchesPages.tsx`, `pages/matches/NewMatchPage.tsx` —
  touch-target fixes found in Phase 5
- `package.json` — `e2e:pwa` script
- `README.md` — PWA install, verification, deployment and emergency controls
- `PWA.md` — this plan and progress record

---

## M. Notifications

### What ships in this release

CourtFlex uses an **in-app notification inbox only**. There is no Web Push subscription, no
`Notification.requestPermission()` prompt and no background delivery.

- The bell in the player header opens a sheet with the unread count and five filters: All, Play,
  Bookings, Community and Updates.
- Personal notifications come from `GET /api/v1/notifications` and are marked read through
  `POST /api/v1/notifications/{id}/read` or `POST /api/v1/notifications/read-all`.
  The list refreshes every 30 seconds while the app is open.
- Platform announcements are merged into the same feed and are dismissed on the device; the
  last 100 seen announcement ids are kept in `courtflex-dismissed-announcements`.
- Preferences are stored server-side in `notification_preferences` via
  `GET|PUT /api/v1/notification-preferences`. The feed is backed by `app_notifications`.
- Booking changes, match results, club news and announcements are written by the backend when
  the relevant action happens; nothing is scheduled or delivered by the service worker.

### Limits

- A notification is visible only when the player opens the app or the site; there is no lock-screen
  or background alert, and no notification while the browser is closed.
- The 30-second refresh runs only while a signed-in player has the app in the foreground. The
  offline page and the service worker never queue or replay notification requests.
- Notification data is user-specific and is **never** cached by the service worker; opening the
  inbox offline shows the normal offline/error state, not stale items.
- iOS Safari requires the site to be added to the Home Screen before Web Push is even possible;
  that constraint does not matter until a push backend exists.

### Decision for this release

**Keep in-app only; defer Web Push.** The product value of background alerts does not justify a
new backend surface in a PWA-hardening release. A future push task must ship as one complete
piece, not as a permission prompt without delivery:

1. A `push_subscriptions` table keyed by user + endpoint with `endpoint`, `p256dh`, `auth`,
   a user agent label and a last-success timestamp; delete on `410 Gone`.
2. VAPID keys in server config (public key exposed to the client, private key secret) and a
   documented rotation/revocation step.
3. A service-worker `push` handler plus `notificationclick` routing to the existing deep link,
   and an opt-in control in notification preferences. Never prompt on first load.
4. Backend delivery on the same events that already create `app_notifications`, with retries and
   a per-user rate limit.
5. Tests for permission denied, opt-in, a real delivery, click-through, logout/unsubscribe and
   expired endpoints.

Until all five exist, the inbox remains the source of truth.

## N. Install instructions

CourtFlex can be used without installing. Installation only adds a home-screen/app-window
shortcut; it does not change the account, bookings or payments. The installed app starts at
`/login`; a signed-in player goes straight to `/home`, and a new sign-in returns there afterwards.

The landing page has an **Install app** button. On Chrome, Edge and Samsung Internet it opens the
browser's own install dialog, so installing is one tap. The event can land just after the first
load, so the button waits up to 1.5 seconds for it before falling back to the sheet. iPhone, iPad
and in-app browsers (Facebook, Instagram, Messenger) expose no install API at all — no site can
open an install dialog there — so those get the sheet with the Share-menu steps. The button hides
once the app is installed.

### Android (Chrome, Edge, Samsung Internet)

1. Open the site over HTTPS in the browser.
2. Chrome: tap the three-dot menu → **Install app** (or **Add to Home screen**).
   Samsung Internet: menu → **Add page to** → **Home screen**.
3. Confirm **Install**. The CourtFlex icon appears in the app drawer/home screen.
4. Open it; it runs in its own window without browser chrome. Long-press the icon for the
   **Home**, **Find courts** and **My bookings** shortcuts.
5. To remove it, long-press the icon → **Uninstall** (or App info → Uninstall). This removes the
   shortcut and its cache only; the website and the account are unaffected.

### iPhone and iPad (Safari)

1. Open the site in **Safari** (installation is not offered by Chrome on iOS).
2. Tap **Share** → **Add to Home Screen** → **Add**.
3. Launch it from the home screen; it opens standalone with the CourtFlex splash screen.
4. iOS does not show an install banner and does not support the Android app shortcuts. To remove
   it, long-press the home-screen icon → **Remove Bookmark** / **Delete Bookmark**. The website
   remains available in Safari.

### Desktop (Chrome, Edge)

1. Open the site in Chrome or Edge.
2. Chrome: click the install icon in the address bar, or menu → **Cast, save, and share** →
   **Install page as app**. Edge: menu → **Apps** → **Install this site as an app**.
3. Confirm **Install**. CourtFlex opens in its own window and appears in the OS app list.
4. Updates arrive through the in-app prompt; choose **Update now** when it appears.
5. Uninstall from the app window's menu (**Uninstall CourtFlex**) or the OS app settings. The
   browser site keeps working.

### If the installed app gets stuck

Open `https://<host>/sw-reset.html` in a normal browser tab, or append it to the installed app's
URL. The reset removes the worker and cached files, then **Open CourtFlex** reloads the current
release. Account data, bookings and payments are untouched.

## Appendix — Commands

```bash
# Development
pnpm dev

# Production preview of the built site (required to exercise the service worker)
pnpm --filter @courtflex/player build
pnpm --filter @courtflex/player preview

# Quality gates
pnpm typecheck
pnpm lint
pnpm format:check
pnpm e2e
```
