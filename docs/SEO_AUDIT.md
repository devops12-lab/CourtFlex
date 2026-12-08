# CourtFlex Frontend SEO Audit

**Target Domain:** `https://courtflex.online/`  
**Audit Date:** 2026-12-08  
**Scope:** Frontend-only audit of the `CourtFlex` monorepo (no Laravel backend modifications).

---

## 1. Existing Frontend Architecture

| Layer | Technology & Version |
| --- | --- |
| Package Manager | `pnpm@9.15.9` workspace monorepo |
| UI Framework | React `19.3.1` |
| Routing | React Router `8.5.1` (`createBrowserRouter`) |
| Server State | TanStack React Query `5.105.3` |
| Build Tool | Vite `8.3.5` + `vite-plugin-pwa` `2.0.0` |
| Styling | Tailwind CSS `4.3.4` |
| Maps | MapLibre GL `6.16.0` (lazy-loaded) |
| Deployment | Multi-stage Docker → `nginx:1.29-alpine` (`deploy/nginx/default.conf`) |
| Testing | Vitest `5.1.0` + Playwright `1.64.1` |

### Deployed Application Shells
1. **Player & Public Web App (`apps/player`)**: Mounted at `/` (also hosts `/organizer/*`).
2. **Venue Owner Portal (`apps/portal`, `build:site`)**: Mounted at `/owner/`.
3. **Venue Staff Portal (`apps/portal`, `build:staff`)**: Mounted at `/staff/`.
4. **Super Admin Portal (`apps/admin`, `build:site`)**: Mounted at `/admin/`.

---

## 2. Route Classification (Pre-Implementation)

### A. Public & Indexable Pages
- `/` — Marketing landing page (`LandingPage`)
- `/courts` — Public court & venue discovery directory (`CourtsPage`)
- `/sessions` — Public open play sessions listing (`SessionsPage`)
- `/tournaments` — Public tournaments listing (`TournamentsPage`)
- `/rankings` — Public geographic player leaderboards (`RankingsPage`)
- `/join` — Partner onboarding overview (`JoinPage`)
- `/join/owner` — Venue owner registration (`OwnerSignupPage`)
- `/join/organizer` — Organizer registration (`OrganizerSignupPage`)

### B. Dynamic Public & Indexable Pages
- `/venues/:slug` — Individual public venue profile (`ClubPage venue`)
- `/courts/:courtId` — Individual public court detail (`CourtPage`)
- `/sessions/:sessionId` — Individual public open play session detail (`SessionPage`)
- `/tournaments/:slug` — Individual public tournament detail (`TournamentPage`)

### C. Public But Non-Indexable Pages (Transactional / Utility)
- `/venues/:slug/book` — Interactive court booking flow (`VenueBookingPage`)
- `/courts/:courtId/book` — Redirect to `/venues/:slug/book` (`CourtBookRedirect`)
- `/find-booking` — Booking reference lookup (`FindBookingPage`)
- `/matches/:matchId` — Shareable live match scoreboard (`MatchPage`)

### D. Authentication Pages (Non-Indexable)
- `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify`, `/onboarding`
- `/owner/login`, `/staff/login`, `/admin/login`

### E. Protected Application Pages (Non-Indexable)
- Player authenticated routes: `/home`, `/bookings`, `/bookings/:bookingId`, `/me`, `/me/profile`, `/matches`, `/matches/new`, `/players/:playerId`, `/clubs`, `/clubs/:type/:slug`, `/clubs/community/:slug/join`, `/clubs/community/:slug/membership`
- Organizer portal: `/organizer/*`
- Venue owner portal: `/owner/*`
- Venue staff portal: `/staff/*`
- Admin portal: `/admin/*`

### F. Error & Fallback Pages (Non-Indexable)
- `*` (`NotFound` / `NotFoundPage`)
- `/sw-reset.html`

---

## 3. Identified SEO, GEO & AEO Problems

1. **No Per-Route Document Metadata**: Every page shared `<title>CourtFlex</title>` and a single generic `<meta name="description">`.
2. **Missing Canonical Tags**: No `<link rel="canonical">` existed on any route, risking duplicate-URL indexing (e.g. query parameters on `/courts`, `/rankings`, `/sessions`).
3. **Missing Open Graph & Twitter/X Cards**: No `og:*`, `twitter:*`, or dedicated `1200×630` social share image (`/og-image.png`).
4. **Zero JSON-LD Structured Data**: No `Organization`, `WebSite`, `SoftwareApplication`, `SportsActivityLocation`, `SportsEvent`, `FAQPage`, or `BreadcrumbList` schema markup.
5. **Missing Discovery Files**: No `/robots.txt`, no `/sitemap.xml`, and no `/llms.txt`.
6. **Unprotected Private Shells**: `/owner/`, `/staff/`, `/admin/`, `/organizer/`, and authenticated player routes lacked `<meta name="robots" content="noindex, nofollow">` and `X-Robots-Tag` headers.
7. **Pure Client-Side SPA Initial HTML**: `apps/player/index.html` rendered only a splash loader + empty `<div id="root">`, leaving non-JS search/AI crawlers (`OAI-SearchBot`, `PerplexityBot`, `Claude-SearchBot`, social unfurlers) without page-specific metadata or factual copy.
8. **Service Worker Fallback Interception Risk**: Workbox `navigateFallback: "/index.html"` did not exclude `/robots.txt`, `/sitemap.xml`, or `/llms.txt`.
9. **Missing AEO FAQ Section**: `LandingPage` lacked a structured, crawlable FAQ answering core user and AI-search questions.

---

## 4. Technical Risks & Frontend-Only Feasibility

| Requirement | Frontend-Only Feasibility | Strategy |
| --- | --- | --- |
| Per-route `<title>`, description, canonical, OG, Twitter, JSON-LD | Full | Zero-dependency `useSeo` hook in `@courtflex/features` |
| Initial HTML metadata & crawlable content for static public routes | Full | Post-build static HTML snapshot generator (`scripts/prerender-seo.mjs`) |
| `/robots.txt`, static `/sitemap.xml`, `/llms.txt`, `/og-image.png` | Full | Generated/committed in `apps/player/public/` + Nginx rules |
| `noindex, nofollow` & `X-Robots-Tag` on private/auth shells | Full | HTML `<meta>`, `useSeo({ noIndex: true })`, Nginx headers |
| Dynamic DB-backed `sitemap.xml` (all venue/tournament slugs) | Backend/Deploy required | Documented in `docs/SEO_LIMITATIONS.md` |
| True SSR/edge prerender for arbitrary dynamic slugs | Backend/Edge required | Documented in `docs/SEO_LIMITATIONS.md` |
| Search Console / Bing Webmaster live verification | Manual ops step | Env placeholders (`VITE_GOOGLE_SITE_VERIFICATION`, `VITE_BING_SITE_VERIFICATION`) + checklist |
